"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatBdt } from "@/features/bookings/api";
import { cn } from "@/lib/utils";
import {
  askCaterProAssistant,
  type AiActionLink,
  type AiAssistantContext,
  type AiExcludedPackage,
  type AiRecommendation,
  type AiRecommendationResponse,
  type AiRequirements,
} from "./api";

type ChatMessage =
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      recommendations?: AiRecommendation[];
      excludedPackages?: AiExcludedPackage[];
      missingRequirements?: string[];
      actions?: AiActionLink[];
      suggestedPrompts?: string[];
    };

type AskPayload = Parameters<typeof askCaterProAssistant>[0];

const STORAGE_KEY = "caterpro-assistant-session-v1";
const MAX_STORED_MESSAGES = 30;

const INTRO_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Ask me about published CaterPro packages and menus, booking, payment, cancellation, or reviews — or get general catering guidance. I compare only verified published package data and never create bookings or payments.",
};

const suggestedPrompts = [
  "A birthday party for 80 guests with a 40,000 BDT budget",
  "What packages do you have for a wedding?",
  "How do I book a package?",
  "When can I pay for a completed booking?",
  "Do you have vegetarian options?",
  "How many appetizers should I plan per guest?",
];

function toActionLinks(value: unknown): AiActionLink[] {
  if (!Array.isArray(value)) return [];
  const actions: AiActionLink[] = [];
  for (const entry of value.slice(0, 4)) {
    if (!entry || typeof entry !== "object") continue;
    const { label, href } = entry as { label?: unknown; href?: unknown };
    if (
      typeof label !== "string" ||
      !label.trim() ||
      label.length > 80 ||
      typeof href !== "string" ||
      !href.startsWith("/") ||
      href.startsWith("//") ||
      href.length > 200
    ) {
      continue;
    }
    if (actions.some((action) => action.href === href)) continue;
    actions.push({ label: label.trim(), href });
  }
  return actions;
}

function toSuggestedPrompts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const prompts: string[] = [];
  for (const entry of value.slice(0, 4)) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || trimmed.length > 300 || prompts.includes(trimmed)) continue;
    prompts.push(trimmed);
  }
  return prompts;
}

const requirementLabels: Record<string, string> = {
  eventType: "Event type",
  guestCount: "Guest count",
  budget: "Budget",
};

function toRememberedRequirements(
  requirements: AiRequirements | undefined,
): AiAssistantContext | null {
  if (!requirements) return null;
  const remembered: AiAssistantContext = {};
  if (requirements.eventType) remembered.eventType = requirements.eventType;
  if (requirements.guestCount) remembered.guestCount = requirements.guestCount;
  if (requirements.budget) remembered.budget = requirements.budget;
  else if (requirements.budgetPerPerson) {
    remembered.budgetPerPerson = requirements.budgetPerPerson;
  }
  if (requirements.preferences?.length) {
    remembered.preferences = requirements.preferences.slice(0, 20);
  }
  if (requirements.menuPreferences?.length) {
    remembered.menuPreferences = requirements.menuPreferences.slice(0, 20);
  }
  return Object.keys(remembered).length > 0 ? remembered : null;
}

function normalizeStoredMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as {
    role?: unknown;
    content?: unknown;
    actions?: unknown;
    suggestedPrompts?: unknown;
  };
  if (
    (candidate.role !== "user" && candidate.role !== "assistant") ||
    typeof candidate.content !== "string" ||
    !candidate.content.trim()
  ) {
    return null;
  }
  if (candidate.role === "user") {
    return { role: "user", content: candidate.content };
  }
  const actions = toActionLinks(candidate.actions);
  const suggested = toSuggestedPrompts(candidate.suggestedPrompts);
  return {
    role: "assistant",
    content: candidate.content,
    ...(actions.length > 0 ? { actions } : {}),
    ...(suggested.length > 0 ? { suggestedPrompts: suggested } : {}),
  };
}

function readSavedSession(): {
  messages: ChatMessage[];
  remembered: AiAssistantContext | null;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { messages, requirements } = parsed as {
      messages?: unknown;
      requirements?: unknown;
    };
    const restoredMessages = Array.isArray(messages)
      ? messages
          .map(normalizeStoredMessage)
          .filter((item): item is ChatMessage => Boolean(item))
          .slice(-MAX_STORED_MESSAGES)
      : [];
    const restoredRequirements =
      requirements &&
      typeof requirements === "object" &&
      !Array.isArray(requirements)
        ? (requirements as AiAssistantContext)
        : null;
    if (restoredMessages.length === 0 && !restoredRequirements) return null;
    return {
      messages:
        restoredMessages.length > 0 ? restoredMessages : [INTRO_MESSAGE],
      remembered: restoredRequirements,
    };
  } catch {
    return null;
  }
}

export function CaterProAssistant() {
  const reduceMotion = useReducedMotion();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([INTRO_MESSAGE]);
  const [remembered, setRemembered] = useState<AiAssistantContext | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [lastPayload, setLastPayload] = useState<AskPayload | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  // Restore the active browser-tab session (cleared when the tab closes).
  // Deferred a tick so server-rendered markup hydrates before session data loads.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const saved = readSavedSession();
      if (saved) {
        setMessages(saved.messages);
        setRemembered(saved.remembered);
      }
      setSessionReady(true);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          messages: messages.slice(-MAX_STORED_MESSAGES),
          requirements: remembered,
        }),
      );
    } catch {
      // Storage may be disabled or full; the chat still works in memory.
    }
  }, [messages, remembered, sessionReady]);

  const scrollToEnd = () => {
    window.requestAnimationFrame(() =>
      chatEnd.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
      }),
    );
  };

  const mutation = useMutation({
    mutationFn: askCaterProAssistant,
    onSuccess: (result: AiRecommendationResponse) => {
      const actions = toActionLinks(result.actions);
      const suggestedPrompts = toSuggestedPrompts(result.suggestedPrompts);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.answer,
          recommendations: result.recommendations,
          excludedPackages: result.excludedPackages ?? [],
          missingRequirements: result.missingRequirements,
          ...(actions.length > 0 ? { actions } : {}),
          ...(suggestedPrompts.length > 0 ? { suggestedPrompts } : {}),
        },
      ]);
      setRemembered(toRememberedRequirements(result.requirements));
      setAnnouncement("CaterPro Assistant responded.");
      setLastPayload(null);
      scrollToEnd();
    },
    onError: (error) => {
      toast.error(error.message);
      setAnnouncement(error.message);
    },
  });

  function sendMessage(value: string) {
    const trimmed = value.trim();
    if (!trimmed || mutation.isPending) return;

    const history = messages
      .slice(-6)
      .map((item) => ({
        role: item.role,
        // Server validation caps history entries at 1000 characters.
        content: item.content.slice(0, 1000),
      }))
      .filter((item) => item.content.trim().length > 0);

    const payload: AskPayload = {
      message: trimmed,
      ...(remembered ? { context: remembered } : {}),
      history,
    };

    setLastPayload(payload);
    setMessages((current) => [...current, { role: "user", content: trimmed }]);
    setMessage("");
    setAnnouncement("CaterPro Assistant is preparing a response.");
    mutation.mutate(payload);
    scrollToEnd();
  }

  function retryLastRequest() {
    if (!lastPayload || mutation.isPending) return;
    setAnnouncement("Retrying CaterPro Assistant request.");
    mutation.mutate(lastPayload);
  }

  function startNewConversation() {
    setMessages([INTRO_MESSAGE]);
    setRemembered(null);
    setMessage("");
    setAnnouncement("Started a new conversation.");
    setLastPayload(null);
    mutation.reset();
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore unavailable session storage.
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(message);
  }

  return (
    <section>
      <SectionHeader
        eyebrow="CaterPro intelligence"
        title="Catering Assistant"
        description="Get grounded answers about published packages, CaterPro rules, and general catering questions."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              <Sparkles aria-hidden="true" />
              Verified package data
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={startNewConversation}
              disabled={mutation.isPending}
            >
              <MessageSquarePlus aria-hidden="true" />
              New conversation
            </Button>
          </div>
        }
      />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="border-border bg-card overflow-hidden rounded-2xl border">
          <div
            className="max-h-[58rem] min-h-[32rem] overflow-y-auto px-4 py-5 sm:px-6"
            aria-label="CaterPro Assistant conversation"
          >
            <div className="space-y-5">
              {messages.map((chatMessage, index) => (
                <motion.article
                  key={`${chatMessage.role}-${index}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.22 }}
                  className={cn(
                    "flex",
                    chatMessage.role === "user"
                      ? "justify-end"
                      : "justify-start",
                  )}
                >
                  {chatMessage.role === "assistant" ? (
                    <div className="max-w-[44rem] min-w-0">
                      <div className="bg-brand-forest-soft text-foreground rounded-2xl rounded-tl-md px-4 py-3 text-sm leading-6 sm:px-5">
                        {chatMessage.content}
                      </div>
                      {chatMessage.missingRequirements &&
                        chatMessage.missingRequirements.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-muted-foreground text-xs">
                              Still needed:
                            </span>
                            {chatMessage.missingRequirements.map((field) => (
                              <Badge key={field} variant="outline">
                                {requirementLabels[field] ?? field}
                              </Badge>
                            ))}
                          </div>
                        )}
                      {chatMessage.recommendations &&
                        chatMessage.recommendations.length > 0 && (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {chatMessage.recommendations.map(
                              (recommendation) => (
                                <RecommendationCard
                                  key={recommendation.packageId}
                                  recommendation={recommendation}
                                />
                              ),
                            )}
                          </div>
                        )}
                      {chatMessage.excludedPackages &&
                        chatMessage.excludedPackages.length > 0 && (
                          <div className="border-border bg-muted/30 mt-3 rounded-xl border p-3.5">
                            <p className="text-xs font-semibold">
                              Not a fit for this request
                            </p>
                            <ul className="mt-2 space-y-1.5">
                              {chatMessage.excludedPackages.map((entry) => (
                                <li
                                  key={entry.packageId}
                                  className="text-muted-foreground text-xs leading-5"
                                >
                                  {entry.reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {chatMessage.actions &&
                        chatMessage.actions.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {chatMessage.actions.map((action) => (
                              <Link
                                key={`${action.href}|${action.label}`}
                                href={action.href}
                                className={cn(
                                  buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                  }),
                                  "min-h-9",
                                )}
                              >
                                {action.label}
                                <ArrowUpRight aria-hidden="true" />
                              </Link>
                            ))}
                          </div>
                        )}
                      {chatMessage.suggestedPrompts &&
                        chatMessage.suggestedPrompts.length > 0 && (
                          <div className="mt-3">
                            <p className="text-muted-foreground text-xs">
                              You can ask:
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {chatMessage.suggestedPrompts.map((prompt) => (
                                <button
                                  key={prompt}
                                  type="button"
                                  onClick={() => sendMessage(prompt)}
                                  disabled={mutation.isPending}
                                  className="border-border hover:bg-muted min-h-8 rounded-full border px-3 py-1 text-left text-xs leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {prompt}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div className="bg-brand-forest text-primary-foreground max-w-[32rem] rounded-2xl rounded-tr-md px-4 py-3 text-sm leading-6 sm:px-5">
                      {chatMessage.content}
                    </div>
                  )}
                </motion.article>
              ))}

              {mutation.isPending && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex justify-start"
                  role="status"
                >
                  <div className="bg-brand-forest-soft flex items-center gap-2 rounded-2xl rounded-tl-md px-4 py-3 text-sm">
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="bg-brand-forest size-1.5 animate-pulse rounded-full" />
                      <span className="bg-brand-forest size-1.5 animate-pulse rounded-full [animation-delay:120ms]" />
                      <span className="bg-brand-forest size-1.5 animate-pulse rounded-full [animation-delay:240ms]" />
                    </span>
                    Checking CaterPro details…
                  </div>
                </motion.div>
              )}
              <div ref={chatEnd} />
            </div>
          </div>

          <form onSubmit={submit} className="border-border border-t p-3 sm:p-4">
            {mutation.isError && lastPayload && (
              <div
                className="border-destructive/20 bg-destructive/5 mb-3 flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
                role="alert"
              >
                <p className="text-destructive text-xs">
                  {mutation.error.message}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={retryLastRequest}
                  disabled={mutation.isPending}
                >
                  <RotateCcw aria-hidden="true" />
                  Retry
                </Button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor="assistant-message">
                Message CaterPro Assistant
              </label>
              <Textarea
                id="assistant-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Ask about packages, menus, booking, payment, or catering…"
                className="max-h-36 min-h-14 resize-none"
                maxLength={2000}
                disabled={mutation.isPending}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage(message);
                  }
                }}
              />
              <Button
                type="submit"
                size="icon"
                className="size-12 shrink-0 rounded-xl"
                disabled={!message.trim() || mutation.isPending}
                aria-label="Send message"
              >
                <ArrowUpRight aria-hidden="true" />
              </Button>
            </div>
            <p className="text-muted-foreground mt-2 text-xs">
              {message.length}/2000 · Press Enter to send, Shift + Enter for a
              new line. No booking or payment is created here.
            </p>
          </form>
        </div>

        <aside className="space-y-4">
          <section className="border-border bg-card rounded-2xl border p-5">
            <div className="flex items-center gap-2">
              <UserRound
                aria-hidden="true"
                className="text-brand-forest size-4"
              />
              <h2 className="font-medium">Suggested questions</h2>
            </div>
            <div className="mt-4 grid gap-2">
              {suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={mutation.isPending}
                  className="border-border hover:bg-muted min-h-11 rounded-xl border px-3 py-2 text-left text-xs leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </section>

          <section className="border-border bg-card rounded-2xl border p-5">
            <h2 className="font-medium">Session memory</h2>
            {remembered ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {remembered.eventType && (
                  <Badge variant="secondary">{remembered.eventType}</Badge>
                )}
                {remembered.guestCount && (
                  <Badge variant="secondary">
                    {remembered.guestCount} guests
                  </Badge>
                )}
                {remembered.budget ? (
                  <Badge variant="secondary">
                    {formatBdt(remembered.budget)} total
                  </Badge>
                ) : (
                  remembered.budgetPerPerson && (
                    <Badge variant="secondary">
                      {formatBdt(remembered.budgetPerPerson)} / guest
                    </Badge>
                  )
                )}
                {remembered.preferences?.map((item) => (
                  <Badge key={item} variant="outline">
                    {item}
                  </Badge>
                ))}
                {remembered.menuPreferences?.map((item) => (
                  <Badge key={item} variant="outline">
                    {item}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground mt-2 text-xs leading-5">
                Share an event type, guest count, and budget. I’ll remember them
                for this browser-tab session.
              </p>
            )}
          </section>

          <section className="border-brand-gold/30 bg-brand-gold/10 rounded-2xl border p-5">
            <h2 className="font-medium">How answers work</h2>
            <p className="text-muted-foreground mt-2 text-xs leading-5">
              Package answers use only published CaterPro records retrieved from
              the server. Booking, payment, cancellation, and review answers
              follow CaterPro&apos;s implemented rules. General catering tips
              are clearly guidance, not CaterPro offers. Exact date availability
              is not checked, and no booking or payment is created here.
            </p>
          </section>
        </aside>
      </div>
    </section>
  );
}

function RecommendationCard({
  recommendation,
}: {
  recommendation: AiRecommendation;
}) {
  return (
    <article className="border-border bg-card flex flex-col rounded-2xl border p-4">
      {recommendation.images[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recommendation.images[0]}
          alt={`${recommendation.name} catering package`}
          className="mb-4 aspect-[16/10] w-full rounded-xl object-cover"
          loading="lazy"
          decoding="async"
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xl">{recommendation.name}</h3>
          <p className="text-muted-foreground mt-1 text-xs">
            {recommendation.categoryName}
          </p>
        </div>
        <Badge variant={recommendation.fitsBudget ? "default" : "destructive"}>
          {recommendation.fitsBudget ? "Within budget" : "Over budget"}
        </Badge>
      </div>
      <p className="mt-3 text-sm font-semibold">
        {formatBdt(recommendation.pricePerPerson)} / guest
      </p>
      {recommendation.estimatedTotal && (
        <p className="text-muted-foreground mt-1 text-xs">
          Estimated total: {formatBdt(recommendation.estimatedTotal)}
        </p>
      )}
      <p className="text-muted-foreground mt-1 text-xs">
        {recommendation.minimumGuestCount}
        {recommendation.maxGuestCount
          ? `–${recommendation.maxGuestCount}`
          : "+"}{" "}
        guests
      </p>
      <p className="mt-3 text-xs leading-5">{recommendation.reason}</p>
      {!recommendation.fitsGuestMinimum && (
        <p className="text-destructive mt-2 text-xs">
          Minimum guests: {recommendation.minimumGuestCount}
        </p>
      )}
      {recommendation.suggestedMenuItems.length > 0 && (
        <div className="mt-3">
          <p className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
            Suggested menu combination
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {recommendation.suggestedMenuItems.map((item) => (
              <Badge key={item} variant="outline">
                {item}
              </Badge>
            ))}
          </div>
        </div>
      )}
      <Link
        href={`/packages/${recommendation.packageId}`}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "mt-4 w-full",
        )}
      >
        View package <ArrowUpRight aria-hidden="true" />
      </Link>
    </article>
  );
}
