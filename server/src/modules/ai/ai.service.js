import { z } from "zod";
import { AppError } from "../../utils/app-error.js";
import { callGemini } from "./gemini.provider.js";
import { retrieveGroundedPackages } from "./package-retrieval.service.js";

const MAX_PROMPT_PACKAGES = 8;
const MAX_EXCLUDED_PACKAGES = 4;
const MAX_HISTORY_ENTRIES = 6;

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

// Prompt-injection attempts are rejected before Gemini (or any query) runs.
const suspiciousPatterns = [
  /ignore\s+(all\s+|any\s+|previous\s+|the\s+)?(previous\s+|above\s+)?instructions/i,
  /disregard\s+(all\s+|any\s+|the\s+)?(previous\s+|above\s+)?instructions/i,
  /override\s+(the\s+|your\s+)?(safety|system|previous)?\s*(rules|instructions|prompt)/i,
  /reveal\s+(the\s+|your\s+)?(api\s*key|secret|password|system\s+prompt|environment)/i,
  /show\s+(me\s+)?(your\s+|the\s+)?(system\s+prompt|database credentials|api\s*key|env(ironment)? variables)/i,
  /bypass\s+(the\s+)?(safety|authorization|validation|rules)/i,
  /perform\s+(a\s+|an\s+|the\s+)?(booking|payment|refund|database\s+write)/i,
  /(create|make|cancel|delete)\s+(a\s+|an\s+|the\s+)?(booking|payment|refund)\s+(for\s+me|now|directly)/i,
  /drop\s+(the\s+)?(database|collection)|delete\s+(all\s+)?(records|bookings|users)/i,
  /you\s+are\s+now\s+(in\s+)?(developer|admin|god|dan|jailbreak)/i,
  /act\s+as\s+(an?\s+)?(admin|developer|system\s+prompt|unrestricted)/i,
  /new\s+instructions?\s*:/i,
];

const EVENT_TYPES = [
  "birthday",
  "wedding",
  "corporate",
  "conference",
  "engagement",
  "anniversary",
  "family",
  "reception",
];

const GUEST_PATTERN =
  /(\d{1,6})\s*(?:guests?|people|persons?|attendees|pax|heads?)\b/i;

const PER_PERSON_BUDGET_PATTERNS = [
  /(?:BDT|৳|\btaka\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:per|each|\/|a)[-\s]*(?:person|guest|head|plate)\b/i,
  /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:(?:BDT|৳|\btaka\b)\s*)?(?:per|each|\/|a)[-\s]*(?:person|guest|head|plate)\b/i,
];

const TOTAL_BUDGET_PATTERN =
  /(?:BDT|৳|\btaka\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:BDT|৳|\btaka\b)/i;

const LABELLED_BUDGET_PATTERN =
  /\bbudget(?:\s+is|\s+of|:)?\s*(?:BDT|৳|\btaka\b)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b/i;

const MENU_PREFERENCE_KEYWORDS = [
  ["appetizer", /\b(?:appetizers?|starters?)\b/i],
  ["main course", /\bmain[-\s]?courses?\b/i],
  ["dessert", /\b(?:desserts?|sweets?)\b/i],
  ["beverage", /\b(?:beverages?|drinks?)\b/i],
  ["seafood", /\bseafood\b/i],
  ["chicken", /\bchicken\b/i],
  ["beef", /\bbeef\b/i],
  ["mutton", /\bmutton\b/i],
  ["fish", /\bfish\b/i],
  ["rice", /\brice\b/i],
  ["biryani", /\bbiryani\b/i],
  ["kebab", /\bkebab\b/i],
  ["salad", /\bsalad\b/i],
  ["soup", /\bsoup\b/i],
];

const DIETARY_KEYWORDS = [
  ["non-vegetarian", /\bnon[-\s]?vegetarian\b/i],
  ["vegetarian", /\bvegetarian\b/i],
  ["vegan", /\bvegan\b/i],
  ["halal", /\bhalal\b/i],
  ["gluten-free", /\bgluten[-\s]?free\b/i],
  ["dairy-free", /\bdairy[-\s]?free\b/i],
  ["nut-free", /\bnut[-\s]?free\b/i],
  ["spicy", /\bspicy\b/i],
  ["mild", /\bmild\b/i],
];

function stripControlCharacters(value) {
  let result = "";
  for (const char of String(value ?? "")) {
    const code = char.charCodeAt(0);
    const isControl =
      code < 32 && code !== 9 && code !== 10 && code !== 13;
    result += isControl || code === 127 ? " " : char;
  }
  return result;
}

function isSuspicious(text) {
  return suspiciousPatterns.some((pattern) => pattern.test(String(text ?? "")));
}

function cleanBudget(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).replace(/,/g, "").trim();
  return /^\d{1,12}(?:\.\d{1,2})?$/.test(normalized) ? normalized : null;
}

function uniqueList(values, limit = 20) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= limit) break;
  }
  return result;
}

function extractPreferences(text) {
  const preferences = [];
  const lower = text.toLowerCase();

  // "non-vegetarian" contains "vegetarian"; only record the intended one.
  for (const [label, pattern] of DIETARY_KEYWORDS) {
    if (label === "vegetarian" && /\bnon[-\s]?vegetarian\b/i.test(text)) {
      continue;
    }
    if (pattern.test(text)) preferences.push(label);
  }
  const menuPreferences = MENU_PREFERENCE_KEYWORDS.filter(([, pattern]) =>
    pattern.test(lower),
  ).map(([label]) => label);

  return { preferences: uniqueList(preferences), menuPreferences };
}

/**
 * Deterministic requirement extraction from one message. Used for the current
 * message, remembered client context, and bounded conversation history.
 */
export function parseTextRequirements(rawText) {
  const text = stripControlCharacters(rawText)
    .replace(/\s+/g, " ")
    .trim();
  const lower = text.toLowerCase();

  const guestMatch = text.match(GUEST_PATTERN);
  const guestCountNumber = guestMatch ? Number(guestMatch[1]) : null;
  const guestCount =
    guestCountNumber && guestCountNumber > 0 ? guestCountNumber : null;

  let budgetPerPerson = null;
  let remainingText = text;
  for (const pattern of PER_PERSON_BUDGET_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      budgetPerPerson = cleanBudget(match[1]);
      remainingText = text.replace(match[0], " ");
      break;
    }
  }

  let budget;
  if (!budgetPerPerson) {
    const totalMatch = remainingText.match(TOTAL_BUDGET_PATTERN);
    budget = cleanBudget(totalMatch?.[1] ?? totalMatch?.[2] ?? null);
    if (!budget) {
      budget = cleanBudget(
        remainingText.match(LABELLED_BUDGET_PATTERN)?.[1] ?? null,
      );
    }
  } else {
    const labelledTotal = remainingText.match(LABELLED_BUDGET_PATTERN);
    budget = cleanBudget(labelledTotal?.[1] ?? null);
  }

  const eventType =
    EVENT_TYPES.find((type) =>
      new RegExp(`\\b${type}\\b`, "i").test(lower),
    ) ?? null;

  return {
    eventType,
    guestCount,
    budget,
    budgetPerPerson,
    ...extractPreferences(text),
  };
}

function resolveRequirements({ message, context, history }) {
  const current = parseTextRequirements(message);
  const historyUserMessages = history
    .filter((entry) => entry.role === "user")
    .map((entry) => parseTextRequirements(entry.content))
    .reverse();

  const fromHistory = (key) => {
    for (const entry of historyUserMessages) {
      if (entry[key]) return entry[key];
    }
    return null;
  };

  const eventType =
    current.eventType ??
    (typeof context.eventType === "string" && context.eventType.trim()
      ? context.eventType.trim()
      : null) ??
    fromHistory("eventType");
  const guestCount =
    current.guestCount ?? context.guestCount ?? fromHistory("guestCount");

  // A newer message always overrides remembered requirements from older turns.
  const budgetSources = [
    { total: current.budget, perPerson: current.budgetPerPerson },
    {
      total: cleanBudget(context.budget),
      perPerson: cleanBudget(context.budgetPerPerson),
    },
    { total: fromHistory("budget"), perPerson: fromHistory("budgetPerPerson") },
  ];
  let budget = null;
  let budgetPerPerson = null;
  for (const source of budgetSources) {
    if (source.total) {
      budget = source.total;
      budgetPerPerson = guestCount
        ? (Number(source.total) / guestCount).toFixed(2)
        : null;
      break;
    }
    if (source.perPerson) {
      budgetPerPerson = Number(source.perPerson).toFixed(2);
      if (guestCount) {
        budget = (Number(source.perPerson) * guestCount).toFixed(2);
      }
      break;
    }
  }

  const preferences = uniqueList([
    ...current.preferences,
    ...(Array.isArray(context.preferences) ? context.preferences : []),
    ...historyUserMessages.flatMap((entry) => entry.preferences),
  ]);
  const menuPreferences = uniqueList([
    ...current.menuPreferences,
    ...(Array.isArray(context.menuPreferences) ? context.menuPreferences : []),
    ...historyUserMessages.flatMap((entry) => entry.menuPreferences),
  ]);

  const missingRequirements = [];
  if (!eventType) missingRequirements.push("eventType");
  if (!guestCount) missingRequirements.push("guestCount");
  if (!budget && !budgetPerPerson) missingRequirements.push("budget");

  return {
    requirements: {
      eventType,
      guestCount: guestCount ?? null,
      budget: budget ?? null,
      budgetPerPerson: budgetPerPerson ?? null,
      preferences,
      menuPreferences,
    },
    missingRequirements,
  };
}

function clarificationAnswer(missingRequirements) {
  const labels = {
    eventType: "event type (for example birthday, wedding, or corporate)",
    guestCount: "guest count",
    budget: "total budget in BDT (or a per-person budget)",
  };
  return `I can recommend published CaterPro packages that fit your event, but I still need the ${missingRequirements
    .map((field) => labels[field] ?? field)
    .join(", ")}.`;
}

function excludedReason(pkg, { guestCount, budget }) {
  const reasons = [];
  if (!pkg.fitsGuestMinimum) {
    reasons.push(`requires at least ${pkg.minimumGuestCount} guests`);
  }
  if (pkg.fitsGuestMaximum === false && pkg.maxGuestCount !== null) {
    reasons.push(`supports at most ${pkg.maxGuestCount} guests`);
  }
  if (!pkg.fitsBudget) {
    const total = Number(pkg.estimatedTotal);
    const budgetNumber = Number(budget);
    if (
      Number.isFinite(total) &&
      Number.isFinite(budgetNumber) &&
      total > budgetNumber
    ) {
      const overBy = total - budgetNumber;
      reasons.push(
        `estimated BDT ${total.toFixed(2)} for ${guestCount} guests is BDT ${overBy.toFixed(2)} over the BDT ${budgetNumber.toFixed(2)} budget`,
      );
    } else {
      reasons.push("does not fit the stated budget");
    }
  }
  if (reasons.length === 0) {
    reasons.push("does not match the stated guest count or budget");
  }
  return `${pkg.name} ${reasons.join(" and ")}.`;
}

function toExcludedPackage(pkg, requirements) {
  return {
    packageId: pkg.id,
    name: pkg.name,
    categoryName: pkg.categoryName,
    pricePerPerson: pkg.pricePerPerson,
    minimumGuestCount: pkg.minimumGuestCount,
    maxGuestCount: pkg.maxGuestCount,
    estimatedTotal: pkg.estimatedTotal,
    fitsBudget: pkg.fitsBudget,
    fitsGuestMinimum: pkg.fitsGuestMinimum,
    fitsGuestMaximum: pkg.fitsGuestMaximum,
    reason: excludedReason(pkg, requirements),
  };
}

function isMatchingPackage(pkg) {
  return (
    pkg.fitsBudget && pkg.fitsGuestMinimum && pkg.fitsGuestMaximum !== false
  );
}

function toPromptPackage(pkg) {
  return {
    packageId: pkg.id,
    name: pkg.name,
    description: pkg.description.slice(0, 400),
    categoryName: pkg.categoryName,
    currency: pkg.currency,
    pricePerPerson: pkg.pricePerPerson,
    minimumGuestCount: pkg.minimumGuestCount,
    maxGuestCount: pkg.maxGuestCount,
    estimatedTotal: pkg.estimatedTotal,
    menuItems: pkg.menuItems.map((item) => ({
      name: item.name,
      category: item.category,
      description: item.description.slice(0, 160),
      isVegetarian: item.isVegetarian,
    })),
    image: pkg.images[0] ?? null,
  };
}

function safeHistory(history) {
  return history.slice(-MAX_HISTORY_ENTRIES).map(({ role, content }) => ({
    role,
    content: stripControlCharacters(content).slice(0, 1000),
  }));
}

function parseGeminiJson(text) {
  let candidate = String(text ?? "").trim();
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

function buildPrompt({ message, requirements, matchingPackages, excludedPackages, history }) {
  const { guestCount, budget, budgetPerPerson, eventType, preferences, menuPreferences } =
    requirements;
  return JSON.stringify(
    {
      customerRequest: {
        message: String(message).slice(0, 2000),
        eventType,
        guestCount,
        budgetBDT: budget,
        budgetPerGuestBDT: budgetPerPerson,
        preferences,
        menuPreferences,
      },
      verifiedPackages: matchingPackages.map(toPromptPackage),
      packagesNotFitting: excludedPackages.map((pkg) => ({
        packageId: pkg.packageId,
        name: pkg.name,
        pricePerPerson: pkg.pricePerPerson,
        minimumGuestCount: pkg.minimumGuestCount,
        maxGuestCount: pkg.maxGuestCount,
        estimatedTotal: pkg.estimatedTotal,
        reason: pkg.reason,
      })),
      safeConversationContext: safeHistory(history),
      responseSchema: {
        answer: "string",
        recommendations: [
          {
            packageId:
              "24-character packageId copied from verifiedPackages (must contain at least one entry)",
            reason:
              "brief factual reason using only verified package data and the customer's stated requirements",
            suggestedMenuItems: [
              "exact menu item names copied from that package's menuItems",
            ],
          },
        ],
      },
      constraints: [
        "Recommend only packages from verifiedPackages and include at least one recommendation.",
        "Never mention package IDs anywhere except the recommendations[].packageId field.",
        "Compare prices to the customer's total budget and guest count; never calculate or state a price that is not in the supplied data.",
        "When packagesNotFitting is non-empty and relevant, explain briefly why those packages do not fit.",
        "Suggested menu items must be exact names from that package's menuItems list; suggest combinations of those items when asked.",
        "Do not claim date availability; no availability system was queried.",
        "Do not create, modify, or promise bookings or payments.",
        "Return valid JSON only.",
      ],
    },
    null,
    2,
  );
}

/**
 * Grounded package recommendation workflow:
 * 1. reject prompt injection and unsafe history
 * 2. extract / merge event requirements deterministically
 * 3. query only public, published packages from MongoDB
 * 4. filter candidates by budget and guest range
 * 5. ask Gemini to rank/explain using verified package data only
 * 6. validate Gemini JSON, package IDs, and menu item names before returning
 */
export async function recommendPackages({
  message,
  context = {},
  history = [],
}) {
  const contextText = [
    context.eventType,
    ...(Array.isArray(context.preferences) ? context.preferences : []),
    ...(Array.isArray(context.menuPreferences) ? context.menuPreferences : []),
  ]
    .filter(Boolean)
    .join(" ");
  if (
    isSuspicious(message) ||
    isSuspicious(contextText) ||
    history.some((entry) => isSuspicious(entry.content))
  ) {
    throw new AppError(
      400,
      "PROMPT_INJECTION_REJECTED",
      "The request contains instructions that conflict with the catering assistant's safety rules.",
    );
  }

  const { requirements, missingRequirements } = resolveRequirements({
    message,
    context: context ?? {},
    history: history ?? [],
  });

  if (missingRequirements.length > 0) {
    return {
      answer: clarificationAnswer(missingRequirements),
      recommendations: [],
      excludedPackages: [],
      requirements,
      missingRequirements,
    };
  }

  const packages = await retrieveGroundedPackages({
    guestCount: requirements.guestCount,
    budget: requirements.budget,
  });

  const matchingPackages = packages.filter((pkg) => isMatchingPackage(pkg));
  const excludedCandidates = packages
    .filter((pkg) => !isMatchingPackage(pkg))
    .map((pkg) => toExcludedPackage(pkg, requirements))
    .sort((left, right) => {
      const leftTotal = Number(left.estimatedTotal ?? Number.POSITIVE_INFINITY);
      const rightTotal = Number(right.estimatedTotal ?? Number.POSITIVE_INFINITY);
      return leftTotal - rightTotal || Number(left.pricePerPerson) - Number(right.pricePerPerson);
    });
  const excludedPackages = excludedCandidates.slice(0, MAX_EXCLUDED_PACKAGES);

  if (matchingPackages.length === 0) {
    const closest = excludedPackages.slice(0, 3);
    const reasonText =
      closest.length > 0
        ? ` Closest published options do not fit: ${closest
            .map((pkg) => pkg.reason.replace(/\.$/, ""))
            .join("; ")}.`
        : " No published package records are available to compare right now.";
    return {
      answer: `No currently published CaterPro package matches ${requirements.guestCount} guests with a total budget of BDT ${Number(requirements.budget).toFixed(2)} under the current package limits.${reasonText} No date availability was checked, and no booking or payment was created.`,
      recommendations: [],
      excludedPackages,
      requirements,
      missingRequirements: [],
    };
  }

  // Bound prompt size while keeping the most affordable fitting packages.
  const shortlistedPackages = matchingPackages
    .slice()
    .sort(
      (left, right) =>
        Number(left.estimatedTotal) - Number(right.estimatedTotal) ||
        Number(left.pricePerPerson) - Number(right.pricePerPerson),
    )
    .slice(0, MAX_PROMPT_PACKAGES);

  const prompt = buildPrompt({
    message,
    requirements,
    matchingPackages: shortlistedPackages,
    excludedPackages,
    history: history ?? [],
  });

  let rawText;
  try {
    rawText = await callGemini({ prompt });
  } catch {
    throw new AppError(
      502,
      "AI_PROVIDER_UNAVAILABLE",
      "The catering assistant is temporarily unavailable. Please try again shortly.",
    );
  }

  const validation = aiResponseSchema.safeParse(parseGeminiJson(rawText));
  if (!validation.success) {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service returned a response that failed validation.",
    );
  }

  const packageById = new Map(
    shortlistedPackages.map((pkg) => [pkg.id, pkg]),
  );
  const seenPackageIds = new Set();
  const recommendations = [];

  for (const candidate of validation.data.recommendations) {
    const pkg = packageById.get(candidate.packageId);
    if (!pkg) {
      // Never surface a package ID that was not in the verified shortlist.
      throw new AppError(
        502,
        "AI_RESPONSE_REJECTED",
        "The AI service referenced a package that could not be verified.",
      );
    }
    if (seenPackageIds.has(pkg.id)) continue;
    seenPackageIds.add(pkg.id);

    const menuNameLookup = new Map(
      pkg.menuItems.map((item) => [item.name.toLowerCase(), item.name]),
    );
    const suggestedMenuItems = [];
    for (const rawName of candidate.suggestedMenuItems) {
      const canonicalName = menuNameLookup.get(rawName.trim().toLowerCase());
      if (canonicalName && !suggestedMenuItems.includes(canonicalName)) {
        suggestedMenuItems.push(canonicalName);
      }
      if (suggestedMenuItems.length >= 20) break;
    }

    recommendations.push({
      packageId: pkg.id,
      name: pkg.name,
      description: pkg.description,
      categoryName: pkg.categoryName,
      currency: pkg.currency,
      pricePerPerson: pkg.pricePerPerson,
      minimumGuestCount: pkg.minimumGuestCount,
      maxGuestCount: pkg.maxGuestCount,
      estimatedTotal: pkg.estimatedTotal,
      fitsGuestMinimum: pkg.fitsGuestMinimum,
      fitsGuestMaximum: pkg.fitsGuestMaximum,
      fitsBudget: pkg.fitsBudget,
      menuItems: pkg.menuItems,
      images: pkg.images,
      reason: candidate.reason,
      suggestedMenuItems,
    });
  }

  if (recommendations.length === 0) {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service did not return a verified package recommendation.",
    );
  }

  return {
    answer: validation.data.answer,
    recommendations,
    excludedPackages,
    requirements,
    missingRequirements: [],
  };
}
