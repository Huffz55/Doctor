const SPECIALTY_PHOTOS_BY_SLUG: Record<string, string> = {
  dermatologiya: '/images/showcase/dermoscopy-consultation.jpg',
  trixologiya: '/images/showcase/trichology-hair.jpg',
  venerologiya: '/media/pilot/guide-psoriasis.jpg',
  dermatocerrahiyye: '/images/showcase/dermatology-macro.jpg',
  'lazer-dermatologiyasi': '/media/pilot/device-laser-co2.jpg',
  kosmetologiya: '/images/showcase/acne-skincare.jpg',
};

const FALLBACK_PHOTOS = [
  '/images/showcase/dermoscopy-consultation.jpg',
  '/images/showcase/trichology-hair.jpg',
  '/media/pilot/guide-psoriasis.jpg',
  '/images/showcase/dermatology-macro.jpg',
  '/media/pilot/device-laser-co2.jpg',
  '/images/showcase/acne-skincare.jpg',
];

export function resolveSpecialtyPhotoBySlug(slug: string, index = 0): string {
  const bySlug = SPECIALTY_PHOTOS_BY_SLUG[slug];
  if (bySlug) return bySlug;
  return (
    FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length] ?? '/images/showcase/aesthetic-clinic-suite.jpg'
  );
}
