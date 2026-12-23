import { PackageForm } from "@/features/manager-packages/package-form";

export default async function AdminPackageEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PackageForm mode="edit" scope="admin" packageId={id} />;
}
