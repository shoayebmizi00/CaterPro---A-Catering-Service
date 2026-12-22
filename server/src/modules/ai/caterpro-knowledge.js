/**
 * Grounded CaterPro knowledge used by the assistant for policy and general
 * questions. Every statement mirrors the actual platform workflow in
 * server/src/modules and docs/business-rules.md. Keep this file in sync when
 * booking, payment, review, or account behavior changes.
 */

export const DEFAULT_SUGGESTED_PROMPTS = [
  "A birthday party for 80 guests with a 40,000 BDT budget",
  "What packages do you have for a wedding?",
  "How do I book a package?",
  "When can I pay for a completed booking?",
];

export const GREETING_ANSWER =
  "Hello! I’m the CaterPro Assistant. I can compare published CaterPro packages against your event details, show menus and pricing, explain booking, payment, cancellation, and review rules, and share general catering guidance. What would you like to know?";

export const THANKS_ANSWER =
  "You’re welcome! Ask me anytime about CaterPro packages, menus, bookings, payments, or catering guidance.";

export const CAPABILITIES_ANSWER =
  "I’m the CaterPro Assistant. I can: (1) recommend published CaterPro packages from your event type, guest count, budget, and menu preferences; (2) answer questions about published packages, menus, prices, and guest ranges; (3) explain CaterPro’s booking, payment, cancellation, review, account, and notification rules; and (4) give general catering and menu-planning guidance. I cannot check live date availability, access your bookings or payments, or create, cancel, or pay for a booking — those actions stay in the CaterPro pages.";

export const ACTION_REQUEST_ANSWER =
  "I can’t create, cancel, or pay for bookings myself, and I have no access to your account or payment records. To submit a request, browse published packages at /packages. To manage or pay for an existing booking, open /dashboard/customer/bookings. I can still explain the rules or compare packages for you.";

export const OUT_OF_SCOPE_ANSWER =
  "I’m focused on CaterPro catering topics. I can help compare published packages and menus, explain booking, payment, cancellation, and review rules, or share general catering guidance. I can’t help with unrelated topics.";

export const GENERAL_CATERING_SUGGESTIONS = [
  "What should I consider when choosing a wedding menu?",
  "How many appetizers and main courses should I plan per guest?",
  "How do I balance vegetarian and non-vegetarian dishes in a buffet?",
];

export const DEFAULT_ACTIONS = [
  { label: "Browse packages", href: "/packages" },
  { label: "My bookings", href: "/dashboard/customer/bookings" },
];

export const POLICY_TOPICS = [
  {
    id: "booking_how",
    priority: 1,
    patterns: [
      /\bhow (?:do|can|should|would) i (?:book|reserve|submit)\b/,
      /\bhow to (?:book|reserve)\b/,
      /\bwhere (?:do|can|should) i (?:book|reserve|submit)\b/,
      /\b(?:book|reserve)\s+(?:a\s+|an\s+|my\s+|the\s+)?(?:booking|reservation|package|request)\b/,
      /\b(?:booking|reservation)\s+(?:process|steps?|workflow|rules?|help)\b/,
      /\b(?:want|need|like|trying) to (?:book|reserve|submit a booking)\b/,
    ],
    answer:
      "To book, browse the published packages at /packages, open the package you want, and submit a booking request with your event type, event date, venue/address, guest count, and any special instructions. The request starts as Pending and Unpaid. The package’s manager must accept it before it becomes Confirmed. A booking request is not a confirmed reservation, and CaterPro does not check event-date availability automatically.",
    actions: [
      { label: "Browse packages", href: "/packages" },
      { label: "My bookings", href: "/dashboard/customer/bookings" },
    ],
    suggestedPrompts: [
      "A birthday party for 80 guests with a 40,000 BDT budget",
      "What happens after I submit a booking request?",
      "When can I pay for a completed booking?",
    ],
  },
  {
    id: "booking_status",
    priority: 13,
    patterns: [
      /\b(?:booking|request)\s+(?:status|progress|tracking|history|stages?|workflow)\b/,
      /\b(?:track|check|see|view)\s+(?:my\s+)?(?:booking|request)\b/,
      /\b(?:show|list|view|see)\s+(?:my\s+)?bookings?\b/,
      /\bwhat happens (?:next|after|once)\b/,
      /\bhow (?:do|will) i know if (?:my booking|the manager|it) (?:was |is )?(?:accepted|confirmed|approved|rejected)\b/,
      /\bwhat does (?:pending|confirmed|preparation|in progress|completed|rejected|cancelled) mean\b/,
      /\b(?:when will|how long until|how long before)\b.{0,30}\b(?:confirm|confirmed|accept|accepted|approved|decision)\b/,
    ],
    answer:
      "Bookings move through these statuses: Pending (waiting for the manager’s decision), Confirmed (accepted by the manager), Preparation, In Progress, and Completed. Rejected and Cancelled are final statuses. Only Completed bookings become eligible for payment. You can view the status and history of your own bookings at /dashboard/customer/bookings.",
    actions: [{ label: "My bookings", href: "/dashboard/customer/bookings" }],
    suggestedPrompts: [
      "Can I cancel my booking?",
      "When can I pay for a completed booking?",
      "How do I book a package?",
    ],
  },
  {
    id: "cancellation",
    priority: 2,
    patterns: [
      /\b(?:cancel|cancelling|canceling|cancellation|withdraw)\b/,
    ],
    answer:
      "You can cancel a booking request only while it is Pending, from /dashboard/customer/bookings. Once the manager accepts it (Confirmed) or it moves to Preparation, In Progress, or Completed, it cannot be cancelled in the app. Cancelled and Rejected bookings are final. Cancelling a Pending request does not issue a refund because payment is only eligible after a booking is Completed.",
    actions: [{ label: "My bookings", href: "/dashboard/customer/bookings" }],
    suggestedPrompts: [
      "What happens after I submit a booking request?",
      "When can I pay for a completed booking?",
      "How do I book a package?",
    ],
  },
  {
    id: "refund",
    priority: 3,
    patterns: [
      /\b(?:refund|refunds|refunded|refunding|money back|reimburse|reimbursement)\b/,
    ],
    answer:
      "The current CaterPro workflow does not support refunds. Payment is only eligible after a booking is Completed, so a Pending request cannot have a payment to refund, and cancelling or rejecting a request does not create an automatic refund. If you have a payment concern, please explain it through the contact page at /contact.",
    actions: [{ label: "Contact CaterPro", href: "/contact" }],
    suggestedPrompts: [
      "When can I pay for a completed booking?",
      "Can I cancel my booking?",
    ],
  },
  {
    id: "payment",
    priority: 4,
    patterns: [
      /\b(?:when|how|where|can i|am i able to|do i)\b.{0,35}\b(?:pay|payment|checkout)\b/,
      /\b(?:pay|payment|checkout)\b.{0,35}\b(?:eligible|eligibility|available|after|before|completed|online|gateway|method|methods|option|options|status|verified|verification|confirm|confirmed|success|successful|fail|failed|pending|advance|partial|installment|deposit|issue|problem|work|works)\b/,
      /\b(?:advance|partial|down|installment|deposit|negotiated)\s*payments?\b/,
      /\b(?:make|complete|initiate|start|retry)\s+(?:a\s+|the\s+|my\s+)?payment\b/,
      /\b(?:payment|paying)\s+(?:help|question|issue|problem|history)\b/,
      /\bpayment history\b/,
      /\bhelp\b.{0,20}\b(?:with\s+)?(?:payment|paying|checkout)\b/,
    ],
    answer:
      "Payment is available only after a booking is Completed. The payable amount is the full stored booking total (price per person × guest count, in BDT); partial, advance, negotiated, or free-form payments are not supported. Open the Completed booking at /dashboard/customer/bookings and use Pay Now in its Payment summary. Your booking becomes Paid only after the server verifies confirmation from the secure payment gateway (SSLCommerz); a browser redirect alone does not mark it Paid. Failed, cancelled, or expired checkouts leave the booking Unpaid so you can try again. Managers cannot mark a booking Paid manually.",
    actions: [
      { label: "My bookings", href: "/dashboard/customer/bookings" },
      { label: "Payment history", href: "/dashboard/customer/payments" },
    ],
    suggestedPrompts: [
      "What happens after I submit a booking request?",
      "Are refunds available?",
      "Can I pay in advance?",
    ],
  },
  {
    id: "reviews",
    priority: 5,
    patterns: [
      /\b(?:review|reviews|rating|ratings|testimonial|testimonials|feedback)\b/,
    ],
    answer:
      "Customers can submit one review for each Completed booking: a rating from 1 to 5 and a comment. Reviews with a rating of 4 or 5 may appear in the featured testimonials section on the home page. You can submit a review from the Completed booking’s page at /dashboard/customer/bookings.",
    actions: [{ label: "My bookings", href: "/dashboard/customer/bookings" }],
    suggestedPrompts: [
      "When can I pay for a completed booking?",
      "What packages do you have for a wedding?",
    ],
  },
  {
    id: "availability",
    priority: 6,
    patterns: [
      /\b(?:date|dates|day|weekend)\b.{0,25}\b(?:available|availability|open|free|blocked|booked)\b/,
      /\b(?:available|availability|free|open)\b.{0,25}\b(?:on|for)\b.{0,25}\b(?:date|day|weekend|tomorrow|today|tonight|next|this|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
      /\b(?:available|free|open)\b.{0,15}\b(?:today|tomorrow|tonight|this weekend|next (?:week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/,
      /\b(?:reserve|hold|block|check)\b.{0,20}\b(?:a |the |my )?(?:date|day|slot)\b/,
      /\b(?:date availability|availability system)\b/,
      /\b(?:available|availability|free|open)\b.{0,25}\b(?:on|for)\s+(?:a\s+|an\s+|my\s+|our\s+)?(?:\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2})\b/,
      /\b(?:available|availability)\b.{0,20}\b(?:for|on)\s+(?:a\s+|an\s+|my\s+|our\s+)?(?:wedding|birthday|event|party|corporate|function|reception|date)\b/,
      /\b(?:book|order|plan|reserve)\b.{0,20}\b(?:for|on)\s+(?:tomorrow|today|next\s+(?:week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this\s+weekend|a specific date|\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2})\b/,
    ],
    answer:
      "CaterPro does not currently check or reserve event-date availability. A Pending booking is a request for the manager to review, not a reservation, and submitting one does not block that date for others. The manager must explicitly accept the request (which changes it to Confirmed); please confirm event-date details through the booking process.",
    actions: [{ label: "Browse packages", href: "/packages" }],
    suggestedPrompts: [
      "How do I book a package?",
      "What happens after I submit a booking request?",
    ],
  },
  {
    id: "delivery",
    priority: 7,
    patterns: [
      /\b(?:deliver|delivery|deliveries|ship|shipping|logistics|transport|drop off|drop-off)\b/,
    ],
    answer:
      "CaterPro package records do not include delivery or logistics terms, and there is no delivery workflow in the platform. Please review the package details or ask through /contact before booking so the catering manager can confirm what is available for your event.",
    actions: [{ label: "Browse packages", href: "/packages" }],
    suggestedPrompts: [
      "What packages do you have for a wedding?",
      "How do I book a package?",
    ],
  },
  {
    id: "pricing",
    priority: 8,
    patterns: [
      /\bhow (?:are|is) (?:your |the |package )?(?:prices?|pricing|costs?) (?:calculated|set|determined)\b/,
      /\bhow (?:does|do) (?:pricing|package prices?) work\b/,
      /\b(?:what|which) currency\b|\bcurrency (?:is )?used\b|\bdo you (?:charge|accept) (?:bdt|taka|usd|dollars?)\b/,
      /\b(?:discounts?|promo(?:tion)?s?|coupons?|special offers?|deals?)\b/,
      /\b(?:tax|vat|service charge|extra charge)\b/,
      /\bhow much does (?:caterpro|catering|it) (?:charge|cost)\b/,
    ],
    answer:
      "Published packages show a fixed price per person in BDT. When you submit a booking request, the server calculates and stores the booking total as price per person × guest count from the package record; later package changes do not alter an existing booking’s stored snapshot or total. The current workflow does not define discounts, promo codes, or taxes/VAT, so I can’t confirm any such offer.",
    actions: [{ label: "Browse packages", href: "/packages" }],
    suggestedPrompts: [
      "What packages do you have for a wedding?",
      "How do I book a package?",
      "When can I pay for a completed booking?",
    ],
  },
  {
    id: "accounts",
    priority: 9,
    patterns: [
      /\b(?:create|make|open|register|sign up|signup)\b.{0,25}\b(?:account|profile)\b/,
      /\b(?:login|log in|sign in|signin|register|sign up|forgot password|reset password)\b/,
      /\b(?:update|edit|change)\s+(?:my\s+)?profile\b/,
      /\b(?:need|require)\b.{0,20}\baccount\b/,
      /\b(?:customer|manager|admin)\b.{0,20}\b(?:account|role|dashboard)\b/,
    ],
    answer:
      "Customers can create an account at /register and sign in at /login. The CaterPro Assistant is available to signed-in Customer accounts; Manager and Admin accounts use their own dashboards and cannot use this assistant. Customers can update profile details at /dashboard/customer/profile.",
    actions: [{ label: "My profile", href: "/dashboard/customer/profile" }],
    suggestedPrompts: [
      "How do I book a package?",
      "What packages do you have for a wedding?",
    ],
  },
  {
    id: "contact",
    priority: 10,
    patterns: [
      /\b(?:contact|support|customer service|human agent|talk to (?:a )?(?:human|person|manager|team)|email|phone number|call you|reach (?:you|the team)|helpline|whatsapp)\b/,
    ],
    answer:
      "For general help, use the contact form at /contact. If the site owner configured a public contact email, phone number, or address, those details are shown in the site footer. I can’t look up personal contact details or your booking records.",
    actions: [{ label: "Contact CaterPro", href: "/contact" }],
    suggestedPrompts: [
      "How do I book a package?",
      "When can I pay for a completed booking?",
    ],
  },
  {
    id: "notifications",
    priority: 11,
    patterns: [
      /\b(?:notification|notifications|notify|alerts?|bell|unread)\b/,
    ],
    answer:
      "CaterPro shows in-app notifications for booking decisions, event status updates, payment results, and package moderation updates. Customers can read them at /dashboard/customer/notifications.",
    actions: [
      { label: "Notifications", href: "/dashboard/customer/notifications" },
    ],
    suggestedPrompts: [
      "What happens after I submit a booking request?",
      "When can I pay for a completed booking?",
    ],
  },
  {
    id: "about",
    priority: 12,
    patterns: [
      /\bwhat (?:is|are) (?:caterpro|cater pro|this (?:platform|website|service|site))\b/,
      /\b(?:about|how does) caterpro\b/,
      /\bwho (?:runs|owns|built|made) caterpro\b/,
    ],
    answer:
      "CaterPro is a catering marketplace where customers browse published catering packages, submit booking requests to catering managers, follow event progress, and pay online after an event is Completed. Catering managers manage their own packages and bookings, while platform admins manage categories, user accounts, and oversight. I’m CaterPro’s assistant for package comparisons and CaterPro guidance.",
    actions: [{ label: "Browse packages", href: "/packages" }],
    suggestedPrompts: [
      "What packages do you have for a wedding?",
      "How do I book a package?",
    ],
  },
  {
    id: "privacy",
    priority: 14,
    patterns: [
      /\b(?:privacy|my data|personal data|what data (?:do|can|could) you (?:see|have|access)|do you store|gdpr)\b/,
    ],
    answer:
      "The assistant only receives your chat message, the short session context shown in the chat, and sanitized data from published package records. It cannot access your bookings, payments, profile, credentials, or other private records, and it cannot create or change any record.",
    actions: [],
    suggestedPrompts: [
      "What can you do?",
      "How do I book a package?",
    ],
  },
];

const GREETING_PATTERNS = [
  /^(?:hi+|hello+|hey+|yo|hiya|howdy|greetings)(?:\s+(?:there|again|caterpro|assistant|everyone|team))?[\s!,.]*$/i,
  /^(?:assalamu?\s*alaikum|salam(?:\s+alaikum)?|good\s+(?:morning|afternoon|evening))[\s!,.]*$/i,
  /^(?:hi+|hello+|hey+)[,\s]+(?:how are you|how're you|how is it going|how's it going)[\s?!.,]*$/i,
  /^(?:how are you|how's it going|how is it going|what's up|whats up)[\s?!.,]*$/i,
];

const THANKS_PATTERN =
  /^(?:thanks?(?:\s+(?:a\s+lot|so\s+much|again))?|thank\s+you(?:\s+(?:so\s+much|very\s+much))?|thx|cheers|great|awesome|perfect|nice|ok(?:ay)?|got it|that helps|very helpful)[\s!,.?]*$/i;

const CAPABILITIES_PATTERNS = [
  /^\s*help\s*[!?.]*$/i,
  /\b(?:what can you do|what do you do|how can you help|how do you help|what should i ask|what can i ask|who are you|what are you|your capabilities|what information can you (?:provide|give)|how does this (?:assistant|chat) work|what is this assistant)\b/i,
];

const ACTION_REQUEST_PATTERNS = [
  /^(?:please\s+)?(?:book|reserve|order|cancel|pay|refund|process|charge)\b.{0,60}\b(?:for me|on my behalf|now|my booking|my payment|the booking|the payment|it|this|that)\b/i,
  /\b(?:can|could|would|will)\s+you\s+(?:please\s+)?(?:book|reserve|order|cancel|pay|refund|process|charge)\b/i,
  /\bplease\s+(?:book|reserve|order|cancel|pay|refund|charge)\b/i,
  /^(?:please\s+)?(?:cancel|pay|refund|process|charge)\s+(?:a|an|the|my|it|this|that)\b/i,
  /^(?:please\s+)?(?:book|reserve|order)\s+(?:it|this|that|my booking|the booking|my payment|the payment)\b/i,
  /\b(?:i want|i need|i'd like)\s+you\s+to\s+(?:book|reserve|pay|cancel|refund|order)\b/i,
];

const CATERING_CONTEXT_PATTERN =
  /\b(?:cater(?:er|ers|ing)?|cuisine|buffet|menu|menus|meal|meals|dish|dishes|food|foods|appetizers?|starters?|main courses?|desserts?|beverages?|drinks?|snacks?|servings?|portions?|platters?|feasts?|banquets?|vegetarian|vegan|halal|gluten|dietary|birthday|wedding|reception|engagement|anniversary|corporate (?:event|lunch|dinner|party|gathering)|conference|events?|guests?|parties|party planning|menu planning|table setting)\b/i;

const PACKAGE_BROWSE_PATTERNS = [
  /\b(?:packages?|catalog(?:ue)?|offerings?|feasts?|banquets?)\b/,
  /\b(?:show|list|browse|display|see|view|what|which|any|do you have|tell me about)\b.{0,40}\b(?:menus?|menu items?|dishes?|foods?)\b/,
  /\b(?:need|want|looking for|would like)\s+(?:a\s+|an\s+|some\s+)?(?:packages?|catering|menus?|options?)\b/,
  /\btell me about\b/,
  /\bwhat do you (?:have|offer|serve)\b/,
  /\bwhat(?:'s| is) (?:in|on|included in|inside)\b/,
  /\bhow much (?:is|are|does|do)\b/,
  /\b(?:price|cost) of\b/,
  /\b(?:which|what) options\b/,
  /\bdo you (?:have|serve|offer)(?: any)?\b/,
];

function matchesAny(patterns, text) {
  return patterns.some((pattern) => pattern.test(text));
}

export function isGreetingOnly(message) {
  const text = String(message ?? "").trim();
  return text.length > 0 && matchesAny(GREETING_PATTERNS, text);
}

export function isThanksOnly(message) {
  const text = String(message ?? "").trim();
  return text.length > 0 && THANKS_PATTERN.test(text);
}

export function isCapabilitiesQuestion(message) {
  return CAPABILITIES_PATTERNS.some((pattern) =>
    pattern.test(String(message ?? "").trim()),
  );
}

export function isActionRequest(message) {
  const text = String(message ?? "").trim();
  return text.length > 0 && matchesAny(ACTION_REQUEST_PATTERNS, text);
}

export function isCateringRelated(lowerText) {
  return CATERING_CONTEXT_PATTERN.test(String(lowerText ?? ""));
}

export function isPackageBrowseQuestion(lowerText) {
  return matchesAny(PACKAGE_BROWSE_PATTERNS, String(lowerText ?? ""));
}

export function findPolicyTopics(message) {
  const text = String(message ?? "").toLowerCase();
  if (!text.trim()) return [];
  return POLICY_TOPICS.map((topic) => {
    const matchScore = topic.patterns.reduce(
      (count, pattern) => count + (pattern.test(text) ? 1 : 0),
      0,
    );
    return matchScore > 0 ? { ...topic, matchScore } : null;
  })
    .filter(Boolean)
    .sort(
      (left, right) =>
        right.matchScore - left.matchScore || left.priority - right.priority,
    );
}

function dedupeActions(actions) {
  const seen = new Set();
  const result = [];
  for (const action of actions) {
    if (!action?.href || !action?.label) continue;
    if (seen.has(action.href)) continue;
    seen.add(action.href);
    result.push({ label: action.label, href: action.href });
    if (result.length >= 4) break;
  }
  return result;
}

function dedupeStrings(values, limit) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    if (typeof value !== "string" || !value.trim()) continue;
    const trimmed = value.trim();
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= limit) break;
  }
  return result;
}

export function buildPolicyResponse(matchedTopics) {
  const selected = matchedTopics.slice(0, 2);
  const answers = selected.map((topic) => topic.answer).filter(Boolean);
  return {
    topics: selected.map((topic) => topic.id),
    answer: answers.join("\n\n"),
    actions: dedupeActions(
      selected
        .flatMap((topic) => topic.actions ?? [])
        .concat(DEFAULT_ACTIONS),
    ),
    suggestedPrompts: dedupeStrings(
      selected
        .flatMap((topic) => topic.suggestedPrompts ?? [])
        .concat(DEFAULT_SUGGESTED_PROMPTS),
      4,
    ),
  };
}
