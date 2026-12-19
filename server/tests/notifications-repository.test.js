import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ documents: [] }));

function sameId(left, right) {
  if (left instanceof ObjectId || right instanceof ObjectId) {
    return String(left) === String(right);
  }
  return left === right;
}

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "relatedResource.type") {
      return document.relatedResource?.type === expected;
    }
    return sameId(document[key], expected);
  });
}

const collection = {
  find(filter) {
    let results = state.documents.filter((document) =>
      matches(document, filter),
    );
    const cursor = {
      sort(spec) {
        const entries = Object.entries(spec);
        results = results.slice().sort((left, right) => {
          for (const [field, direction] of entries) {
            const leftValue = left[field];
            const rightValue = right[field];
            if (String(leftValue) === String(rightValue)) continue;
            const comparison =
              leftValue instanceof Date
                ? leftValue.getTime() - rightValue.getTime()
                : String(leftValue).localeCompare(String(rightValue));
            return direction < 0 ? -comparison : comparison;
          }
          return 0;
        });
        return cursor;
      },
      skip(count) {
        results = results.slice(count);
        return cursor;
      },
      limit(count) {
        results = results.slice(0, count);
        return cursor;
      },
      async toArray() {
        return results.slice();
      },
    };
    return cursor;
  },
  async countDocuments(filter) {
    return state.documents.filter((document) => matches(document, filter))
      .length;
  },
  async findOneAndUpdate(filter, update) {
    const document = state.documents.find((candidate) =>
      matches(candidate, filter),
    );
    if (!document) return null;
    Object.assign(document, update.$set);
    return { ...document };
  },
  async updateMany(filter, update) {
    let modifiedCount = 0;
    for (const document of state.documents) {
      if (!matches(document, filter)) continue;
      Object.assign(document, update.$set);
      modifiedCount += 1;
    }
    return { modifiedCount };
  },
  async findOneAndDelete(filter) {
    const index = state.documents.findIndex((candidate) =>
      matches(candidate, filter),
    );
    if (index === -1) return null;
    return state.documents.splice(index, 1)[0];
  },
};

vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));
vi.mock("../src/database/connection.js", () => ({
  getCollection: (name) => {
    if (name !== "notifications") {
      throw new Error(`Unexpected collection: ${name}`);
    }
    return collection;
  },
}));

const {
  countUnreadUserNotifications,
  deleteUserNotification,
  listUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} = await import(
  "../src/modules/notifications/notifications.repository.js"
);

const ids = {
  one: "66f000000000000000001001",
  two: "66f000000000000000001002",
  three: "66f000000000000000001003",
  four: "66f000000000000000001004",
  other: "66f000000000000000001005",
  booking: "66f000000000000000002001",
  payment: "66f000000000000000002002",
};

function seed(id, overrides = {}) {
  const createdAt =
    overrides.createdAt ??
    new Date(`2026-12-19T10:00:0${state.documents.length}.000Z`);
  state.documents.push({
    _id: new ObjectId(id),
    userId: "user-one",
    type: "BOOKING_ACCEPTED",
    title: "Booking accepted",
    message: "Your booking was accepted.",
    relatedResource: { type: "booking", id: new ObjectId(ids.booking) },
    dedupeKey: `event-${id}`,
    isRead: false,
    readAt: null,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  });
}

describe("notification repository", () => {
  beforeEach(() => {
    state.documents = [];
  });

  it("lists only the signed-in user's notifications with filters and unread meta", async () => {
    seed(ids.one, {
      title: "Newest",
      createdAt: new Date("2026-12-19T12:00:00.000Z"),
    });
    seed(ids.two, {
      title: "Middle",
      createdAt: new Date("2026-12-19T11:00:00.000Z"),
    });
    seed(ids.three, {
      title: "Oldest unread",
      createdAt: new Date("2026-12-19T10:00:00.000Z"),
    });
    seed(ids.four, {
      title: "Already read",
      isRead: true,
      readAt: new Date("2026-12-19T10:30:00.000Z"),
      type: "PAYMENT_RECEIVED",
      relatedResource: { type: "payment", id: new ObjectId(ids.payment) },
      createdAt: new Date("2026-12-19T13:00:00.000Z"),
    });
    seed(ids.other, {
      userId: "user-two",
      title: "Other user's notification",
    });

    const firstPage = await listUserNotifications("user-one", {
      page: 1,
      limit: 2,
      isRead: "false",
    });

    expect(firstPage.data.map((item) => item.title)).toEqual([
      "Newest",
      "Middle",
    ]);
    expect(firstPage.data[0]).toMatchObject({
      id: ids.one,
      type: "BOOKING_ACCEPTED",
      isRead: false,
      readAt: null,
      createdAt: "2026-12-19T12:00:00.000Z",
      relatedResource: { type: "booking", id: ids.booking },
    });
    expect(firstPage.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
      unreadCount: 3,
    });

    const secondPage = await listUserNotifications("user-one", {
      page: 2,
      limit: 2,
      isRead: "false",
    });
    expect(secondPage.data.map((item) => item.title)).toEqual([
      "Oldest unread",
    ]);
    expect(secondPage.meta).toMatchObject({
      hasNextPage: false,
      hasPreviousPage: true,
      unreadCount: 3,
    });

    const paymentOnly = await listUserNotifications("user-one", {
      page: 1,
      limit: 10,
      resourceType: "payment",
      type: "PAYMENT_RECEIVED",
    });
    expect(paymentOnly.data.map((item) => item.title)).toEqual([
      "Already read",
    ]);
    expect(paymentOnly.meta.total).toBe(1);
    expect(paymentOnly.meta.unreadCount).toBe(3);
  });

  it("counts only the signed-in user's unread notifications", async () => {
    seed(ids.one);
    seed(ids.two);
    seed(ids.three, { isRead: true, readAt: new Date() });
    seed(ids.other, { userId: "user-two" });

    await expect(countUnreadUserNotifications("user-one")).resolves.toEqual({
      unreadCount: 2,
    });
    await expect(countUnreadUserNotifications("user-two")).resolves.toEqual({
      unreadCount: 1,
    });
  });

  it("marks only owned notifications as read and read-all stays user scoped", async () => {
    seed(ids.one);
    seed(ids.two);
    seed(ids.other, { userId: "user-two" });

    await expect(
      markUserNotificationRead("user-one", ids.other),
    ).resolves.toBeNull();
    expect(state.documents.find((doc) => doc._id.equals(ids.other)).isRead).toBe(
      false,
    );

    const marked = await markUserNotificationRead("user-one", ids.one);
    expect(marked).toMatchObject({ id: ids.one, isRead: true });
    expect(marked.readAt).toEqual(expect.any(String));
    expect(state.documents.find((doc) => doc._id.equals(ids.one)).readAt).toBeInstanceOf(
      Date,
    );

    seed(ids.three);

    await expect(markAllUserNotificationsRead("user-one")).resolves.toEqual({
      modifiedCount: 2,
    });
    expect(
      state.documents
        .filter((doc) => doc.userId === "user-one")
        .every((doc) => doc.isRead === true),
    ).toBe(true);
    expect(state.documents.find((doc) => doc._id.equals(ids.other)).isRead).toBe(
      false,
    );
  });

  it("deletes only owned notifications", async () => {
    seed(ids.one, { title: "Owned" });
    seed(ids.other, { userId: "user-two", title: "Foreign" });

    await expect(
      deleteUserNotification("user-one", ids.other),
    ).resolves.toBeNull();
    expect(state.documents).toHaveLength(2);

    await expect(
      deleteUserNotification("user-one", ids.one),
    ).resolves.toMatchObject({ id: ids.one, title: "Owned" });
    expect(state.documents.map((doc) => doc._id.toString())).toEqual([
      ids.other,
    ]);

    await expect(
      deleteUserNotification("user-one", ids.one),
    ).resolves.toBeNull();
  });
});
