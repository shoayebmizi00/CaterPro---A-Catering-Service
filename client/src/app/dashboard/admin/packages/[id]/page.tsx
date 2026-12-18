import { AdminPackageDetail } from "@/features/admin-dashboard/admin-package-detail";

export default async function AdminPackageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminPackageDetail packageId={id} />;
}
