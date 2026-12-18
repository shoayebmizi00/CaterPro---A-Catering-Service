import { apiRequest } from "@/lib/api-client";

export interface AiRecommendation {
  packageId: string;
  name: string;
  description: string;
  categoryName: string;
  pricePerPerson: string;
  minimumGuestCount: number;
  estimatedTotal: string | null;
  fitsGuestMinimum: boolean;
  fitsBudget: boolean;
  menuItems: Array<{
    name: string;
    description: string;
    category: string;
  }>;
  images: string[];
  reason: string;
  suggestedMenuItems: string[];
}

export interface AiRecommendationResponse {
  answer: string;
  recommendations: AiRecommendation[];
  requirements: {
    eventType: string | null;
    guestCount: number | null;
    budget: string | null;
    preferences: string[];
    menuPreferences: string[];
  };
  missingRequirements: string[];
}

export function askCaterProAssistant(input: {
  message: string;
  context?: {
    eventType?: string;
    guestCount?: number;
    budget?: string;
    preferences?: string[];
    menuPreferences?: string[];
  };
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}) {
  return apiRequest<AiRecommendationResponse>("/ai/recommendations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
