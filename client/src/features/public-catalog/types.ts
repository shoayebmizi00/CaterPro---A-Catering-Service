export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: {
    url: string;
  } | null;
  icon: string | null;
}

export interface PublicPackage {
  id: string;
  name: string;
  slug: string;
  description: string;
  images: Array<{
    url: string;
    width?: number;
    height?: number;
    sortOrder?: number;
  }>;
  pricePerPerson: string;
  currency: string;
  minGuestCount: number;
  maxGuestCount: number | null;
  isFeatured: boolean;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPackageDetail extends PublicPackage {
  menuItems: Array<{
    name: string;
    description: string;
    category: string;
    isVegetarian: boolean;
    isIncluded: boolean;
    image: {
      url: string;
      width?: number;
      height?: number;
    } | null;
  }>;
  manager: {
    name: string;
    image: string | null;
    businessProfile: {
      name: string;
      description: string;
      imageUrl: string | null;
    } | null;
  } | null;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}
