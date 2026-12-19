"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Circle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  NOTIFICATIONS_QUERY_KEY,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationAudience,
  type NotificationItem,
} from "./api";
import {
  RESOURCE_FILTERS,
  formatNotificationDate,
  formatNotificationRelative,
  getNotificationTarget,
  notificationTypeLabel,
} from "./notification-utils";

const COPY: Record<
  NotificationAudience,
  { eyebrow: string; description: string; emptyDescription: string }
> = {
  customer: {
    eyebrow: "Stay in the loop",
    description:
      "Important updates from your booking, payment, and account journey.",
    emptyDescription:
      "Booking decisions, event progress, payment updates, and account notices will appear here.",
  },
  manager: {
    eyebrow: "Business updates",
    description:
      "New booking requests, cancellations, payments, and package moderation updates for your catering business.",
    emptyDescription:
      "New booking requests, payments, and package updates will appear here.",
  },
  admin: {
    eyebrow: "Administrator inbox",
    description:
      "Important platform events, payment outcomes, and reported booking or payment issues.",
    emptyDescription:
      "Platform booking, payment, and investigation updates will appear here.",
  },
};

export function NotificationCenter({
  audience,
}: {
  audience: NotificationAudience;
}) {
  const copy = COPY[audience];
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [readFilter, setReadFilter] = useState("all");
  const [resourceFilter, setResourceFilter] = useState("all");
  const [pendingDelete, setPendingDelete] = useState<NotificationItem | null>(
    null,
  );

  const notificationsQuery = useQuery({
    queryKey: [
      ...NOTIFICATIONS_QUERY_KEY,
      "list",
      audience,
      page,
      readFilter,
      resourceFilter,
    ],
    queryFn: ({ signal }) =>
      fetchNotifications({
        page,
        limit: 10,
        isRead: readFilter === "all" ? undefined : readFilter,
        resourceType: resourceFilter === "all" ? undefined : resourceFilter,
        signal,
      }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      toast.success("Notification marked as read.");
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async ({ modifiedCount }) => {
      toast.success(
        modifiedCount === 0
          ? "You are all caught up."
          : "All notifications marked as read.",
      );
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: async () => {
      toast.success("Notification deleted.");
      if ((notificationsQuery.data?.data.length ?? 0) <= 1 && page > 1) {
        setPage(page - 1);
      }
      await queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const notifications = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const unreadCount =
    typeof meta?.unreadCount === "number" ? meta.unreadCount : 0;
  const hasFilters = readFilter !== "all" || resourceFilter !== "all";
  const bookingsPath = `/dashboard/${audience}/bookings`;

  function clearFilters() {
    setPage(1);
    setReadFilter("all");
    setResourceFilter("all");
  }

  function handleNavigate(notification: NotificationItem) {
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }
  }

  function handleDeleteConfirm() {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.id);
    setPendingDelete(null);
  }

  return (
    <section>
      <SectionHeader
        eyebrow={copy.eyebrow}
        title="Notifications"
        description={copy.description}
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
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Read status</span>
            <NativeSelect
              className="w-auto min-w-36"
              value={readFilter}
              onChange={(event) => {
                setPage(1);
                setReadFilter(event.target.value);
              }}
              aria-label="Filter notifications by read status"
            >
              <option value="all">All notifications</option>
              <option value="false">Unread only</option>
              <option value="true">Read only</option>
            </NativeSelect>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Resource</span>
            <NativeSelect
              className="w-auto min-w-36"
              value={resourceFilter}
              onChange={(event) => {
                setPage(1);
                setResourceFilter(event.target.value);
              }}
              aria-label="Filter notifications by resource"
            >
              {RESOURCE_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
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
          title={
            hasFilters ? "No matching notifications" : "Nothing new for now"
          }
          description={
            hasFilters
              ? "Try another read state or resource filter to see more notifications."
              : copy.emptyDescription
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Link
                href={bookingsPath}
                className={buttonVariants({ variant: "outline" })}
              >
                View bookings
              </Link>
            )
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {notifications.map((notification) => {
              const target = getNotificationTarget(audience, notification);
              return (
                <li
                  key={notification.id}
                  className={`border-border bg-card rounded-2xl border p-4 sm:p-5 ${
                    notification.isRead ? "" : "border-l-brand-gold border-l-4"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Circle
                      aria-hidden="true"
                      className={
                        notification.isRead
                          ? "text-muted-foreground mt-1.5 size-4 shrink-0"
                          : "text-brand-gold mt-1.5 size-4 shrink-0 fill-current"
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={
                            notification.isRead
                              ? "font-medium"
                              : "font-semibold"
                          }
                        >
                          {notification.title}
                        </h2>
                        {!notification.isRead && (
                          <Badge variant="secondary">New</Badge>
                        )}
                        <Badge variant="outline">
                          {notificationTypeLabel(notification.type)}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground mt-2 text-sm leading-6">
                        {notification.message}
                      </p>
                      <p className="text-muted-foreground mt-2 text-xs">
                        <time
                          dateTime={notification.createdAt ?? undefined}
                          title={formatNotificationDate(notification.createdAt)}
                        >
                          {formatNotificationDate(notification.createdAt)}
                        </time>
                        {" · "}
                        {formatNotificationRelative(notification.createdAt)}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {target && (
                          <Link
                            href={target.href}
                            onClick={() => handleNavigate(notification)}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            {target.label}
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
                            <CheckCheck aria-hidden="true" />
                            Mark as read
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setPendingDelete(notification)}
                          disabled={deleteMutation.isPending}
                          aria-label={`Delete notification: ${notification.title}`}
                        >
                          <Trash2 aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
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

      <ConfirmationDialog
        open={pendingDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingDelete(null);
        }}
        title="Delete this notification?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" will be permanently removed from your inbox.`
            : "This notification will be permanently removed from your inbox."
        }
        confirmLabel={deleteMutation.isPending ? "Deleting…" : "Delete"}
        confirmDisabled={deleteMutation.isPending}
        destructive
        onConfirm={handleDeleteConfirm}
      />
    </section>
  );
}
