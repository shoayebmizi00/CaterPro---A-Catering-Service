import { describe, expect, it } from "vitest";
import {
  contactSubmissionSchema,
  messageStatusSchema,
  newsletterSubscriptionSchema,
} from "../src/modules/contact/contact.validation.js";

describe("public contact and newsletter validation", () => {
  it("normalizes contact email and rejects mass-assigned fields", () => {
    const result = contactSubmissionSchema.parse({
      name: " Amina Rahman ",
      email: "  AMINA@example.test ",
      subject: "Package enquiry",
      message: "I would like to know more about this catering package.",
    });

    expect(result).toMatchObject({
      name: "Amina Rahman",
      email: "amina@example.test",
    });
    expect(
      contactSubmissionSchema.safeParse({
        name: "Amina Rahman",
        email: "amina@example.test",
        subject: "Package enquiry",
        message: "I would like to know more about this catering package.",
        status: "resolved",
      }).success,
    ).toBe(false);
  });

  it("requires explicit newsletter consent and restricts admin status changes", () => {
    expect(
      newsletterSubscriptionSchema.safeParse({
        email: "reader@example.test",
        consent: true,
      }).success,
    ).toBe(true);
    expect(
      newsletterSubscriptionSchema.safeParse({
        email: "reader@example.test",
        consent: false,
      }).success,
    ).toBe(false);
    expect(messageStatusSchema.safeParse({ status: "resolved" }).success).toBe(
      true,
    );
    expect(messageStatusSchema.safeParse({ status: "deleted" }).success).toBe(
      false,
    );
  });
});
