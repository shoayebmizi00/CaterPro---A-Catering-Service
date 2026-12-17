import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const { getCollection } = vi.hoisted(() => ({
  getCollection: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({ getCollection }));

const {
  insertContactMessage,
  upsertNewsletterSubscription,
} = await import("../src/modules/contact/contact.repository.js");

describe("contact repository", () => {
  beforeEach(() => {
    getCollection.mockReset();
  });

  it("stores contact messages as new plain-text records", async () => {
    const insertedId = new ObjectId();
    const insertOne = vi.fn().mockResolvedValue({ insertedId });
    getCollection.mockReturnValue({ insertOne });

    const id = await insertContactMessage({
      name: "Amina Rahman",
      email: "amina@example.test",
      subject: "Package question",
      message: "Could you share more about this catering package?",
    });
    const [document] = insertOne.mock.calls[0];

    expect(id).toBe(String(insertedId));
    expect(document).toMatchObject({
      email: "amina@example.test",
      status: "new",
    });
    expect(document.createdAt).toBeInstanceOf(Date);
    expect(document).not.toHaveProperty("ipAddress");
    expect(document).not.toHaveProperty("html");
  });

  it("records explicit newsletter consent and updates duplicate addresses", async () => {
    const updateOne = vi.fn().mockResolvedValue({ upsertedCount: 1 });
    getCollection.mockReturnValue({ updateOne });

    await upsertNewsletterSubscription("reader@example.test");
    const [filter, update, options] = updateOne.mock.calls[0];

    expect(filter).toEqual({ email: "reader@example.test" });
    expect(update.$set).toMatchObject({
      status: "active",
      consentVersion: "v1",
    });
    expect(update.$set.consentAt).toBeInstanceOf(Date);
    expect(options).toEqual({ upsert: true });
  });
});
