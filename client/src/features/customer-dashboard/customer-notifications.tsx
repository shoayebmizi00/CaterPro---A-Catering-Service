"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Circle } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchCustomerNotifications,
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
} from "./api";

function formatNotificationDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function CustomerNotifications({
  audience = "customer",
}: {
  audience?: "customer" | "manager";
}) {
  const dashboardPath =
    audience === "manager" ? "/dashboard/manager" : "/dashboard/customer";
  const bookingPath = `${dashboardPath}/bookings`;
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState("all");
  const notificationsQuery = useQuery({
    queryKey: [audience, "notifications", page, readFilter],
    queryFn: ({ signal }) =>
      fetchCustomerNotifications({ page, isRead: readFilter, signal }),
  });
  const markReadMutation = useMutation({
    mutationFn: markCustomerNotificationRead,
    onSuccess: async () => {
      toast.success("Notification marked as read.");
      await queryClient.invalidateQueries({
        queryKey: [audience, "notifications"],
      });
    },
    onError: (error) => toast.error(error.message),
  });
  const markAllMutation = useMutation({
    mutationFn: markAllCustomerNotificationsRead,
    onSuccess: async ({ modifiedCount }) => {
      toast.success(
        modifiedCount === 0
          ? "You are all caught up."
          : "All notifications marked as read.",
      );
      await queryClient.invalidateQueries({
        queryKey: [audience, "notifications"],
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const notifications = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const unreadCount =
    typeof meta?.unreadCount === "number" ? meta.unreadCount : 0;

  return (
    <section>
      <SectionHeader
        eyebrow={
          audience === "manager" ? "Business updates" : "Stay in the loop"
        }
        title="Notifications"
        description={
          audience === "manager"
            ? "Booking decisions and event progress for your catering business."
            : "Important updates from your booking and event journey."
        }
        action={
          unreadCount > 0 ? (
            <Button
              variant="outline"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
            >
              <CheckCheck aria-hidden="true" />
              {markAllMutation.isPending ? "Updating…" : "Mark all as read"}
            </Button>
          ) : undefined
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {unreadCount} unread
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Show</span>
          <select
            className="border-input bg-card h-11 min-w-40 rounded-xl border px-3 text-sm"
            value={readFilter}
            onChange={(event) => {
              setPage(1);
              setReadFilter(event.target.value);
            }}
            aria-label="Filter notifications"
          >
            <option value="all">All notifications</option>
            <option value="false">Unread</option>
            <option value="true">Read</option>
          </select>
        </label>
      </div>

      {notificationsQuery.isPending ? (
        <div
          className="space-y-3"
          role="status"
          aria-label="Loading notifications"
        >
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-28 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : notificationsQuery.isError ? (
        <ErrorState
          title="Notifications could not be loaded"
          description={notificationsQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void notificationsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="Nothing new for now"
          description="Booking decisions and event progress updates will appear here."
          action={
            <Link
              href={bookingPath}
              className={buttonVariants({ variant: "outline" })}
            >
              View bookings
            </Link>
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={`border-border bg-card rounded-2xl border p-4 sm:p-5 ${notification.isRead ? "" : "border-l-brand-gold border-l-4"}`}
              >
                <div className="flex items-start gap-3">
                  <Circle
                    aria-hidden="true"
                    className={
                      notification.isRead
                        ? "text-muted-foreground mt-1 size-4"
                        : "text-brand-gold mt-1 size-4 fill-current"
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-medium">{notification.title}</h2>
                      {!notification.isRead && (
                        <Badge variant="secondary">New</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-2 text-sm leading-6">
                      {notification.message}
                    </p>
                    <p className="text-muted-foreground mt-2 text-xs">
                      {formatNotificationDate(notification.createdAt)}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {notification.relatedResource?.type === "booking" && (
                        <Link
                          href={`${bookingPath}/${notification.relatedResource.id}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          View booking
                        </Link>
                      )}
                      {!notification.isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            markReadMutation.mutate(notification.id)
                          }
                          disabled={markReadMutation.isPending}
                        >
                          Mark as read
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
                label="Notification pages"
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
