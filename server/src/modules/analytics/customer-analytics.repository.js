import { getCollection } from "../../database/connection.js";
import { serializeBooking } from "../bookings/bookings.repository.js";

export async function getCustomerAnalytics(customerId) {
  const [bookingResults, paymentResults] = await Promise.all([
    getCollection("bookings")
      .aggregate([
        { $match: { customerId } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalBookings: { $sum: 1 },
                  pendingRequests: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Pending"] }, 1, 0],
                    },
                  },
                  confirmedBookings: {
                    $sum: {
                      $cond: [
                        {
                          $in: [
                            "$bookingStatus",
                            ["Confirmed", "Preparation", "In Progress"],
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  completedEvents: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Completed"] }, 1, 0],
                    },
                  },
                },
              },
            ],
            recentBookings: [
              { $sort: { createdAt: -1, _id: -1 } },
              { $limit: 5 },
            ],
          },
        },
      ])
      .toArray(),
    getCollection("payments")
      .aggregate([
        {
          $match: {
            customerId,
            paymentStatus: "Paid",
            "verification.verified": true,
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ])
      .toArray(),
  ]);

  const facet = bookingResults[0] ?? {};
  const summary = facet.summary?.[0] ?? {};
  return {
    totalBookings: summary.totalBookings ?? 0,
    pendingRequests: summary.pendingRequests ?? 0,
    confirmedBookings: summary.confirmedBookings ?? 0,
    completedEvents: summary.completedEvents ?? 0,
    totalAmountPaid: paymentResults[0]?.total?.toString() ?? "0.00",
    recentBookings: (facet.recentBookings ?? []).map(serializeBooking),
  };
}
