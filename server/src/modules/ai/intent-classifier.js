import {
  findPolicyTopics,
  isActionRequest,
  isCapabilitiesQuestion,
  isCateringRelated,
  isGreetingOnly,
  isPackageBrowseQuestion,
  isThanksOnly,
} from "./caterpro-knowledge.js";

/**
 * Recommendation intent cues. These are deliberately planning-oriented so a
 * general question ("what packages do you have?") is handled by the browse
 * flow instead of being forced into the budget/guest clarification flow.
 */
const BOOK_REQUEST_INTENT_PATTERN =
  /^(?:please\s+)?(?:book|reserve)\b|\b(?:i want|i need|i'd like|i would like|looking for|trying) to (?:book|reserve)\b/i;

const PLANNING_CUE_PATTERN =
  /\b(?:recommend|recommendations?|suggest|suggestions?|compare|comparison|best|which (?:package|menu|option|one)|help me (?:plan|choose|pick|find)|planning|cheaper|cheapest|more options|other options|another option|fit(?:s)? (?:my|our|the) budget|within (?:my|our|the) budget)\b/i;

const SOFT_CUE_PATTERN =
  /\b(?:looking for|i need|i want|i'd like|i would like)\b/i;

const PREFERENCE_REQUEST_PATTERN =
  /\b(?:do you (?:have|serve|offer)|any|options?|something|anything|looking for|i (?:want|need|would like|'d like))\b/i;

function hasPlanningFields(requirements) {
  return Boolean(
    requirements?.eventType ||
      requirements?.guestCount ||
      requirements?.budget ||
      requirements?.budgetPerPerson,
  );
}

function hasAnyRequirement(requirements) {
  return Boolean(
    hasPlanningFields(requirements) ||
      requirements?.preferences?.length ||
      requirements?.menuPreferences?.length,
  );
}

/**
 * Deterministic intent router for one assistant message.
 *
 * `current` is parsed from the current message only; `resolved` merges
 * remembered context and bounded history. Current-message planning fields
 * override remembered ones, while follow-up edits ("make it 50 guests") use
 * the resolved requirements to continue an active planning conversation.
 */
export function classifyIntent({ message, current = {}, resolved = {} }) {
  const text = String(message ?? "").trim();
  const lower = text.toLowerCase();

  if (isGreetingOnly(text)) return { intent: "greeting", topics: [] };
  if (isThanksOnly(text)) return { intent: "thanks", topics: [] };
  if (isCapabilitiesQuestion(text)) {
    return { intent: "capabilities", topics: [] };
  }
  if (isActionRequest(text)) {
    return { intent: "action_request", topics: [] };
  }

  const policyTopics = findPolicyTopics(lower);
  if (policyTopics.length > 0) {
    const onlyBookingHow = policyTopics.every(
      (topic) => topic.id === "booking_how",
    );
    // "I want to book a package for 80 guests..." is a planning request, not
    // a request for the generic booking instructions. Procedural questions
    // ("How do I book a package?") always stay on the policy path.
    const bookingRequestWithDetails =
      onlyBookingHow &&
      BOOK_REQUEST_INTENT_PATTERN.test(lower) &&
      hasPlanningFields(current);
    if (!bookingRequestWithDetails) {
      return { intent: "policy", topics: policyTopics };
    }
  }

  const planningCue = PLANNING_CUE_PATTERN.test(lower);
  const softCue = SOFT_CUE_PATTERN.test(lower);
  const preferenceRequestCue = PREFERENCE_REQUEST_PATTERN.test(lower);
  const currentPlanning = hasPlanningFields(current);
  const resolvedPlanning = hasPlanningFields(resolved);
  const currentPrefs = Boolean(
    current.preferences?.length || current.menuPreferences?.length,
  );
  const resolvedPrefs = Boolean(
    resolved.preferences?.length || resolved.menuPreferences?.length,
  );
  const currentAny = hasAnyRequirement(current);
  const completeCurrent = Boolean(
    current.guestCount && (current.budget || current.budgetPerPerson),
  );
  const completeResolved = Boolean(
    resolved.guestCount && (resolved.budget || resolved.budgetPerPerson),
  );

  if (planningCue) {
    if (resolvedPlanning || currentPlanning) {
      return { intent: "recommendation", topics: [] };
    }
    if (resolvedPrefs || currentPrefs) {
      return { intent: "package_browse", topics: [] };
    }
    return { intent: "recommendation", topics: [] };
  }
  if (softCue && currentPlanning) {
    return { intent: "recommendation", topics: [] };
  }
  if (completeCurrent) {
    return { intent: "recommendation", topics: [] };
  }
  if (completeResolved && currentAny) {
    return { intent: "recommendation", topics: [] };
  }
  if (isPackageBrowseQuestion(lower)) {
    return { intent: "package_browse", topics: [] };
  }
  if (currentPlanning) {
    return { intent: "recommendation", topics: [] };
  }
  if (currentPrefs && (softCue || preferenceRequestCue)) {
    return { intent: "package_browse", topics: [] };
  }
  if (resolvedPrefs && softCue) {
    return { intent: "package_browse", topics: [] };
  }
  if (isCateringRelated(lower)) {
    return { intent: "general_catering", topics: [] };
  }
  return { intent: "out_of_scope", topics: [] };
}
