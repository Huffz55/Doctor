const SPECIALTY_PHOTOS_BY_SLUG: Record<string, string> = {
  dermatologiya: '/images/dr-parviz/doctor-desk-consult.jpg',
  trixologiya: '/images/showcase/trichology-hair.jpg',
  venerologiya: '/images/showcase/clinic-room-real.jpg',
  dermatocerrahiyye: '/media/pilot/device-dermoscopy.jpg',
  'lazer-dermatologiyasi': '/images/dr-parviz/doctor-thulium-laser.jpg',
  kosmetologiya: '/images/dr-parviz/doctor-morpheus8.jpg',
};

const FALLBACK_PHOTOS = [
  '/images/dr-parviz/doctor-desk-consult.jpg',
  '/images/showcase/trichology-hair.jpg',
  '/images/showcase/clinic-room-real.jpg',
  '/media/pilot/device-dermoscopy.jpg',
  '/images/dr-parviz/doctor-thulium-laser.jpg',
  '/images/dr-parviz/doctor-morpheus8.jpg',
];

export function resolveSpecialtyPhotoBySlug(slug: string, index = 0): string {
  const bySlug = SPECIALTY_PHOTOS_BY_SLUG[slug];
  if (bySlug) return bySlug;
  return FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length] ?? '/images/showcase/clinic-room-real.jpg';
}
