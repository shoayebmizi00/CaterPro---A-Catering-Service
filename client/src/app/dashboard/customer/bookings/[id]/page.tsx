import { CustomerBookingDetail } from "@/features/bookings/customer-booking-detail";

interface CustomerBookingPageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerBookingPage({
  params,
}: CustomerBookingPageProps) {
  const { id } = await params;
  return <CustomerBookingDetail bookingId={id} />;
}
