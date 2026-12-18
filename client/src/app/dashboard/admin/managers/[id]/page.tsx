import { AdminUserDetail } from "@/features/admin-dashboard/admin-user-detail";

export default async function AdminManagerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminUserDetail userId={id} expectedRole="manager" />;
}
