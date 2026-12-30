"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import type { CustomerBooking } from "./api";

function formatReportDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function BookingIssueReport({
  booking,
  report,
  onReported,
}: {
  booking: CustomerBooking;
  report: (reason: string) => Promise<CustomerBooking>;
  onReported: (booking: CustomerBooking) => void;
}) {
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: report,
    onSuccess: (updated) => {
      toast.success("Issue reported. A platform administrator will review it.");
      setReason("");
      onReported(updated);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const reportInfo = booking.issueReport;
  const hasOpenReport = reportInfo?.status === "Open";

  return (
    <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Flag aria-hidden="true" className="text-brand-forest" size={18} />
        <h2 className="font-display text-2xl">Booking issue</h2>
      </div>

      {reportInfo && (
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={hasOpenReport ? "secondary" : "default"}>
              {reportInfo.status}
            </Badge>
            <span className="text-muted-foreground text-xs">
              Reported by {reportInfo.reportedByRole} on{" "}
              {formatReportDate(reportInfo.reportedAt)}
            </span>
          </div>
          <p className="whitespace-pre-wrap">{reportInfo.reason}</p>
          {reportInfo.resolutionNote && (
            <p className="text-muted-foreground text-xs leading-5">
              Administrator note: {reportInfo.resolutionNote}
            </p>
          )}
        </div>
      )}

      {hasOpenReport ? (
        <p className="text-muted-foreground mt-3 text-sm leading-6">
          A platform administrator is reviewing this report. You will receive a
          notification when it is resolved.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <FormField
            id="booking-issue-reason"
            label="Describe the issue"
            description="At least 10 characters. Reports go to platform administrators and do not change the booking status."
          >
            <Textarea
              id="booking-issue-reason"
              rows={3}
              maxLength={1000}
              value={reason}
              placeholder="Explain what happened with this booking, the package, or the event."
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
          <Button
            type="button"
            variant="outline"
            disabled={reason.trim().length < 10 || mutation.isPending}
            onClick={() => mutation.mutate(reason.trim())}
          >
            {mutation.isPending
              ? "Sending report…"
              : reportInfo
                ? "Report a new issue"
                : "Report an issue"}
          </Button>
        </div>
      )}
    </section>
  );
}
