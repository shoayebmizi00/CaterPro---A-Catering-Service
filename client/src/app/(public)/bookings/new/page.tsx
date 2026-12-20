import { Suspense } from "react";
import { BookingForm } from "@/features/bookings/booking-form";

interface NewBookingPageProps {
  searchParams: Promise<{ packageId?: string }>;
}

async function NewBookingPageContent({ searchParams }: NewBookingPageProps) {
  const { packageId = "" } = await searchParams;
  return <BookingForm packageId={packageId} />;
}

export default function NewBookingPage({ searchParams }: NewBookingPageProps) {
  return (
    <Suspense
      fallback={
        <p
          className="text-muted-foreground px-5 py-12 text-center text-sm"
          role="status"
        >
          Loading booking form…
        </p>
      }
    >
      <NewBookingPageContent searchParams={searchParams} />
    </Suspense>
  );
}
