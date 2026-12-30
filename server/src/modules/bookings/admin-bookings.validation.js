import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

export const adminBookingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    managerId: z.string().trim().min(1).max(128).optional(),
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
    paymentStatus: z.enum(["Unpaid", "Paid"]).optional(),
    issueStatus: z.enum(["Open", "Resolved", "Dismissed"]).optional(),
    eventDateFrom: z.iso.datetime({ offset: true }).optional(),
    eventDateTo: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine(
    ({ eventDateFrom, eventDateTo }) =>
      !eventDateFrom ||
      !eventDateTo ||
      new Date(eventDateFrom) <= new Date(eventDateTo),
    {
      path: ["eventDateTo"],
      message: "The end date must be on or after the start date.",
    },
  );

export const adminBookingParamsSchema = z
  .object({ id: objectIdSchema })
  .strict();

export const bookingInvestigationBodySchema = z
  .object({
    reason: z.string().trim().min(10).max(1000),
  })
  .strict();

export const bookingIssueResolutionBodySchema = z
  .object({
    status: z.enum(["Resolved", "Dismissed"]),
    resolutionNote: z.string().trim().min(5).max(1000),
  })
  .strict();

export const bookingAdminCancellationBodySchema = z
  .object({
    reason: z.string().trim().min(10).max(1000),
  })
  .strict();
