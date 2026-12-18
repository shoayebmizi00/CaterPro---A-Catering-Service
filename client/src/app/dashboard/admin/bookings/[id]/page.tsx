import { AdminBookingDetail } from "@/features/admin-dashboard/admin-booking-detail";

export default async function AdminBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminBookingDetail bookingId={id} />;
}
