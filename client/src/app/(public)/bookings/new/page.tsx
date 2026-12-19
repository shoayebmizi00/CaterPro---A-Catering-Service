import { BookingForm } from "@/features/bookings/booking-form";

interface NewBookingPageProps {
  searchParams: Promise<{ packageId?: string }>;
}

export default async function NewBookingPage({
  searchParams,
}: NewBookingPageProps) {
  const { packageId = "" } = await searchParams;
  return <BookingForm packageId={packageId} />;
}
