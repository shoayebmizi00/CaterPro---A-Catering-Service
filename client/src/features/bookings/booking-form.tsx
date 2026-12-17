"use client";

import Link from "next/link";
import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { PageContainer } from "@/components/layout/containers";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth-client";
import {
  createCustomerBooking,
  estimateTotal,
  fetchBookablePackage,
  fetchCurrentBookingUser,
  formatBdt,
} from "./api";

const bookingFormSchema = z.object({
  eventType: z.string().trim().min(2, "Enter the type of event.").max(80),
  eventDate: z
    .string()
    .min(1, "Choose an event date and time.")
    .refine(
      (value) =>
        Number.isFinite(new Date(value).getTime()) &&
        new Date(value).getTime() > Date.now(),
      "Choose a date and time in the future.",
    ),
  venueName: z.string().trim().min(2, "Enter the venue name.").max(120),
  addressLine: z.string().trim().min(3, "Enter the venue address.").max(240),
  city: z.string().trim().min(2, "Enter the city.").max(100),
  postalCode: z.string().trim().min(1, "Enter the postal code.").max(20),
  country: z.string().trim().min(2, "Enter the country.").max(100),
  guestCount: z.number().int().min(1, "Enter the number of guests."),
  specialInstructions: z
    .string()
    .trim()
    .max(3000, "Keep special instructions under 3,000 characters."),
});

type BookingFormValues = z.infer<typeof bookingFormSchema>;

function localDateTimeMinimum() {
  const localDate = new Date(
    Date.now() - new Date().getTimezoneOffset() * 60000,
  );
  return localDate.toISOString().slice(0, 16);
}

export function BookingForm({ packageId }: { packageId: string }) {
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const validPackageId = /^[a-f\d]{24}$/i.test(packageId);
  const userQuery = useQuery({
    queryKey: ["booking-current-user", session?.user.id],
    queryFn: ({ signal }) => fetchCurrentBookingUser(signal),
    enabled: Boolean(session?.user.id),
  });
  const packageQuery = useQuery({
    queryKey: ["bookable-package", packageId],
    queryFn: ({ signal }) => fetchBookablePackage(packageId, signal),
    enabled: validPackageId,
    retry: 0,
  });
  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      eventType: "",
      eventDate: "",
      venueName: "",
      addressLine: "",
      city: "",
      postalCode: "",
      country: "Bangladesh",
      guestCount: 1,
      specialInstructions: "",
    },
  });
  const guestCount = useWatch({ control: form.control, name: "guestCount" });
  const createMutation = useMutation({
    mutationFn: createCustomerBooking,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["customer-bookings"],
      });
      form.clearErrors();
    },
  });
  const createdBooking = createMutation.data;

  useEffect(() => {
    const packageMinimum = packageQuery.data?.minGuestCount;
    if (packageMinimum) form.setValue("guestCount", packageMinimum);
  }, [form, packageQuery.data?.minGuestCount]);

  function submit(values: BookingFormValues) {
    const packageItem = packageQuery.data;
    if (!packageItem) return;
    if (values.guestCount < packageItem.minGuestCount) {
      form.setError("guestCount", {
        message: `This package requires at least ${packageItem.minGuestCount} guests.`,
      });
      return;
    }
    if (
      packageItem.maxGuestCount !== null &&
      values.guestCount > packageItem.maxGuestCount
    ) {
      form.setError("guestCount", {
        message: `This package supports up to ${packageItem.maxGuestCount} guests.`,
      });
      return;
    }

    createMutation.mutate({
      packageId,
      eventType: values.eventType,
      eventDate: new Date(values.eventDate).toISOString(),
      eventLocation: {
        venueName: values.venueName,
        addressLine: values.addressLine,
        city: values.city,
        postalCode: values.postalCode,
        country: values.country,
      },
      guestCount: values.guestCount,
      specialInstructions: values.specialInstructions,
    });
  }

  if (!validPackageId) {
    return (
      <PageContainer className="max-w-reading py-section">
        <ErrorState
          title="Invalid package link"
          description="The package ID in this booking link is not valid."
          action={
            <Link
              href="/packages"
              className={buttonVariants({ variant: "outline" })}
            >
              Browse catering services
            </Link>
          }
        />
      </PageContainer>
    );
  }

  if (sessionPending) {
    return (
      <PageContainer className="py-section max-w-3xl">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="mt-4 h-72 w-full" />
      </PageContainer>
    );
  }

  if (!session) {
    const bookingPath = `/bookings/new?packageId=${encodeURIComponent(packageId)}`;
    return (
      <PageContainer className="max-w-reading py-section">
        <EmptyState
          title="Sign in to request a booking"
          description="Booking requests are available to active CaterPro Customers."
          action={
            <Link
              href={`/login?callbackURL=${encodeURIComponent(bookingPath)}`}
              className={buttonVariants()}
            >
              Sign in
            </Link>
          }
        />
      </PageContainer>
    );
  }

  if (userQuery.isPending) {
    return (
      <PageContainer className="py-section max-w-3xl">
        <p role="status" className="text-muted-foreground">
          Verifying customer access…
        </p>
        <Skeleton className="mt-5 h-72 w-full" />
      </PageContainer>
    );
  }

  if (userQuery.isError) {
    return (
      <PageContainer className="max-w-reading py-section">
        <ErrorState
          title="We could not verify your account"
          description={userQuery.error.message}
        />
      </PageContainer>
    );
  }

  if (
    userQuery.data.role !== "customer" ||
    userQuery.data.status !== "active"
  ) {
    return (
      <PageContainer className="max-w-reading py-section">
        <EmptyState
          title="Customer access required"
          description="Only active Customer accounts can submit a booking request."
          action={
            <Link
              href="/packages"
              className={buttonVariants({ variant: "outline" })}
            >
              Return to packages
            </Link>
          }
        />
      </PageContainer>
    );
  }

  if (packageQuery.isPending) {
    return (
      <PageContainer className="py-section max-w-3xl">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="mt-4 h-72 w-full" />
      </PageContainer>
    );
  }

  if (packageQuery.isError) {
    return (
      <PageContainer className="max-w-reading py-section">
        <ErrorState
          title="Package unavailable"
          description={packageQuery.error.message}
          action={
            <Link
              href="/packages"
              className={buttonVariants({ variant: "outline" })}
            >
              Browse catering services
            </Link>
          }
        />
      </PageContainer>
    );
  }

  const packageItem = packageQuery.data;
  const estimatedTotal =
    typeof guestCount === "number"
      ? estimateTotal(packageItem.pricePerPerson, guestCount)
      : null;

  if (createdBooking) {
    return (
      <PageContainer className="py-section max-w-2xl">
        <section className="border-border bg-card rounded-card border p-6 sm:p-9">
          <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
            Request received
          </p>
          <h1 className="font-display mt-3 text-3xl tracking-tight sm:text-4xl">
            Your booking request is in.
          </h1>
          <p className="text-muted-foreground mt-3 text-sm leading-6">
            The catering partner must review and accept this request. Your event
            date is not reserved until the booking is confirmed.
          </p>
          <dl className="border-border mt-6 space-y-3 border-y py-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Package</dt>
              <dd className="text-right font-medium">
                {createdBooking.packageSnapshot.name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Server-confirmed total</dt>
              <dd className="text-right font-semibold">
                {formatBdt(createdBooking.totalAmount)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Status</dt>
              <dd>{createdBooking.bookingStatus}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/dashboard/customer/bookings/${createdBooking.id}`}
              className={buttonVariants()}
            >
              View booking
            </Link>
            <Link
              href="/dashboard/customer/bookings"
              className={buttonVariants({ variant: "outline" })}
            >
              My bookings
            </Link>
          </div>
        </section>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="py-section max-w-4xl">
      <div className="mb-8">
        <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
          Booking request
        </p>
        <h1 className="font-display mt-3 text-4xl leading-tight tracking-tight sm:text-5xl">
          Tell us about your event.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-6">
          Your request starts as Pending. The partner will confirm whether they
          can accept it; submitting this form does not reserve the date.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <form
          className="border-border bg-card rounded-card space-y-5 border p-5 sm:p-7"
          onSubmit={form.handleSubmit(submit)}
          noValidate
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="booking-event-type"
              label="Event type"
              error={form.formState.errors.eventType?.message}
            >
              <Input
                id="booking-event-type"
                {...form.register("eventType")}
                aria-invalid={Boolean(form.formState.errors.eventType)}
              />
            </FormField>
            <FormField
              id="booking-event-date"
              label="Event date and time"
              error={form.formState.errors.eventDate?.message}
            >
              <Input
                id="booking-event-date"
                type="datetime-local"
                min={localDateTimeMinimum()}
                {...form.register("eventDate")}
                aria-invalid={Boolean(form.formState.errors.eventDate)}
              />
            </FormField>
            <FormField
              id="booking-venue"
              label="Venue name"
              error={form.formState.errors.venueName?.message}
            >
              <Input
                id="booking-venue"
                autoComplete="organization"
                {...form.register("venueName")}
                aria-invalid={Boolean(form.formState.errors.venueName)}
              />
            </FormField>
            <FormField
              id="booking-guest-count"
              label="Guest count"
              description={`Minimum ${packageItem.minGuestCount} guests${packageItem.maxGuestCount ? ` · Maximum ${packageItem.maxGuestCount}` : ""}`}
              error={form.formState.errors.guestCount?.message}
            >
              <Input
                id="booking-guest-count"
                type="number"
                min={packageItem.minGuestCount}
                max={packageItem.maxGuestCount ?? undefined}
                step={1}
                {...form.register("guestCount", { valueAsNumber: true })}
                aria-invalid={Boolean(form.formState.errors.guestCount)}
              />
            </FormField>
          </div>

          <FormField
            id="booking-address"
            label="Street address"
            error={form.formState.errors.addressLine?.message}
          >
            <Input
              id="booking-address"
              autoComplete="street-address"
              {...form.register("addressLine")}
              aria-invalid={Boolean(form.formState.errors.addressLine)}
            />
          </FormField>

          <div className="grid gap-5 sm:grid-cols-3">
            <FormField
              id="booking-city"
              label="City"
              error={form.formState.errors.city?.message}
            >
              <Input
                id="booking-city"
                autoComplete="address-level2"
                {...form.register("city")}
                aria-invalid={Boolean(form.formState.errors.city)}
              />
            </FormField>
            <FormField
              id="booking-postal-code"
              label="Postal code"
              error={form.formState.errors.postalCode?.message}
            >
              <Input
                id="booking-postal-code"
                autoComplete="postal-code"
                {...form.register("postalCode")}
                aria-invalid={Boolean(form.formState.errors.postalCode)}
              />
            </FormField>
            <FormField
              id="booking-country"
              label="Country"
              error={form.formState.errors.country?.message}
            >
              <Input
                id="booking-country"
                autoComplete="country-name"
                {...form.register("country")}
                aria-invalid={Boolean(form.formState.errors.country)}
              />
            </FormField>
          </div>

          <FormField
            id="booking-instructions"
            label="Special instructions"
            description="Optional. Do not include payment details."
            error={form.formState.errors.specialInstructions?.message}
          >
            <Textarea
              id="booking-instructions"
              rows={4}
              {...form.register("specialInstructions")}
              aria-invalid={Boolean(form.formState.errors.specialInstructions)}
            />
          </FormField>

          {createMutation.isError && (
            <ErrorState
              title="Booking request was not submitted"
              description={createMutation.error.message}
            />
          )}

          <Button
            type="submit"
            disabled={form.formState.isSubmitting || createMutation.isPending}
          >
            {createMutation.isPending
              ? "Submitting request…"
              : "Submit booking request"}
          </Button>
        </form>

        <aside className="border-border bg-muted/50 rounded-card border p-5">
          <p className="text-brand-forest text-xs font-semibold tracking-[0.16em] uppercase">
            Package summary
          </p>
          <h2 className="font-display mt-3 text-2xl tracking-tight">
            {packageItem.name}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm leading-6">
            {packageItem.category?.name ?? "Catering package"}
          </p>
          <div className="border-border mt-5 border-t pt-4">
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Price per person</span>
              <span className="font-medium">
                {formatBdt(packageItem.pricePerPerson)}
              </span>
            </div>
            <div className="mt-3 flex justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Guest count</span>
              <span className="font-medium">
                {Number.isFinite(guestCount) ? guestCount : "—"}
              </span>
            </div>
            <div className="border-border mt-4 border-t pt-4">
              <p className="text-muted-foreground text-xs">
                Informational estimate
              </p>
              <p className="mt-1 text-xl font-semibold">
                {estimatedTotal ?? "—"}
              </p>
              <p className="text-muted-foreground mt-2 text-xs leading-5">
                The server calculates the final amount using the current package
                price and guest count.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}
