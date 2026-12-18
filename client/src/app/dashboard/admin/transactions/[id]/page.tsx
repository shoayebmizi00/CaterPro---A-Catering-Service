import { AdminTransactionDetail } from "@/features/admin-dashboard/admin-transaction-detail";

export default async function AdminTransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminTransactionDetail paymentId={id} />;
}
