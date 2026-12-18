"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, RotateCcw, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatBdt } from "@/features/bookings/api";
import { cn } from "@/lib/utils";
import {
  askCaterProAssistant,
  type AiRecommendation,
  type AiRecommendationResponse,
} from "./api";

type ChatMessage =
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      recommendations?: AiRecommendation[];
      missingRequirements?: string[];
    };

const suggestedPrompts = [
  "A birthday party for 80 guests with a 40,000 BDT budget",
  "A wedding reception for 150 guests with vegetarian menu preferences",
  "A corporate lunch for 60 guests and a 1,500 BDT per-person budget",
  "Compare packages for an anniversary dinner for 40 guests",
];

export function CaterProAssistant() {
  const reduceMotion = useReducedMotion();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Tell me about your event, guest count, budget, and menu preferences. I’ll compare only published CaterPro packages and verify the prices before suggesting options.",
    },
  ]);
  const [lastRequest, setLastRequest] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);

  const mutation = useMutation({
    mutationFn: askCaterProAssistant,
    onSuccess: (result: AiRecommendationResponse) => {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: result.answer,
          recommendations: result.recommendations,
          missingRequirements: result.missingRequirements,
        },
      ]);
      setAnnouncement("CaterPro Assistant responded.");
      setLastRequest(null);
      window.requestAnimationFrame(() =>
        chatEnd.current?.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
        }),
      );
    },
    onError: (error) => {
      toast.error(error.message);
      setAnnouncement(error.message);
    },
  });

  async function sendMessage(value: string) {
    const trimmed = value.trim();
    if (!trimmed || mutation.isPending) return;

    setLastRequest(trimmed);
    setMessages((current) => [...current, { role: "user", content: trimmed }]);
    setMessage("");
    setAnnouncement("CaterPro Assistant is preparing recommendations.");

    const history = messages
      .filter(
        (item): item is ChatMessage =>
          item.role === "user" || item.role === "assistant",
      )
      .slice(-6)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    mutation.mutate({ message: trimmed, history });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(message);
  }

  return (
    <section>
      <SectionHeader
        eyebrow="CaterPro intelligence"
        title="Catering Assistant"
        description="Get grounded package recommendations from published menus and verified package prices."
        action={
          <Badge variant="secondary">
            <Sparkles aria-hidden="true" />
            Verified package data
          </Badge>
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
                    <div className="max-w-[44rem]">
                      <div className="bg-brand-forest-soft text-foreground rounded-2xl rounded-tl-md px-4 py-3 text-sm leading-6 sm:px-5">
                        {chatMessage.content}
                      </div>
                      {chatMessage.missingRequirements &&
                        chatMessage.missingRequirements.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {chatMessage.missingRequirements.map((field) => (
                              <Badge key={field} variant="outline">
                                {field === "eventType"
                                  ? "Event type"
                                  : field === "guestCount"
                                    ? "Guest count"
                                    : "Budget"}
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
                    Comparing verified packages…
                  </div>
                </motion.div>
              )}
              <div ref={chatEnd} />
            </div>
          </div>

          <form onSubmit={submit} className="border-border border-t p-3 sm:p-4">
            {mutation.isError && lastRequest && (
              <div className="border-destructive/20 bg-destructive/5 mb-3 flex items-center justify-between gap-3 rounded-xl border px-3 py-2">
                <p className="text-destructive text-xs">
                  {mutation.error.message}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void sendMessage(lastRequest)}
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
                placeholder="Describe your event, guests, budget and preferences…"
                className="max-h-36 min-h-14 resize-none"
                maxLength={2000}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage(message);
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
                  onClick={() => void sendMessage(prompt)}
                  disabled={mutation.isPending}
                  className="border-border hover:bg-muted min-h-11 rounded-xl border px-3 py-2 text-left text-xs leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </section>
          <section className="border-brand-gold/30 bg-brand-gold/10 rounded-2xl border p-5">
            <h2 className="font-medium">How recommendations work</h2>
            <p className="text-muted-foreground mt-2 text-xs leading-5">
              Recommendations compare published packages retrieved from
              CaterPro. Exact date availability is not checked unless an
              availability system exists. No booking or payment is created.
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
    <article className="border-border bg-card rounded-2xl border p-4">
      {recommendation.images[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recommendation.images[0]}
          alt={`${recommendation.name} catering package`}
          className="mb-4 aspect-[16/10] w-full rounded-xl object-cover"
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
          Estimated: {formatBdt(recommendation.estimatedTotal)}
        </p>
      )}
      <p className="mt-3 text-xs leading-5">{recommendation.reason}</p>
      {!recommendation.fitsGuestMinimum && (
        <p className="text-destructive mt-2 text-xs">
          Minimum guests: {recommendation.minimumGuestCount}
        </p>
      )}
      {recommendation.suggestedMenuItems.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {recommendation.suggestedMenuItems.map((item) => (
            <Badge key={item} variant="outline">
              {item}
            </Badge>
          ))}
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
