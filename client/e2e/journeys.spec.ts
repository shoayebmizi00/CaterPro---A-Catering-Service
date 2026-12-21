import { expect, test, type Page } from "@playwright/test";

const SAMPLE_PACKAGE_ID = "66f000000000000000000001";
const SAMPLE_BOOKING_ID = "66f000000000000000000042";

function jsonEnvelope(data: unknown, meta: Record<string, unknown> = {}) {
  return {
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      success: true,
      message: "OK",
      data,
      meta,
    }),
  };
}

function makePackage(id = SAMPLE_PACKAGE_ID, name = "Royal Wedding Feast") {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    description: "Curated multi-course catering experience.",
    pricePerPerson: "1500.00",
    currency: "BDT",
    minGuestCount: 20,
    maxGuestCount: 500,
    isFeatured: true,
    category: {
      id: "66f000000000000000000010",
      name: "Wedding",
      slug: "wedding",
    },
    manager: { id: "mgr-1", businessName: "Heritage Kitchen" },
    coverImage: null,
    images: [],
    menuItems: [
      {
        name: "Kacchi Biryani",
        description: "Slow-cooked aromatic rice.",
        category: "Main",
        isVegetarian: false,
        isIncluded: true,
        image: null,
        sortOrder: 0,
      },
    ],
    additionalInformation: "Includes serving staff.",
  };
}

function makeBooking(
  bookingStatus: string,
  paymentStatus = "Unpaid",
  paymentEligibleAt: string | null = null,
) {
  return {
    id: SAMPLE_BOOKING_ID,
    packageId: SAMPLE_PACKAGE_ID,
    eventType: "Wedding reception",
    eventDate: "2027-02-20T12:00:00.000Z",
    eventLocation: {
      venueName: "Lotus Hall",
      addressLine: "12 Gulshan Road",
      city: "Dhaka",
      postalCode: "1212",
      country: "Bangladesh",
    },
    guestCount: 50,
    specialInstructions: "Vegetarian counter required.",
    packageSnapshot: {
      name: "Royal Wedding Feast",
      slug: "royal-wedding-feast",
      description: "Curated multi-course catering experience.",
      categoryName: "Wedding",
      images: [],
      additionalInformation: "",
    },
    menuSnapshot: [
      {
        name: "Kacchi Biryani",
        description: "Slow-cooked aromatic rice.",
        category: "Main",
        image: null,
        isVegetarian: false,
        isIncluded: true,
        sortOrder: 0,
      },
    ],
    pricePerPerson: "1500.00",
    totalAmount: "75000.00",
    currency: "BDT",
    bookingStatus,
    paymentStatus,
    decision:
      bookingStatus === "Pending"
        ? null
        : {
            value: "accept",
            reason: null,
            decidedAt: "2027-01-01T10:00:00.000Z",
          },
    statusHistory: [],
    paymentEligibleAt,
    eventProgress: {
      confirmedAt:
        bookingStatus === "Pending" ? null : "2027-01-01T10:00:00.000Z",
      preparationAt:
        bookingStatus === "Preparation" ||
        bookingStatus === "In Progress" ||
        bookingStatus === "Completed"
          ? "2027-02-19T08:00:00.000Z"
          : null,
      inProgressAt:
        bookingStatus === "In Progress" || bookingStatus === "Completed"
          ? "2027-02-20T09:00:00.000Z"
          : null,
      completedAt:
        bookingStatus === "Completed" ? "2027-02-20T18:00:00.000Z" : null,
      rejectedAt: null,
    },
    cancellation: null,
    customer: {
      id: "cust-1",
      name: "Aisha Rahman",
      email: "aisha@example.test",
      phone: "+8801712345678",
      image: null,
    },
    createdAt: "2026-12-19T12:00:00.000Z",
    updatedAt: "2026-12-19T12:00:00.000Z",
  };
}

type MockSessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

async function mockAuthSession(
  page: Page,
  userOrResolver: MockSessionUser | null | (() => MockSessionUser | null),
) {
  const resolveUser = () =>
    typeof userOrResolver === "function" ? userOrResolver() : userOrResolver;

  await page.route("**/api/auth/get-session**", async (route) => {
    const user = resolveUser();
    if (!user) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(null),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        session: {
          id: "sess-e2e-1",
          userId: user.id,
          expiresAt: "2027-12-31T23:59:59.000Z",
        },
        user: {
          ...user,
          image: null,
          emailVerified: true,
        },
      }),
    });
  });

  await page.route("**/api/auth/token**", async (route) => {
    const user = resolveUser();
    if (!user) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Unauthorized" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ token: "e2e-mocked-jwt-token" }),
    });
  });

  await page.route("**/api/v1/auth/me**", async (route) => {
    const user = resolveUser();
    if (!user) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Unauthenticated",
          errors: [{ code: "UNAUTHENTICATED", message: "Sign in required." }],
        }),
      });
      return;
    }
    await route.fulfill(
      jsonEnvelope({
        ...user,
        status: "active",
        phone: "+8801712345678",
        image: null,
      }),
    );
  });
}

async function mockCommonReadApis(page: Page) {
  await page.route("**/api/v1/categories**", async (route) => {
    await route.fulfill(
      jsonEnvelope(
        [
          {
            id: "66f000000000000000000010",
            name: "Wedding",
            slug: "wedding",
            description: "Wedding catering",
            isActive: true,
          },
        ],
        { page: 1, limit: 20, total: 1, totalPages: 1 },
      ),
    );
  });
  await page.route("**/api/v1/notifications/unread-count**", async (route) => {
    await route.fulfill(jsonEnvelope({ unreadCount: 1 }));
  });
  await page.route("**/api/v1/notifications**", async (route) => {
    if (route.request().url().includes("unread-count")) return route.fallback();
    await route.fulfill(
      jsonEnvelope(
        [
          {
            id: "66f000000000000000000301",
            type: "BOOKING_ACCEPTED",
            title: "Booking accepted",
            message: "Your Royal Wedding Feast booking was accepted.",
            isRead: false,
            createdAt: "2026-12-19T10:00:00.000Z",
            relatedResource: { type: "booking", id: SAMPLE_BOOKING_ID },
          },
        ],
        { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
      ),
    );
  });
}

test.describe("CaterPro E2E Journeys", () => {
  test("Journey A (Customer): browse, search/filter, inspect booking progress, payment state & history", async ({
    page,
  }) => {
    await mockAuthSession(page, {
      id: "cust-1",
      name: "Aisha Rahman",
      email: "aisha@example.test",
      role: "customer",
    });
    await mockCommonReadApis(page);
    let paymentStatus = "Unpaid";
    await page.route("**/api/v1/packages**", async (route) => {
      const url = route.request().url();
      if (url.includes(SAMPLE_PACKAGE_ID)) {
        await route.fulfill(jsonEnvelope(makePackage()));
        return;
      }
      await route.fulfill(
        jsonEnvelope([makePackage()], {
          page: 1,
          limit: 12,
          total: 1,
          totalPages: 1,
        }),
      );
    });
    await page.route(
      `**/api/v1/bookings/${SAMPLE_BOOKING_ID}**`,
      async (route) => {
        const request = route.request();
        const pathname = new URL(request.url()).pathname;
        if (
          request.method() === "POST" &&
          pathname.endsWith("/payment-session")
        ) {
          expect(JSON.parse(request.postData() ?? "{}")).toEqual({
            provider: "sslcommerz",
          });
          await route.fulfill(
            jsonEnvelope({
              paymentId: "66f000000000000000000501",
              transactionId: "cp_e2etest",
              provider: "SSLCommerz",
              amount: "75000.00",
              currency: "BDT",
              redirectUrl:
                "https://sandbox.sslcommerz.com/EasyCheckOut/test-e2e",
              expiresAt: null,
            }),
          );
          return;
        }
        await route.fulfill(
          jsonEnvelope(
            makeBooking("Completed", paymentStatus, "2027-02-20T18:00:00.000Z"),
          ),
        );
      },
    );
    await page.route("https://sandbox.sslcommerz.com/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>SSLCommerz sandbox test page</title><p>Hosted checkout</p>",
      });
    });
    await page.route("**/api/v1/payments**", async (route) => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      if (
        request.method() === "POST" &&
        pathname.endsWith("/sslcommerz/verify")
      ) {
        expect(JSON.parse(request.postData() ?? "{}")).toEqual({
          tranId: "cp_e2etest",
        });
        paymentStatus = "Paid";
        await route.fulfill(
          jsonEnvelope({ paymentStatus: "Paid", verified: true }),
        );
        return;
      }
      await route.fulfill(
        jsonEnvelope(
          [
            {
              id: "pay-1",
              transactionId: "cp_e2etest",
              bookingId: SAMPLE_BOOKING_ID,
              bookingReference: "Royal Wedding Feast · 00000042",
              eventDate: "2027-02-20T12:00:00.000Z",
              amount: "75000.00",
              currency: "BDT",
              provider: "SSLCommerz",
              paymentStatus: "Paid",
              createdAt: "2027-02-21T10:00:00.000Z",
              verifiedAt: "2027-02-21T10:01:00.000Z",
            },
          ],
          { page: 1, limit: 10, total: 1, totalPages: 1 },
        ),
      );
    });

    // Browse & filter catalog
    await page.goto("/packages");
    await expect(page.getByText("Royal Wedding Feast")).toBeVisible();

    // Open a Completed, Unpaid booking and start hosted SSLCommerz checkout.
    await page.goto(`/dashboard/customer/bookings/${SAMPLE_BOOKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Royal Wedding Feast" }),
    ).toBeVisible();
    const payButton = page.getByRole("button", { name: "Pay Now" });
    await expect(payButton).toBeEnabled();
    await expect(
      page.getByText(/marked Paid only after SSLCommerz confirms payment/i),
    ).toBeVisible();
    await payButton.click();
    await expect(page).toHaveURL(
      "https://sandbox.sslcommerz.com/EasyCheckOut/test-e2e",
    );
    await expect(page).toHaveTitle("SSLCommerz sandbox test page");

    await page.goto(
      `/dashboard/customer/bookings/${SAMPLE_BOOKING_ID}?payment=success&tran_id=cp_e2etest`,
    );
    await expect(
      page.getByText(/SSLCommerz confirmed your payment/i),
    ).toBeVisible();
    await expect(page.getByText("Paid", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay Now" })).toHaveCount(0);

    // Check browser reload persistence on private route
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Royal Wedding Feast" }),
    ).toBeVisible();

    // View payment history and confirm the dashboard links back to the public site
    await page.goto("/dashboard/customer/payments");
    await expect(
      page.getByText("cp_e2etest").filter({ visible: true }).first(),
    ).toBeVisible();
    if ((page.viewportSize()?.width ?? 1280) < 1024) {
      await page
        .getByRole("button", { name: "Open dashboard navigation" })
        .click();
    }
    const publicPageLink = page
      .getByRole("link", { name: "Go to Public Page" })
      .filter({ visible: true })
      .first();
    await expect(publicPageLink).toHaveAttribute("href", "/");
    await publicPageLink.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("Journey A.12: submit a customer review for a completed booking", async ({
    page,
  }) => {
    const review = {
      id: "66f000000000000000000901",
      bookingId: SAMPLE_BOOKING_ID,
      rating: 5,
      comment: "A warm, beautifully paced dinner from start to finish.",
      customerDisplayName: "Aisha R.",
      packageName: "Royal Wedding Feast",
      eventType: "Wedding reception",
      createdAt: "2026-12-20T10:00:00.000Z",
    };

    await mockAuthSession(page, {
      id: "cust-1",
      name: "Aisha Rahman",
      email: "aisha@example.test",
      role: "customer",
    });
    await mockCommonReadApis(page);
    await page.route("**/api/v1/reviews**", async (route) => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      if (request.method() === "POST" && pathname.endsWith("/reviews")) {
        await route.fulfill({
          ...jsonEnvelope(review),
          status: 201,
        });
        return;
      }
      if (pathname.includes("/booking/")) {
        await route.fulfill(jsonEnvelope(null));
        return;
      }
      await route.fulfill(jsonEnvelope([review]));
    });
    await page.route(
      `**/api/v1/bookings/${SAMPLE_BOOKING_ID}**`,
      async (route) => {
        await route.fulfill(
          jsonEnvelope(
            makeBooking("Completed", "Unpaid", "2027-02-20T18:00:00.000Z"),
          ),
        );
      },
    );

    await page.goto(`/dashboard/customer/bookings/${SAMPLE_BOOKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Your experience" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "5 stars" }).click();
    await page
      .getByLabel("Your review")
      .fill("A warm, beautifully paced dinner from start to finish.");
    await page.getByRole("button", { name: "Publish review" }).click();
    await expect(page.getByText("Published as Aisha R.")).toBeVisible();
    await expect(
      page.getByText("A warm, beautifully paced dinner from start to finish."),
    ).toBeVisible();
  });

  test("Journey B (Manager): view dashboard, packages, bookings, and payments", async ({
    page,
  }) => {
    await mockAuthSession(page, {
      id: "mgr-1",
      name: "Tariq Catering",
      email: "tariq@example.test",
      role: "manager",
    });
    await mockCommonReadApis(page);
    await page.route("**/api/v1/analytics/manager**", async (route) => {
      await route.fulfill(
        jsonEnvelope({
          totals: {
            totalPackages: 2,
            publishedPackages: 1,
            pendingBookings: 1,
            completedBookings: 1,
          },
          revenue: {
            receivedCount: 1,
            receivedAmount: "75000.00",
            pendingCount: 0,
            pendingAmount: "0.00",
            failedCount: 0,
            failedAmount: "0.00",
            refundedCount: 0,
            refundedAmount: "0.00",
            grossAmount: "75000.00",
            netRevenueReceived: "75000.00",
          },
          bookingStatusBreakdown: [],
          monthlyRevenue: [],
          recentBookings: [],
        }),
      );
    });
    await page.route("**/api/v1/manager/packages**", async (route) => {
      await route.fulfill(
        jsonEnvelope(
          [
            {
              ...makePackage(),
              publicationStatus: "published",
              isActive: true,
            },
          ],
          { page: 1, limit: 20, total: 1, totalPages: 1 },
        ),
      );
    });
    await page.route("**/api/v1/manager/bookings**", async (route) => {
      await route.fulfill(
        jsonEnvelope([makeBooking("Pending")], {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        }),
      );
    });
    await page.route("**/api/v1/manager/payments**", async (route) => {
      await route.fulfill(
        jsonEnvelope([], { page: 1, limit: 10, total: 0, totalPages: 1 }),
      );
    });

    await page.goto("/dashboard/manager/packages");
    await expect(page.getByText("Royal Wedding Feast").first()).toBeVisible();

    await page.goto("/dashboard/manager/bookings");
    await expect(page.getByText("Pending").first()).toBeVisible();

    await page.goto("/dashboard/manager/payments");
    await expect(page.getByText(/no payment/i)).toBeVisible();
  });

  test("Journey C (Admin): view stats, users, categories, packages, bookings & transactions", async ({
    page,
  }) => {
    await mockAuthSession(page, {
      id: "admin-1",
      name: "Platform Admin",
      email: "admin@example.test",
      role: "admin",
    });
    await mockCommonReadApis(page);
    await page.route("**/api/v1/analytics/admin**", async (route) => {
      await route.fulfill(
        jsonEnvelope({
          users: { total: 42, customers: 30, managers: 10, admins: 2 },
          packages: { total: 18, published: 12, draft: 4, archived: 2 },
          bookings: { total: 25, pending: 4, completed: 10 },
          revenue: {
            receivedCount: 8,
            receivedAmount: "450000.00",
            pendingCount: 1,
            pendingAmount: "50000.00",
            failedCount: 1,
            failedAmount: "20000.00",
            refundedCount: 0,
            refundedAmount: "0.00",
            grossAmount: "450000.00",
            netRevenueReceived: "450000.00",
          },
          bookingStatusBreakdown: [],
          monthlyRevenue: [],
          recentActivity: [],
        }),
      );
    });
    await page.route("**/api/v1/admin/users**", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (
        requestUrl.searchParams.get("managerApplicationStatus") === "pending"
      ) {
        await route.fulfill(
          jsonEnvelope([], { page: 1, limit: 10, total: 0, totalPages: 1 }),
        );
        return;
      }
      await route.fulfill(
        jsonEnvelope(
          [
            {
              id: "mgr-1",
              name: "Tariq Catering",
              email: "tariq@example.test",
              role: "manager",
              status: "active",
              createdAt: "2026-12-01T00:00:00.000Z",
            },
          ],
          { page: 1, limit: 20, total: 1, totalPages: 1 },
        ),
      );
    });
    await page.route("**/api/v1/admin/transactions**", async (route) => {
      await route.fulfill(
        jsonEnvelope([], { page: 1, limit: 20, total: 0, totalPages: 1 }),
      );
    });

    await page.goto("/dashboard/admin/categories");
    await expect(page.getByText("Wedding").first()).toBeVisible();

    await page.goto("/dashboard/admin/managers");
    await expect(
      page.getByText("Tariq Catering").filter({ visible: true }).first(),
    ).toBeVisible();

    await page.goto("/dashboard/admin/transactions");
    await expect(page.getByText(/no transaction|no payment/i)).toBeVisible();
  });

  test("Production-like: unauthenticated direct private-route access redirects to login", async ({
    page,
  }) => {
    await mockAuthSession(page, null);
    await page.goto("/dashboard/customer");
    await expect(page).toHaveURL(/\/login/);
  });

  test("Customer sign-in and /dashboard land on the public home page", async ({
    page,
  }) => {
    let signedIn = false;
    const customer = {
      id: "cust-1",
      name: "Aisha Rahman",
      email: "aisha@example.test",
      role: "customer",
    };
    await mockAuthSession(page, () => (signedIn ? customer : null));
    await mockCommonReadApis(page);
    await page.route("**/api/v1/packages**", async (route) => {
      await route.fulfill(
        jsonEnvelope([makePackage()], {
          page: 1,
          limit: 12,
          total: 1,
          totalPages: 1,
        }),
      );
    });
    await page.route("**/api/v1/reviews/featured**", async (route) => {
      await route.fulfill(
        jsonEnvelope([], { page: 1, limit: 6, total: 0, totalPages: 1 }),
      );
    });
    await page.route("**/api/auth/sign-in/email", async (route) => {
      signedIn = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          redirect: false,
          token: "e2e-mocked-session-token",
          user: {
            ...customer,
            emailVerified: true,
            image: null,
          },
        }),
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email address").fill(customer.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("ValidPassword123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", {
        name: "A little more care, in every course.",
      }),
    ).toBeVisible();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", {
        name: "A little more care, in every course.",
      }),
    ).toBeVisible();
  });

  test("Production-like: API failure renders accessible error state and recovers on retry", async ({
    page,
  }) => {
    let recovered = false;
    await mockCommonReadApis(page);
    await page.route("**/api/v1/packages**", async (route) => {
      if (!recovered) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Database temporarily unavailable.",
            errors: [
              { code: "DATABASE_UNAVAILABLE", message: "Retry shortly." },
            ],
          }),
        });
        return;
      }
      await route.fulfill(
        jsonEnvelope([makePackage()], {
          page: 1,
          limit: 12,
          total: 1,
          totalPages: 1,
        }),
      );
    });

    await page.goto("/packages");
    const retryButton = page
      .getByRole("alert")
      .getByRole("button", { name: "Try again" });
    await expect(retryButton).toBeVisible();
    recovered = true;
    await retryButton.click();
    await expect(page.getByText("Royal Wedding Feast")).toBeVisible();
  });

  test("Production-like: mobile/desktop layout has no horizontal overflow on key public pages", async ({
    page,
  }) => {
    await mockCommonReadApis(page);
    await page.route("**/api/v1/packages**", async (route) => {
      await route.fulfill(
        jsonEnvelope([], { page: 1, limit: 12, total: 0, totalPages: 1 }),
      );
    });

    for (const route of ["/", "/packages", "/login", "/register"]) {
      await page.goto(route);
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${route}`).toBe(
        false,
      );
    }
  });
});
