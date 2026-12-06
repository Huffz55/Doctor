import type { Locale } from '@/lib/db/types';

export interface FaqDTO {
  question: string;
  answer: string;
}

export interface SpecialtySummaryDTO {
  id: string;
  slug: string;
  title: string;
  shortSummary: string;
  heroImageUrl: string | null;
  iconKey: string;
  intakeSchemaSlug: string;
}

export interface ConditionProcedureDTO {
  id: string;
  slug: string;
  kind: 'condition' | 'procedure';
  specialtySlug: string;
  specialtyTitle: string;
  categoryKey: string;
  title: string;
  summary: string;
  searchKeywords: string[];
  isFeatured: boolean;
}

export interface SpecialtyDetailDTO extends SpecialtySummaryDTO {
  bodyMarkdown: string;
  preparationNotes: string | null;
  faqs: FaqDTO[];
  seoTitle: string;
  seoDescription: string;
  relatedItems: ConditionProcedureDTO[];
  medicalDisclaimer: string;
}

export interface DeviceDTO {
  id: string;
  slug: string;
  name: string;
  manufacturer: string | null;
  category: string;
  summary: string;
  clinicalBenefits: string[];
  imageUrl: string | null;
}

export interface CredentialDTO {
  id: string;
  slug: string;
  kind: 'education' | 'membership' | 'congress' | 'certificate';
  title: string;
  institution: string;
  country: string | null;
  year: number;
  imageUrl: string | null;
  isFeatured: boolean;
}

export interface CareerMilestoneDTO {
  id: string;
  slug: string;
  yearStart: number;
  yearEnd: number | null;
  roleTitle: string;
  organization: string;
  location: string | null;
  description: string | null;
}

export interface ReviewDTO {
  id: string;
  authorDisplayName: string;
  specialtyTitle: string | null;
  rating: number;
  quote: string;
  source: string;
  sourceUrl: string | null;
  reviewedAt: string;
  isVerified: boolean;
}

export interface BeforeAfterCaseDTO {
  id: string;
  slug: string;
  specialtySlug: string;
  specialtyTitle: string;
  title: string;
  clinicalContext: string;
  sessionsCount: number | null;
  beforeImageUrl: string;
  afterImageUrl: string;
  patientConsentDocumented: true;
}

export interface BeforeAfterGalleryDTO {
  enabled: boolean;
  cases: BeforeAfterCaseDTO[];
  medicalDisclaimer: string;
}

export interface ArticleSummaryDTO {
  id: string;
  slug: string;
  specialtySlug: string | null;
  specialtyTitle: string | null;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  readingTimeMinutes: number;
  publishedAt: string | null;
  isFeatured: boolean;
}

export interface ArticleDetailDTO extends ArticleSummaryDTO {
  bodyMarkdown: string;
  seoTitle: string;
  seoDescription: string;
  medicalDisclaimer: string;
}

export interface MediaAppearanceDTO {
  id: string;
  slug: string;
  kind: 'tv_interview' | 'youtube' | 'press';
  title: string;
  outletName: string;
  summary: string | null;
  externalUrl: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  publishedAt: string;
  isFeatured: boolean;
}

export interface RegionalVisitSummaryDTO {
  id: string;
  locationSlug: string;
  city: string;
  locationName: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  notes: string | null;
}

export interface HomeShowcaseDTO {
  locale: Locale;
  specialties: SpecialtySummaryDTO[];
  schedule: {
    enabled: boolean;
    weekdayHours: string;
    saturdayCities: string;
    sundayCities: string;
    upcomingRegionalVisits: RegionalVisitSummaryDTO[];
  };
  devices: {
    enabled: boolean;
    items: DeviceDTO[];
  };
  beforeAfter: {
    enabled: boolean;
    items: BeforeAfterCaseDTO[];
  };
  reviews: {
    enabled: boolean;
    summary: {
      score: number;
      reviewCount: number;
      sourceLabel: string;
      sourceUrl?: string;
    };
    items: ReviewDTO[];
  };
  featuredArticles: ArticleSummaryDTO[];
  faqs: FaqDTO[];
  medicalDisclaimer: string;
}

export interface AboutProfileDTO {
  locale: Locale;
  milestones: CareerMilestoneDTO[];
  credentials: {
    enabled: boolean;
    items: CredentialDTO[];
  };
  directory: ConditionProcedureDTO[];
  medicalDisclaimer: string;
}

export interface GuidesAndMediaDTO {
  locale: Locale;
  articles: ArticleSummaryDTO[];
  mediaAppearances: MediaAppearanceDTO[];
  medicalDisclaimer: string;
}

export interface GlobalSearchIndexDTO {
  specialties: Array<{
    slug: string;
    title: string;
    summary: string;
  }>;
  articles: Array<{
    slug: string;
    title: string;
    excerpt: string;
  }>;
  conditions: Array<{
    slug: string;
    specialtySlug: string;
    title: string;
    summary: string;
    keywords: string[];
  }>;
  faqs: Array<{
    slug: string;
    question: string;
    answer: string;
  }>;
  locations: Array<{
    slug: string;
    city: string;
    name: string;
    hoursLabel: string;
    kind: 'primary_clinic' | 'regional_clinic' | 'online';
  }>;
}
