"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { ChevronDown, Moon, Sun, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CP"
  );
}

export function DashboardProfileMenu({
  user,
  profileHref,
  profileLabel,
}: {
  user: { name: string; email: string; image?: string | null };
  profileHref: string;
  profileLabel: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const ThemeIcon = nextTheme === "dark" ? Moon : Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Open profile menu for ${user.name}`}
        className="focus-visible:ring-ring hover:bg-muted/70 flex min-h-11 items-center gap-2 rounded-full px-1.5 py-1 transition-colors outline-none focus-visible:ring-3 sm:pl-3"
      >
        <span className="hidden max-w-36 text-right sm:block">
          <span className="block truncate text-sm leading-4 font-medium">
            {user.name}
          </span>
          <span className="text-muted-foreground mt-1 block truncate text-[11px] leading-3">
            Account
          </span>
        </span>
        <Avatar>
          {user.image && (
            <AvatarImage src={user.image} alt="" referrerPolicy="no-referrer" />
          )}
          <AvatarFallback>{initials(user.name)}</AvatarFallback>
        </Avatar>
        <ChevronDown aria-hidden="true" size={15} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate">{user.name}</span>
            <span className="text-muted-foreground block truncate text-xs font-normal">
              {user.email}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuItem render={<Link href={profileHref} />}>
            <UserRound aria-hidden="true" />
            {profileLabel}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => setTheme(nextTheme)}>
            <ThemeIcon aria-hidden="true" />
            Switch to {nextTheme} mode
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
