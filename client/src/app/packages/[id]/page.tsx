import type { Metadata } from "next";
import { PackageDetail } from "@/features/public-catalog/package-detail";

type PackagePageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PackagePageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Catering package",
    description:
      "Review the package menu, guest requirements, and per-person price.",
    alternates: {
      canonical: `/packages/${encodeURIComponent(id)}`,
    },
    openGraph: {
      title: "Catering package | CaterPro",
      description:
        "Review the package menu, guest requirements, and per-person price.",
    },
  };
}

export default async function PackagePage({ params }: PackagePageProps) {
  const { id } = await params;
  return <PackageDetail packageId={id} />;
}
