import type { Metadata } from "next";
import { DesignSystemPreview } from "@/components/design-system/preview";

export const metadata: Metadata = {
  title: "Design system",
  description: "CaterPro's visual identity and reusable interface foundations.",
};

export default function DesignSystemPage() {
  return <DesignSystemPreview />;
}
