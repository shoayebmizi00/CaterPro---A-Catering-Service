"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  NOTIFICATIONS_QUERY_KEY,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationAudience,
  type NotificationItem,
} from "./api";
import {
  formatNotificationRelative,
  getNotificationTarget,
  notificationTypeLabel,
} from "./notification-utils";

export function NotificationBell({
  audience,
}: {
  audience: NotificationAudience;
}) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const notificationsPath = `/dashboard/${audience}/notifications`;

  const unreadQuery = useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, "unread-count"],
    queryFn: ({ signal }) => fetchUnreadNotificationCount(signal),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const previewQuery = useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, "preview"],
    queryFn: ({ signal }) => fetchNotifications({ page: 1, limit: 6, signal }),
    enabled: open,
    refetchInterval: open ? 15_000 : false,
    refetchIntervalInBackground: false,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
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

  const unreadCount =
    unreadQuery.data?.unreadCount ??
    (typeof previewQuery.data?.meta.unreadCount === "number"
      ? previewQuery.data.meta.unreadCount
      : 0);
  const notifications = previewQuery.data?.data ?? [];

  function handleNavigate(notification: NotificationItem) {
    setOpen(false);
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative rounded-full"
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
          />
        }
      >
        <Bell aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-brand-burgundy text-primary-foreground absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Notifications"
        className="w-[min(23rem,calc(100vw-2rem))] overflow-hidden"
      >
        <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-muted-foreground text-xs" aria-live="polite">
              {unreadCount > 0
                ? `${unreadCount} unread`
                : "You are all caught up"}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
            >
              <CheckCheck aria-hidden="true" />
              {markAllMutation.isPending ? "Updating…" : "Mark all read"}
            </Button>
          )}
        </div>

        <div className="max-h-[22rem] overflow-y-auto">
          {previewQuery.isPending ? (
            <div
              className="space-y-3 p-4"
              role="status"
              aria-label="Loading notifications"
            >
              {[0, 1, 2].map((item) => (
                <Skeleton className="h-16 w-full rounded-xl" key={item} />
              ))}
            </div>
          ) : previewQuery.isError ? (
            <div className="space-y-3 p-4" role="alert">
              <p className="text-sm font-medium">
                Notifications could not be loaded
              </p>
              <p className="text-muted-foreground text-xs leading-5">
                {previewQuery.error.message}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void previewQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium">Nothing new for now</p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                Important booking, payment, and account updates will appear
                here.
              </p>
            </div>
          ) : (
            <ul className="divide-border divide-y">
              {notifications.map((notification) => {
                const target = getNotificationTarget(audience, notification);
                return (
                  <li
                    key={notification.id}
                    className={
                      notification.isRead
                        ? "px-4 py-3"
                        : "border-l-brand-gold border-l-4 px-4 py-3"
                    }
                  >
                    <div className="flex items-start gap-3">
                      <Circle
                        aria-hidden="true"
                        className={
                          notification.isRead
                            ? "text-muted-foreground mt-1 size-3 shrink-0"
                            : "text-brand-gold mt-1 size-3 shrink-0 fill-current"
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className={`truncate text-sm ${notification.isRead ? "" : "font-semibold"}`}
                            >
                              {notification.title}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-[11px]">
                              {notificationTypeLabel(notification.type)}
                            </p>
                          </div>
                          {!notification.isRead && (
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Mark ${notification.title} as read`}
                              onClick={() =>
                                markReadMutation.mutate(notification.id)
                              }
                              disabled={markReadMutation.isPending}
                            >
                              <CheckCheck aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-5">
                          {notification.message}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted-foreground text-[11px]">
                            {formatNotificationRelative(notification.createdAt)}
                          </span>
                          {target && (
                            <Link
                              href={target.href}
                              onClick={() => handleNavigate(notification)}
                              className="text-brand-forest text-xs font-medium underline-offset-4 hover:underline"
                            >
                              {target.label}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-border border-t p-2">
          <Link
            href={notificationsPath}
            onClick={() => setOpen(false)}
            className={buttonVariants({
              variant: "ghost",
              className: "w-full",
            })}
          >
            View all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
