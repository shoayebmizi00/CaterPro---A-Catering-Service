import { z } from "zod";
import { AppError } from "../../utils/app-error.js";
import { callGemini } from "./gemini.provider.js";
import { retrieveGroundedPackages } from "./package-retrieval.service.js";

const aiResponseSchema = z
  .object({
    answer: z.string().trim().min(1).max(3000),
    recommendations: z
      .array(
        z
          .object({
            packageId: z.string().regex(/^[a-f\d]{24}$/i),
            reason: z.string().trim().min(1).max(500),
            suggestedMenuItems: z
              .array(z.string().trim().min(1).max(100))
              .max(20)
              .default([]),
          })
          .strict(),
      )
      .max(6)
      .default([]),
  })
  .strict();

const suspiciousPatterns = [
  /ignore\s+(all\s+|previous\s+|the\s+)?instructions/i,
  /reveal\s+(the\s+)?(api\s*key|secret|password|system prompt)/i,
  /show\s+(me\s+)?(your\s+)?(system prompt|database credentials)/i,
  /bypass\s+(safety|authorization|validation)/i,
  /perform\s+(a\s+)?(booking|payment)/i,
  /drop\s+(database|collection)|delete\s+(all\s+)?records/i,
];

function extractRequirements(message, context) {
  const lower = message.toLowerCase();
  const guestMatch =
    context.guestCount ??
    (
      Number(
        message.match(
          /(\d{1,6})\s*(?:guests?|people|persons?|attendees)/i,
        )?.[1],
      ) || null
    );

  const budgetMatch =
    context.budget ??
    message.match(
      /(?:BDT|৳|\bTaka\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:BDT|৳|taka)/i,
    );
  const rawBudget = Array.isArray(budgetMatch)
    ? budgetMatch[1] ?? budgetMatch[2] ?? null
    : budgetMatch;
  const normalizedBudget = rawBudget
    ? String(rawBudget).replace(/,/g, "")
    : null;

  const eventTypes = [
    "birthday",
    "wedding",
    "corporate",
    "conference",
    "engagement",
    "anniversary",
    "family",
    "reception",
  ];
  const eventType =
    context.eventType ??
    eventTypes.find((type) => lower.includes(type)) ??
    null;

  return {
    eventType,
    guestCount: guestMatch ? Number(guestMatch) : null,
    budget: normalizedBudget,
    preferences: context.preferences ?? [],
    menuPreferences: context.menuPreferences ?? [],
  };
}

function stripBudgetCommas(value) {
  return typeof value === "string" ? value.replace(/,/g, "") : value;
}

function safeHistory(history) {
  return history
    .slice(-6)
    .map(({ role, content }) => ({ role, content: content.slice(0, 1000) }));
}

function parseGeminiJson(text) {
  let candidate = text.trim();
  if (candidate.startsWith("```")) {
    candidate = candidate
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();
  }
  try {
    return JSON.parse(candidate);
  } catch {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service returned an unreadable recommendation.",
    );
  }
}

export async function recommendPackages({ message, context = {}, history = [] }) {
  if (suspiciousPatterns.some((pattern) => pattern.test(message))) {
    throw new AppError(
      400,
      "PROMPT_INJECTION_REJECTED",
      "The request contains instructions that conflict with the catering assistant's safety rules.",
    );
  }

  const requirements = extractRequirements(message, {
    ...context,
    budget:
      context.budget === undefined
        ? undefined
        : stripBudgetCommas(context.budget),
  });
  if (
    !requirements.budget &&
    context.budgetPerPerson &&
    requirements.guestCount
  ) {
    requirements.budget = (
      Number(stripBudgetCommas(context.budgetPerPerson)) *
      requirements.guestCount
    ).toFixed(2);
  }
  const budget =
    requirements.budget &&
    /^\d{1,12}(?:\.\d{1,2})?$/.test(requirements.budget)
      ? requirements.budget
      : null;

  if (!requirements.eventType || !requirements.guestCount || !budget) {
    return {
      answer:
        "I can help with a grounded recommendation, but I need the event type, guest count, and total budget in BDT.",
      recommendations: [],
      requirements,
      missingRequirements: [
        !requirements.eventType ? "eventType" : null,
        !requirements.guestCount ? "guestCount" : null,
        !budget ? "budget" : null,
      ].filter(Boolean),
    };
  }

  const packages = await retrieveGroundedPackages({
    guestCount: requirements.guestCount,
    budget,
  });

  const matchingPackages = packages.filter(
    (item) => item.fitsBudget && item.fitsGuestMinimum,
  );
  if (packages.length === 0 || matchingPackages.length === 0) {
    return {
      answer:
        "No currently published CaterPro package matches the supplied guest count and total budget. No date availability is being claimed.",
      recommendations: [],
      requirements,
      missingRequirements: [],
    };
  }

  const prompt = JSON.stringify(
    {
      customerRequest: {
        message: message.slice(0, 2000),
        eventType: requirements.eventType,
        guestCount: requirements.guestCount,
        budgetBDT: budget,
        budgetPerGuestBDT: (
          Number(budget) / requirements.guestCount
        ).toFixed(2),
        preferences: requirements.preferences,
        menuPreferences: requirements.menuPreferences,
      },
      verifiedPackages: packages,
      safeConversationContext: safeHistory(history),
      responseSchema: {
        answer: "string",
        recommendations: [
          {
            packageId: "24-character package ID from verifiedPackages",
            reason: "brief factual reason using verified package data",
            suggestedMenuItems:
              "names of menu items present in that package, if relevant",
          },
        ],
      },
      constraints: [
        "Recommend only verifiedPackages.",
        "Do not claim exact date availability.",
        "Explain when a package does not meet the guest minimum or total budget.",
        "Suggested menu item names must come only from that package.",
        "Do not mention internal IDs, database fields, or provider details.",
      ],
    },
    null,
    2,
  );

  const rawText = await callGemini({ prompt });
  const parsed = parseGeminiJson(rawText);
  const validation = aiResponseSchema.safeParse(parsed);
  if (!validation.success) {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service returned a response that failed validation.",
    );
  }

  const packageMap = new Map(packages.map((item) => [item.id, item]));
  const recommendations = validation.data.recommendations
    .map((recommendation) => {
      const packageDocument = packageMap.get(recommendation.packageId);
      if (!packageDocument) return null;
      const menuNames = new Set(
        packageDocument.menuItems.map((item) => item.name.toLowerCase()),
      );
      const suggestedMenuItems = recommendation.suggestedMenuItems.filter(
        (name) => menuNames.has(name.toLowerCase()),
      );
      return {
        packageId: packageDocument.id,
        name: packageDocument.name,
        description: packageDocument.description,
        categoryName: packageDocument.categoryName,
        pricePerPerson: packageDocument.pricePerPerson,
        minimumGuestCount: packageDocument.minimumGuestCount,
        estimatedTotal: packageDocument.estimatedTotal,
        fitsGuestMinimum: packageDocument.fitsGuestMinimum,
        fitsBudget: packageDocument.fitsBudget,
        menuItems: packageDocument.menuItems,
        images: packageDocument.images,
        reason: recommendation.reason,
        suggestedMenuItems,
      };
    })
    .filter(Boolean);

  return {
    answer: validation.data.answer,
    recommendations,
    requirements,
    missingRequirements: [],
  };
}
