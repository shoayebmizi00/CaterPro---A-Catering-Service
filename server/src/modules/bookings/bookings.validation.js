import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

export const bookingIdParamsSchema = z
  .object({ id: objectIdSchema })
  .strict();

export const createBookingBodySchema = z
  .object({
    packageId: objectIdSchema,
    eventType: z.string().trim().min(2).max(80),
    eventDate: z.iso.datetime({ offset: true }),
    eventLocation: z
      .object({
        venueName: z.string().trim().min(2).max(120),
        addressLine: z.string().trim().min(3).max(240),
        city: z.string().trim().min(2).max(100),
        postalCode: z.string().trim().min(1).max(20),
        country: z.string().trim().min(2).max(100),
      })
      .strict(),
    guestCount: z.number().int().min(1).max(100000),
    specialInstructions: z.string().trim().max(3000).default(""),
  })
  .strict();

export const customerBookingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    bookingStatus: z
      .enum([
        "Pending",
        "Confirmed",
        "Preparation",
        "In Progress",
        "Completed",
        "Rejected",
        "Cancelled",
      ])
      .optional(),
  })
  .strict();

export const managerBookingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    bookingStatus: z
      .enum([
        "Pending",
        "Confirmed",
        "Preparation",
        "In Progress",
        "Completed",
        "Rejected",
        "Cancelled",
      ])
      .optional(),
  })
  .strict();

export const managerEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    bookingStatus: z
      .enum(["Confirmed", "Preparation", "In Progress", "Completed"])
      .optional(),
  })
  .strict();

export const managerBookingDecisionSchema = z
  .object({
    decision: z.enum(["accept", "reject"]),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const managerEventStatusSchema = z
  .object({
    status: z.enum(["Preparation", "In Progress", "Completed"]),
  })
  .strict();

export const cancelBookingBodySchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const bookingIssueReportBodySchema = z
  .object({
    reason: z.string().trim().min(10).max(1000),
  })
  .strict();
