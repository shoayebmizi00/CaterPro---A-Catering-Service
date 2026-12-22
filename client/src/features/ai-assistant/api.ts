import { apiRequest } from "@/lib/api-client";

export interface AiMenuCategoryItem {
  name: string;
  description: string;
  category: string;
  isVegetarian?: boolean;
  isIncluded?: boolean;
}

export interface AiRecommendation {
  packageId: string;
  name: string;
  description: string;
  categoryName: string;
  currency?: string;
  pricePerPerson: string;
  minimumGuestCount: number;
  maxGuestCount?: number | null;
  estimatedTotal: string | null;
  fitsGuestMinimum: boolean;
  fitsGuestMaximum?: boolean;
  fitsBudget: boolean;
  menuItems: AiMenuCategoryItem[];
  images: string[];
  reason: string;
  suggestedMenuItems: string[];
}

export interface AiExcludedPackage {
  packageId: string;
  name: string;
  categoryName: string;
  pricePerPerson: string;
  minimumGuestCount: number;
  maxGuestCount: number | null;
  estimatedTotal: string | null;
  fitsBudget: boolean;
  fitsGuestMinimum: boolean;
  fitsGuestMaximum: boolean;
  reason: string;
}

export interface AiRequirements {
  eventType: string | null;
  guestCount: number | null;
  budget: string | null;
  budgetPerPerson?: string | null;
  preferences: string[];
  menuPreferences: string[];
}

export interface AiActionLink {
  label: string;
  href: string;
}

export type AiIntent =
  | "recommendation"
  | "package_browse"
  | "policy"
  | "general_catering"
  | "greeting"
  | "thanks"
  | "capabilities"
  | "action_request"
  | "out_of_scope";

export interface AiRecommendationResponse {
  intent?: AiIntent;
  answer: string;
  recommendations: AiRecommendation[];
  excludedPackages?: AiExcludedPackage[];
  requirements: AiRequirements;
  missingRequirements: string[];
  actions?: AiActionLink[];
  suggestedPrompts?: string[];
}

export interface AiAssistantContext {
  eventType?: string;
  guestCount?: number;
  budget?: string;
  budgetPerPerson?: string;
  preferences?: string[];
  menuPreferences?: string[];
}

export function askCaterProAssistant(input: {
  message: string;
  context?: AiAssistantContext;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}) {
  return apiRequest<AiRecommendationResponse>("/ai/recommendations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
