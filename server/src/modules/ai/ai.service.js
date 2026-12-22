import { z } from "zod";
import { AppError } from "../../utils/app-error.js";
import {
  callGemini,
  GENERAL_CATERING_SYSTEM_INSTRUCTION,
} from "./gemini.provider.js";
import { retrieveGroundedPackages } from "./package-retrieval.service.js";
import { classifyIntent } from "./intent-classifier.js";
import {
  ACTION_REQUEST_ANSWER,
  buildPolicyResponse,
  CAPABILITIES_ANSWER,
  DEFAULT_ACTIONS,
  DEFAULT_SUGGESTED_PROMPTS,
  GENERAL_CATERING_SUGGESTIONS,
  GREETING_ANSWER,
  OUT_OF_SCOPE_ANSWER,
  THANKS_ANSWER,
} from "./caterpro-knowledge.js";

const MAX_PROMPT_PACKAGES = 8;
const MAX_BROWSE_PACKAGES = 8;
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

const generalResponseSchema = z
  .object({
    answer: z.string().trim().min(1).max(3000),
  })
  .strict();

const BROWSE_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "about",
  "show",
  "list",
  "tell",
  "what",
  "whats",
  "which",
  "who",
  "where",
  "when",
  "how",
  "much",
  "many",
  "does",
  "do",
  "did",
  "can",
  "could",
  "would",
  "should",
  "have",
  "has",
  "you",
  "your",
  "our",
  "my",
  "me",
  "we",
  "of",
  "in",
  "on",
  "to",
  "from",
  "is",
  "are",
  "was",
  "were",
  "be",
  "it",
  "this",
  "that",
  "these",
  "those",
  "any",
  "some",
  "please",
  "want",
  "need",
  "looking",
  "options",
  "option",
  "available",
  "price",
  "prices",
  "cost",
  "costs",
  "menu",
  "menus",
  "package",
  "packages",
  "food",
  "foods",
  "dish",
  "dishes",
  "catering",
  "caterpro",
  "assistant",
  "under",
  "below",
  "less",
  "than",
  "give",
  "find",
  "see",
  "browse",
  "display",
  "per",
  "person",
  "guest",
  "guests",
  "people",
  "group",
  "event",
  "events",
  "order",
  "there",
  "here",
  "best",
  "good",
  "great",
  "nice",
  "cheap",
  "cheaper",
  "affordable",
  "vegetarian",
  "vegan",
  "halal",
  "non",
  "gluten",
  "free",
  "spicy",
  "mild",
  "dietary",
  "preference",
  "preferences",
  "type",
  "types",
  "kinds",
  "kind",
  "like",
  "offer",
  "offers",
  "serve",
  "anything",
]);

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

const SUFFIX_BUDGET_PATTERN =
  /\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:BDT|৳|\btaka\b)?\s+budget\b/i;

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
        remainingText.match(LABELLED_BUDGET_PATTERN)?.[1] ??
          remainingText.match(SUFFIX_BUDGET_PATTERN)?.[1] ??
          null,
      );
    }
  } else {
    const labelledTotal =
      remainingText.match(LABELLED_BUDGET_PATTERN) ??
      remainingText.match(SUFFIX_BUDGET_PATTERN);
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
      isIncluded: item.isIncluded,
    })),
    image: pkg.images[0] ?? null,
  };
}

function toBrowsePromptPackage(pkg) {
  return {
    ...toPromptPackage(pkg),
    fitsGuestMinimum: pkg.fitsGuestMinimum,
    fitsGuestMaximum: pkg.fitsGuestMaximum,
    fitsBudget: pkg.fitsBudget,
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
        "Only state a dietary attribute when it is explicitly present in the supplied package data (menu items include isVegetarian). Never claim halal, vegan, gluten-free, spicy, or similar attributes unless present.",
        "Do not claim date availability; no availability system was queried.",
        "Do not create, modify, or promise bookings or payments.",
        "Return valid JSON only.",
      ],
    },
    null,
    2,
  );
}

function buildBrowsePrompt({
  message,
  requirements,
  packages,
  excludedPackages,
  history,
}) {
  return JSON.stringify(
    {
      task: "Answer the customer's CaterPro package or menu question using only the supplied published package records.",
      customerRequest: {
        message: String(message).slice(0, 2000),
        eventType: requirements.eventType,
        guestCount: requirements.guestCount,
        budgetBDT: requirements.budget,
        budgetPerGuestBDT: requirements.budgetPerPerson,
        preferences: requirements.preferences,
        menuPreferences: requirements.menuPreferences,
      },
      verifiedPackages: packages.map(toBrowsePromptPackage),
      packagesExcludedByFilters: excludedPackages.map((pkg) => ({
        name: pkg.name,
        pricePerPerson: pkg.pricePerPerson,
        reason: pkg.reason,
      })),
      safeConversationContext: safeHistory(history),
      responseSchema: {
        answer: "string",
        recommendations: [
          {
            packageId:
              "24-character packageId copied from verifiedPackages for every package the answer directly lists or discusses",
            reason:
              "brief factual reason using only verified package data and the customer's question",
            suggestedMenuItems: [
              "exact menu item names copied from that package's menuItems",
            ],
          },
        ],
      },
      constraints: [
        "Only discuss or recommend packages from verifiedPackages. If the requested package, category, menu item, or dietary option is not present, say it is not in the currently published CaterPro catalog. Never guess or invent it.",
        "Never invent package names, prices, totals, menu items, currency amounts, availability, dates, or package IDs.",
        "Only state a dietary attribute when the supplied data explicitly supports it (menu items include isVegetarian). Never claim halal, vegan, gluten-free, spicy, or similar attributes unless present.",
        "Include in recommendations every package the answer directly lists or discusses (up to 6), using its exact packageId. Return an empty recommendations array only when no supplied package answers the question.",
        "Suggested menu items must be exact names from that package's menuItems list; suggest combinations of those items when asked.",
        "If guestCount is null, explain that a total estimate needs a guest count rather than assuming one. If budgetBDT is supplied without guestCount, do not present it as a confirmed fit.",
        "If verifiedPackages is empty, state that no published package matches; do not mention packagesExcludedByFilters as if they were verified candidates.",
        "Do not claim date availability; no availability system was queried.",
        "Do not create, modify, or promise bookings or payments.",
        "Respond with valid JSON only.",
      ],
    },
    null,
    2,
  );
}

function buildGeneralCateringPrompt({ message, history }) {
  return JSON.stringify(
    {
      question: String(message).slice(0, 2000),
      safeConversationContext: safeHistory(history),
      responseSchema: {
        answer:
          "string: concise general catering/event-planning guidance (at most 120 words)",
      },
      constraints: [
        "Answer only the general catering or event-planning question helpfully and concisely.",
        "Make clear the guidance is general and not a CaterPro package, policy, or availability commitment.",
        "Never invent or claim CaterPro packages, prices, menus, policies, discounts, dates, or availability; no CaterPro package records were supplied.",
        "Do not create, modify, or promise bookings or payments.",
        "If the question is unrelated to catering, events, food, or CaterPro, politely say you can only help with CaterPro catering topics.",
        "Respond with valid JSON only.",
      ],
    },
    null,
    2,
  );
}

function extractBrowseTokens(message) {
  const tokens = String(message ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .filter(
      (token) =>
        token.length >= 3 &&
        !/^\d+$/.test(token) &&
        !BROWSE_STOP_WORDS.has(token),
    );
  return uniqueList(tokens, 20);
}

function scoreBrowsePackage(pkg, tokens, lowerMessage) {
  const nameLower = pkg.name.toLowerCase();
  const categoryLower = pkg.categoryName.toLowerCase();
  const descriptionLower = pkg.description.toLowerCase();
  const menuText = pkg.menuItems
    .map((item) => `${item.name} ${item.description}`.toLowerCase())
    .join(" ");
  let score = 0;
  if (nameLower && lowerMessage.includes(nameLower)) score += 10;
  for (const token of tokens) {
    if (nameLower.includes(token)) score += 4;
    if (categoryLower.includes(token)) score += 2;
    if (descriptionLower.includes(token)) score += 1;
    if (menuText.includes(token)) score += 1;
  }
  return score;
}

function rankBrowseCandidates(packages, message) {
  const tokens = extractBrowseTokens(message);
  const lowerMessage = String(message ?? "").toLowerCase();
  const scored = packages.map((pkg) => ({
    pkg,
    score: scoreBrowsePackage(pkg, tokens, lowerMessage),
  }));
  const hasRelevantTokenMatches = scored.some((entry) => entry.score > 0);
  scored.sort((left, right) => {
    if (hasRelevantTokenMatches) {
      const scoreDelta = right.score - left.score;
      if (scoreDelta !== 0) return scoreDelta;
    }
    const priceDelta =
      Number(left.pkg.pricePerPerson) - Number(right.pkg.pricePerPerson);
    if (priceDelta !== 0) return priceDelta;
    return left.pkg.name.localeCompare(right.pkg.name);
  });
  return scored.slice(0, MAX_BROWSE_PACKAGES).map((entry) => entry.pkg);
}

function toBrowseExcludedPackage(pkg, reason) {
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
    reason,
  };
}

function applyBrowseFilters(packages, requirements) {
  let candidates = packages;
  const excludedPackages = [];

  // A per-person budget can be checked without knowing the guest count.
  if (requirements.budgetPerPerson && !requirements.guestCount) {
    const limit = Number(requirements.budgetPerPerson);
    if (Number.isFinite(limit) && limit > 0) {
      const matching = [];
      const overBudget = [];
      for (const pkg of candidates) {
        if (Number(pkg.pricePerPerson) <= limit) matching.push(pkg);
        else overBudget.push(pkg);
      }
      for (const pkg of overBudget) {
        excludedPackages.push(
          toBrowseExcludedPackage(
            pkg,
            `${pkg.name} costs BDT ${Number(pkg.pricePerPerson).toFixed(2)} per person, which is above the stated BDT ${limit.toFixed(2)} per-person budget.`,
          ),
        );
      }
      if (matching.length === 0) {
        return {
          candidates: [],
          excludedPackages,
          emptyReason: `No currently published CaterPro package has a price per person at or below BDT ${limit.toFixed(2)}.`,
        };
      }
      candidates = matching;
    }
  }

  const preferences = preferencesList(requirements);
  const wantsVegetarian =
    preferences.includes("vegetarian") &&
    !preferences.includes("non-vegetarian");
  if (wantsVegetarian) {
    const matching = candidates.filter((pkg) =>
      pkg.menuItems.some((item) => item.isVegetarian === true),
    );
    const withoutVegetarian = candidates.filter(
      (pkg) => !matching.includes(pkg),
    );
    for (const pkg of withoutVegetarian) {
      excludedPackages.push(
        toBrowseExcludedPackage(
          pkg,
          `${pkg.name} does not list a vegetarian menu item in its published menu data.`,
        ),
      );
    }
    if (matching.length === 0) {
      return {
        candidates: [],
        excludedPackages,
        emptyReason:
          "No currently published CaterPro package lists a vegetarian menu item in its published menu data.",
      };
    }
    candidates = matching;
  }

  if (requirements.eventType) {
    const event = requirements.eventType.toLowerCase();
    const matching = candidates.filter((pkg) =>
      `${pkg.categoryName} ${pkg.name} ${pkg.description}`
        .toLowerCase()
        .includes(event),
    );
    if (matching.length > 0) {
      candidates = matching;
    } else {
      const categories = [...new Set(packages.map((pkg) => pkg.categoryName))]
        .filter(Boolean)
        .slice(0, 8);
      return {
        candidates: [],
        excludedPackages,
        emptyReason: `No currently published CaterPro package is listed for “${requirements.eventType}” in its name, description, or category. Published package categories currently include: ${categories.join(", ") || "none"}.`,
      };
    }
  }

  return { candidates, excludedPackages, emptyReason: null };
}

function preferencesList(requirements) {
  return Array.isArray(requirements.preferences)
    ? requirements.preferences
    : [];
}

function mapValidatedRecommendations({
  candidates,
  packageById,
  requireAtLeastOne,
}) {
  const seenPackageIds = new Set();
  const recommendations = [];

  for (const candidate of candidates) {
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
    for (const rawName of candidate.suggestedMenuItems ?? []) {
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

  if (requireAtLeastOne && recommendations.length === 0) {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service did not return a verified package recommendation.",
    );
  }
  return recommendations;
}

function assistantResponse({
  intent,
  answer,
  requirements,
  recommendations = [],
  excludedPackages = [],
  missingRequirements = [],
  actions = [],
  suggestedPrompts = [],
}) {
  return {
    intent,
    answer,
    recommendations,
    excludedPackages,
    requirements,
    missingRequirements,
    actions,
    suggestedPrompts,
  };
}

async function answerGeneralCatering({ message, history }) {
  const prompt = buildGeneralCateringPrompt({ message, history });
  let rawText;
  try {
    rawText = await callGemini({
      prompt,
      systemInstruction: GENERAL_CATERING_SYSTEM_INSTRUCTION,
    });
  } catch {
    throw new AppError(
      502,
      "AI_PROVIDER_UNAVAILABLE",
      "The catering assistant is temporarily unavailable. Please try again shortly.",
    );
  }
  const validation = generalResponseSchema.safeParse(parseGeminiJson(rawText));
  if (!validation.success) {
    throw new AppError(
      502,
      "AI_RESPONSE_REJECTED",
      "The AI service returned a response that failed validation.",
    );
  }
  return validation.data.answer;
}

async function browsePublishedPackages({
  message,
  currentRequirements,
  requirements,
  history,
}) {
  const retrieved = await retrieveGroundedPackages({
    guestCount: currentRequirements.guestCount,
    budget: currentRequirements.budget,
  });

  if (retrieved.length === 0) {
    return assistantResponse({
      intent: "package_browse",
      answer:
        "There are no published CaterPro packages available right now. No date availability was checked, and no booking or payment was created.",
      requirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  const filtered = applyBrowseFilters(retrieved, currentRequirements);
  const excludedPackages = filtered.excludedPackages.slice(
    0,
    MAX_EXCLUDED_PACKAGES,
  );
  if (filtered.candidates.length === 0) {
    return assistantResponse({
      intent: "package_browse",
      answer: `${filtered.emptyReason} No date availability was checked, and no booking or payment was created.`,
      requirements,
      excludedPackages,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  const shortlistedPackages = rankBrowseCandidates(
    filtered.candidates,
    message,
  );
  const prompt = buildBrowsePrompt({
    message,
    requirements: currentRequirements,
    packages: shortlistedPackages,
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
  const recommendations = mapValidatedRecommendations({
    candidates: validation.data.recommendations,
    packageById,
    requireAtLeastOne: false,
  });

  return assistantResponse({
    intent: "package_browse",
    answer: validation.data.answer,
    requirements,
    recommendations,
    excludedPackages,
    actions: [{ label: "Browse all packages", href: "/packages" }],
    suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
  });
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

  const currentRequirements = parseTextRequirements(message);
  const classification = classifyIntent({
    message,
    current: currentRequirements,
    resolved: requirements,
  });

  if (classification.intent === "greeting") {
    return assistantResponse({
      intent: "greeting",
      answer: GREETING_ANSWER,
      requirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  if (classification.intent === "thanks") {
    return assistantResponse({
      intent: "thanks",
      answer: THANKS_ANSWER,
      requirements,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  if (classification.intent === "capabilities") {
    return assistantResponse({
      intent: "capabilities",
      answer: CAPABILITIES_ANSWER,
      requirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  if (classification.intent === "action_request") {
    return assistantResponse({
      intent: "action_request",
      answer: ACTION_REQUEST_ANSWER,
      requirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  if (classification.intent === "policy") {
    const policy = buildPolicyResponse(classification.topics);
    return assistantResponse({
      intent: "policy",
      answer: policy.answer,
      requirements,
      actions: policy.actions,
      suggestedPrompts: policy.suggestedPrompts,
    });
  }

  if (classification.intent === "package_browse") {
    return browsePublishedPackages({
      message,
      currentRequirements,
      requirements,
      history: history ?? [],
    });
  }

  if (classification.intent === "general_catering") {
    const answer = await answerGeneralCatering({
      message,
      history: history ?? [],
    });
    return assistantResponse({
      intent: "general_catering",
      answer,
      requirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: GENERAL_CATERING_SUGGESTIONS.slice(0, 3),
    });
  }

  if (classification.intent === "out_of_scope") {
    return assistantResponse({
      intent: "out_of_scope",
      answer: OUT_OF_SCOPE_ANSWER,
      requirements,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
  }

  if (missingRequirements.length > 0) {
    return assistantResponse({
      intent: "recommendation",
      answer: clarificationAnswer(missingRequirements),
      requirements,
      missingRequirements,
      actions: DEFAULT_ACTIONS,
      suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    });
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
    return assistantResponse({
      intent: "recommendation",
      answer: `No currently published CaterPro package matches ${requirements.guestCount} guests with a total budget of BDT ${Number(requirements.budget).toFixed(2)} under the current package limits.${reasonText} No date availability was checked, and no booking or payment was created.`,
      requirements,
      excludedPackages,
      actions: [{ label: "Browse all packages", href: "/packages" }],
      suggestedPrompts: [
        "Show me all published packages",
        "What should I consider when choosing a wedding menu?",
        "How do I book a package?",
      ],
    });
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
  const recommendations = mapValidatedRecommendations({
    candidates: validation.data.recommendations,
    packageById,
    requireAtLeastOne: true,
  });

  return assistantResponse({
    intent: "recommendation",
    answer: validation.data.answer,
    requirements,
    recommendations,
    excludedPackages,
    actions: [{ label: "Browse all packages", href: "/packages" }],
    suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
  });
}
