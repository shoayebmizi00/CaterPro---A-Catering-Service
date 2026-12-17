import { ManagerBookingDetail } from "@/features/bookings/manager-booking-detail";

interface ManagerBookingPageProps {
  params: Promise<{ id: string }>;
}

export default async function ManagerBookingPage({
  params,
}: ManagerBookingPageProps) {
  const { id } = await params;
  return <ManagerBookingDetail bookingId={id} />;
}
