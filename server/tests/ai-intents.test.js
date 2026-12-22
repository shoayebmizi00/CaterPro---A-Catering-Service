import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  callGemini: vi.fn(),
  retrieveGroundedPackages: vi.fn(),
}));

vi.mock("../src/modules/ai/gemini.provider.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, callGemini: mocks.callGemini };
});
vi.mock("../src/modules/ai/package-retrieval.service.js", () => ({
  retrieveGroundedPackages: mocks.retrieveGroundedPackages,
}));

const { parseTextRequirements, recommendPackages } = await import(
  "../src/modules/ai/ai.service.js"
);
const { GENERAL_CATERING_SYSTEM_INSTRUCTION } = await import(
  "../src/modules/ai/gemini.provider.js"
);
const { findPolicyTopics } = await import(
  "../src/modules/ai/caterpro-knowledge.js"
);

const PACKAGE_ID = "66f000000000000000000001";
const SECOND_PACKAGE_ID = "66f000000000000000000002";

const groundedPackage = {
  id: PACKAGE_ID,
  name: "Garden Feast",
  description: "A seasonal party menu.",
  categoryName: "Wedding",
  currency: "BDT",
  pricePerPerson: "450.00",
  minimumGuestCount: 30,
  maxGuestCount: 120,
  estimatedTotal: "36000.00",
  fitsGuestMinimum: true,
  fitsGuestMaximum: true,
  fitsBudget: true,
  menuItems: [
    {
      name: "Chicken Roast",
      description: "Served with rice.",
      category: "Main Course",
      isVegetarian: false,
      isIncluded: true,
    },
    {
      name: "Firni",
      description: "Sweet dessert.",
      category: "Dessert",
      isVegetarian: true,
      isIncluded: true,
    },
  ],
  images: ["https://res.cloudinary.com/demo/image/upload/example.jpg"],
};

const secondGroundedPackage = {
  ...groundedPackage,
  id: SECOND_PACKAGE_ID,
  name: "Royal Feast",
  categoryName: "Birthday",
  pricePerPerson: "700.00",
  estimatedTotal: "56000.00",
  fitsBudget: false,
  menuItems: [
    {
      name: "Roast Chicken",
      description: "Main course.",
      category: "Main Course",
      isVegetarian: false,
      isIncluded: true,
    },
  ],
};

function packageReply(overrides = {}) {
  return JSON.stringify({
    answer: "Garden Feast fits the event and budget.",
    recommendations: [
      {
        packageId: PACKAGE_ID,
        reason: "Fits the wedding guest count and 40,000 BDT budget.",
        suggestedMenuItems: ["Chicken Roast"],
      },
    ],
    ...overrides,
  });
}

function browseReply(overrides = {}) {
  return JSON.stringify({
    answer: "Garden Feast is a published wedding package.",
    recommendations: [
      {
        packageId: PACKAGE_ID,
        reason: "Published package matching the question.",
        suggestedMenuItems: ["Chicken Roast", "Invented Lobster"],
      },
    ],
    ...overrides,
  });
}

describe("AI assistant general CaterPro intents", () => {
  beforeEach(() => {
    mocks.callGemini.mockReset();
    mocks.retrieveGroundedPackages.mockReset();
    mocks.retrieveGroundedPackages.mockResolvedValue([groundedPackage]);
    mocks.callGemini.mockResolvedValue(packageReply());
  });

  describe("greetings, capabilities, and scope", () => {
    it.each([
      ["Hi there!", "greeting", /CaterPro Assistant/i],
      ["Thanks!", "thanks", /welcome/i],
      ["What can you do?", "capabilities", /I can:/i],
      ["What is the weather in Dhaka?", "out_of_scope", /focused on CaterPro/i],
      ["Tell me a joke", "out_of_scope", /can’t help with unrelated topics/i],
    ])(
      "answers %s deterministically without retrieval or Gemini",
      async (message, intent, answerPattern) => {
        const result = await recommendPackages({ message, history: [] });

        expect(result.intent).toBe(intent);
        expect(result.answer).toMatch(answerPattern);
        expect(result.recommendations).toEqual([]);
        expect(result.excludedPackages).toEqual([]);
        expect(result.requirements).toEqual(
          expect.objectContaining({
            eventType: null,
            guestCount: null,
            budget: null,
            preferences: [],
            menuPreferences: [],
          }),
        );
        expect(Array.isArray(result.suggestedPrompts)).toBe(true);
        expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();
        expect(mocks.callGemini).not.toHaveBeenCalled();
      },
    );

    it("explains it cannot perform booking or payment actions", async () => {
      const result = await recommendPackages({
        message: "Book it now",
        history: [],
      });

      expect(result.intent).toBe("action_request");
      expect(result.answer).toMatch(/can’t create, cancel, or pay for bookings/i);
      expect(result.actions).toEqual(
        expect.arrayContaining([
          { label: "Browse packages", href: "/packages" },
          { label: "My bookings", href: "/dashboard/customer/bookings" },
        ]),
      );
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });
  });

  describe("CaterPro policy questions", () => {
    it.each([
      [
        "How do I book a package?",
        "booking_how",
        [
          /Pending and Unpaid/,
          /must accept it before it becomes Confirmed/,
          /not a confirmed reservation/,
          /does not check event-date availability/,
        ],
      ],
      [
        "What happens next after I submit a booking request?",
        "booking_status",
        [/Pending/, /Preparation/, /In Progress/, /Completed/, /\/dashboard\/customer\/bookings/],
      ],
      [
        "Can I cancel my booking?",
        "cancellation",
        [/only while it is Pending/, /cannot be cancelled in the app/],
      ],
      [
        "Can I cancel after the manager accepts?",
        "cancellation",
        [/only while it is Pending/, /Confirmed/],
      ],
      [
        "Are refunds available?",
        "refund",
        [/does not support refunds/, /\/contact/],
      ],
      [
        "When can I pay for a completed booking?",
        "payment",
        [
          /only after a booking is Completed/,
          /full stored booking total/,
          /partial, advance, negotiated, or free-form payments are not supported/,
          /SSLCommerz/,
          /browser redirect alone does not mark it Paid/,
          /leave the booking Unpaid/,
          /Managers cannot mark a booking Paid manually/,
        ],
      ],
      [
        "Can I pay in advance?",
        "payment",
        [/only after a booking is Completed/, /advance/],
      ],
      [
        "How do reviews work?",
        "reviews",
        [/one review for each Completed booking/, /rating from 1 to 5/, /4 or 5/],
      ],
      [
        "Are you available tomorrow?",
        "availability",
        [/does not currently check or reserve event-date availability/, /not a reservation/],
      ],
      [
        "Do you deliver?",
        "delivery",
        [/do not include delivery or logistics terms/],
      ],
      [
        "How are package prices calculated?",
        "pricing",
        [/fixed price per person in BDT/, /does not define discounts/],
      ],
      [
        "How do I contact support?",
        "contact",
        [/\/contact/, /site footer/],
      ],
      [
        "What notifications will I receive?",
        "notifications",
        [/booking decisions/, /payment results/, /\/dashboard\/customer\/notifications/],
      ],
      [
        "What is CaterPro?",
        "about",
        [/catering marketplace/, /published catering packages/],
      ],
      [
        "What data can you see?",
        "privacy",
        [/sanitized data from published package records/, /cannot access your bookings, payments, profile, credentials/],
      ],
    ])(
      "answers %s accurately from the server-side CaterPro rules",
      async (message, expectedTopic, answerPatterns) => {
        expect(findPolicyTopics(message.toLowerCase())[0]?.id).toBe(expectedTopic);

        const result = await recommendPackages({ message, history: [] });

        expect(result.intent).toBe("policy");
        expect(result.recommendations).toEqual([]);
        for (const pattern of answerPatterns) {
          expect(result.answer).toMatch(pattern);
        }
        expect(Array.isArray(result.actions)).toBe(true);
        expect(Array.isArray(result.suggestedPrompts)).toBe(true);
        expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();
        expect(mocks.callGemini).not.toHaveBeenCalled();
      },
    );

    it("combines two matching policy topics without duplicating actions", async () => {
      const result = await recommendPackages({
        message: "Can I cancel my booking and get a refund?",
        history: [],
      });

      expect(result.intent).toBe("policy");
      expect(result.answer).toMatch(/only while it is Pending/);
      expect(result.answer).toMatch(/does not support refunds/);
      const hrefs = result.actions.map((action) => action.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });

    it("keeps procedural booking questions on the policy path even with guest numbers", async () => {
      const result = await recommendPackages({
        message: "How do I book a package for 80 guests?",
        history: [],
      });

      expect(result.intent).toBe("policy");
      expect(result.answer).toMatch(/To book, browse the published packages/);
      expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });

    it("treats a booking request with event details as a recommendation request", async () => {
      const result = await recommendPackages({
        message:
          "Book a package for a wedding with 80 guests and 40000 budget",
        history: [],
      });

      expect(result.intent).toBe("recommendation");
      expect(result.requirements).toMatchObject({
        eventType: "wedding",
        guestCount: 80,
        budget: "40000",
      });
      expect(result.recommendations).toHaveLength(1);
      expect(mocks.retrieveGroundedPackages).toHaveBeenCalledWith({
        guestCount: 80,
        budget: "40000",
      });
      expect(mocks.callGemini).toHaveBeenCalledTimes(1);
    });

    it("asks for missing event type instead of returning a generic policy answer", async () => {
      const result = await recommendPackages({
        message:
          "I want to book a package for 80 guests and 40000 BDT budget",
        history: [],
      });

      expect(result.intent).toBe("recommendation");
      expect(result.missingRequirements).toEqual(["eventType"]);
      expect(result.answer).toMatch(/still need the event type/);
      expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });
  });

  describe("grounded package browsing", () => {
    it("lists published packages and validates returned IDs and menu names", async () => {
      mocks.callGemini.mockResolvedValue(browseReply());

      const result = await recommendPackages({
        message: "What packages do you have?",
        history: [],
      });

      expect(result.intent).toBe("package_browse");
      expect(mocks.retrieveGroundedPackages).toHaveBeenCalledWith({
        guestCount: null,
        budget: null,
      });
      expect(mocks.callGemini).toHaveBeenCalledTimes(1);

      expect(result.recommendations).toHaveLength(1);
      expect(result.recommendations[0]).toMatchObject({
        packageId: PACKAGE_ID,
        name: "Garden Feast",
        pricePerPerson: "450.00",
        categoryName: "Wedding",
        currency: "BDT",
        suggestedMenuItems: ["Chicken Roast"],
      });
      expect(result.recommendations[0].menuItems.map((item) => item.name)).toEqual([
        "Chicken Roast",
        "Firni",
      ]);
      expect(result.actions).toEqual(
        expect.arrayContaining([
          { label: "Browse all packages", href: "/packages" },
        ]),
      );

      const { prompt } = mocks.callGemini.mock.calls[0][0];
      const payload = JSON.parse(prompt);
      expect(payload.customerRequest.message).toBe("What packages do you have?");
      expect(payload.verifiedPackages[0]).toMatchObject({
        packageId: PACKAGE_ID,
        name: "Garden Feast",
        pricePerPerson: "450.00",
        menuItems: expect.arrayContaining([
          expect.objectContaining({ name: "Chicken Roast" }),
        ]),
      });
      expect(prompt).not.toMatch(/userId|email|password/);
    });

    it("ranks a named package first in the verified prompt", async () => {
      mocks.retrieveGroundedPackages.mockResolvedValue([
        secondGroundedPackage,
        groundedPackage,
      ]);
      mocks.callGemini.mockResolvedValue(browseReply());

      const result = await recommendPackages({
        message: "Tell me about Garden Feast",
        history: [],
      });

      expect(result.intent).toBe("package_browse");
      const payload = JSON.parse(mocks.callGemini.mock.calls[0][0].prompt);
      expect(payload.verifiedPackages[0].name).toBe("Garden Feast");
      expect(payload.verifiedPackages.map((pkg) => pkg.name)).toContain(
        "Royal Feast",
      );
    });

    it("filters out packages without a vegetarian menu item instead of calling Gemini", async () => {
      mocks.retrieveGroundedPackages.mockResolvedValue([
        {
          ...groundedPackage,
          menuItems: groundedPackage.menuItems.map((item) => ({
            ...item,
            isVegetarian: false,
          })),
        },
      ]);

      const result = await recommendPackages({
        message: "Do you have vegetarian options?",
        history: [],
      });

      expect(result.intent).toBe("package_browse");
      expect(result.recommendations).toEqual([]);
      expect(result.answer).toMatch(
        /No currently published CaterPro package lists a vegetarian menu item/,
      );
      expect(result.excludedPackages).toHaveLength(1);
      expect(result.excludedPackages[0].reason).toMatch(
        /does not list a vegetarian menu item/,
      );
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });

    it("reports no matching published category instead of inventing packages", async () => {
      const result = await recommendPackages({
        message: "Do you have birthday packages?",
        history: [],
      });

      expect(result.intent).toBe("package_browse");
      expect(result.recommendations).toEqual([]);
      expect(result.answer).toMatch(
        /No currently published CaterPro package is listed for “birthday”/,
      );
      expect(result.answer).toMatch(/Wedding/);
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });

    it("reports an empty published catalog without calling Gemini", async () => {
      mocks.retrieveGroundedPackages.mockResolvedValue([]);

      const result = await recommendPackages({
        message: "Show me all published packages",
        history: [],
      });

      expect(result.intent).toBe("package_browse");
      expect(result.recommendations).toEqual([]);
      expect(result.answer).toMatch(/no published CaterPro packages available/i);
      expect(mocks.callGemini).not.toHaveBeenCalled();
    });

    it("rejects fabricated package IDs in browse answers", async () => {
      mocks.callGemini.mockResolvedValue(
        JSON.stringify({
          answer: "Try this package.",
          recommendations: [
            {
              packageId: "66f000000000000000000999",
              reason: "Fabricated",
              suggestedMenuItems: [],
            },
          ],
        }),
      );

      await expect(
        recommendPackages({
          message: "What packages do you have?",
          history: [],
        }),
      ).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_RESPONSE_REJECTED",
      });
    });

    it("rejects a browse response that mixes a verified and fabricated ID", async () => {
      mocks.callGemini.mockResolvedValue(
        JSON.stringify({
          answer: "Two packages.",
          recommendations: [
            {
              packageId: PACKAGE_ID,
              reason: "Verified",
              suggestedMenuItems: [],
            },
            {
              packageId: SECOND_PACKAGE_ID,
              reason: "Not retrieved for this question",
              suggestedMenuItems: [],
            },
          ],
        }),
      );

      await expect(
        recommendPackages({
          message: "What packages do you have?",
          history: [],
        }),
      ).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_RESPONSE_REJECTED",
      });
    });
  });

  describe("general catering guidance", () => {
    it("uses Gemini with the general-catering system instruction and strict schema", async () => {
      mocks.callGemini.mockResolvedValue(
        JSON.stringify({
          answer:
            "As a general guideline, plan about three to four appetizer pieces per guest.",
        }),
      );

      const result = await recommendPackages({
        message: "How many appetizers should I plan per guest?",
        history: [],
      });

      expect(result.intent).toBe("general_catering");
      expect(result.answer).toMatch(/general guideline/);
      expect(result.recommendations).toEqual([]);
      expect(result.actions).toEqual(
        expect.arrayContaining([
          { label: "Browse packages", href: "/packages" },
        ]),
      );
      expect(result.suggestedPrompts).toHaveLength(3);
      expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();

      expect(mocks.callGemini).toHaveBeenCalledTimes(1);
      const call = mocks.callGemini.mock.calls[0][0];
      expect(call.systemInstruction).toBe(GENERAL_CATERING_SYSTEM_INSTRUCTION);
      const payload = JSON.parse(call.prompt);
      expect(payload.question).toBe(
        "How many appetizers should I plan per guest?",
      );
      expect(payload.responseSchema.answer).toMatch(/general catering/i);
      expect(payload.constraints.join(" ")).toMatch(
        /Never invent or claim CaterPro packages, prices, menus, policies, discounts, dates, or availability/,
      );
    });

    it("rejects extra fields or malformed general answers", async () => {
      mocks.callGemini.mockResolvedValue(
        JSON.stringify({ answer: "General tip.", recommendations: [] }),
      );
      await expect(
        recommendPackages({
          message: "How many appetizers should I plan per guest?",
          history: [],
        }),
      ).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_RESPONSE_REJECTED",
      });

      mocks.callGemini.mockResolvedValue("not json");
      await expect(
        recommendPackages({
          message: "How many dishes per person for a buffet?",
          history: [],
        }),
      ).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_RESPONSE_REJECTED",
      });
    });

    it("maps general Gemini failures to a safe 502 error", async () => {
      mocks.callGemini.mockRejectedValue(
        Object.assign(new Error("Gemini unavailable"), {
          code: "AI_PROVIDER_UNAVAILABLE",
        }),
      );

      await expect(
        recommendPackages({
          message: "How many dishes per person for a buffet?",
          history: [],
        }),
      ).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_PROVIDER_UNAVAILABLE",
      });
    });

    it("does not call Gemini for unrelated out-of-scope questions", async () => {
      const result = await recommendPackages({
        message: "What is the capital of France?",
        history: [],
      });

      expect(result.intent).toBe("out_of_scope");
      expect(mocks.callGemini).not.toHaveBeenCalled();
      expect(mocks.retrieveGroundedPackages).not.toHaveBeenCalled();
    });
  });

  describe("additional deterministic parsing", () => {
    it("parses a budget written after the amount", () => {
      expect(
        parseTextRequirements(
          "A wedding with 80 guests and 40000 budget",
        ),
      ).toMatchObject({
        eventType: "wedding",
        guestCount: 80,
        budget: "40000",
      });
    });

    it("does not misread guest counts as an event date in availability patterns", () => {
      expect(
        findPolicyTopics("how do i book a package for 80 guests?").map(
          (topic) => topic.id,
        ),
      ).toEqual(["booking_how"]);
    });
  });
});
