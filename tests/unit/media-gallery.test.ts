import { randomBytes, randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GET as getClinicianMedia,
  POST as postClinicianMedia,
} from '@/app/api/clinician/media/route';
import {
  DELETE as deleteClinicianMedia,
  PATCH as patchClinicianMedia,
} from '@/app/api/clinician/media/[id]/route';
import {
  CLINICIAN_SESSION_COOKIE,
  createClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { CLINIC_MEDIA_CACHE_TAG, getPublishedClinicMedia } from '@/lib/cache/public-read-cache';
import type { DrizzleDb } from '@/lib/db/client';
import { resetServerEnvCache } from '@/lib/env';
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
  isInstagramVideoUrl,
  isLocalMp4VideoUrl,
  isValidClinicVideoUrl,
} from '@/lib/media/video-url';
import {
  CreateClinicMediaSchema,
  createClinicianMediaItem,
  isValidLocalGalleryImagePath,
} from '@/modules/clinician/media-manager';

const TEST_HMAC_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_AES_KEY = randomBytes(32).toString('base64');

const VALID_PNG_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const FAKE_PDF_BASE64 = `data:application/pdf;base64,${Buffer.from('%PDF-1.7\n%test').toString('base64')}`;

describe('Clinic Media Gallery & Video Reels', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
    vi.restoreAllMocks();
  });

  function setupTestEnv() {
    process.env.DATABASE_URL = 'postgresql://clinic_app:pw@localhost:5439/clinic_parviz';
    process.env.CLINIC_ENCRYPTION_KEY = TEST_AES_KEY;
    process.env.CLINIC_HMAC_SECRET = TEST_HMAC_SECRET;
    process.env.APP_URL = 'http://localhost:3000';
    resetServerEnvCache();
  }

  describe('Doctor-only RBAC on /api/clinician/media endpoints', () => {
    it('blocks coordinator sessions with 403 and unauthenticated requests with 401', async () => {
      setupTestEnv();
      const { token: coordToken } = createClinicianSessionToken({
        role: 'coordinator',
        hmacSecret: TEST_HMAC_SECRET,
      });

      const unauthGet = await getClinicianMedia(
        new Request('http://localhost:3000/api/clinician/media')
      );
      expect(unauthGet.status).toBe(401);

      const coordHeaders = {
        cookie: `${CLINICIAN_SESSION_COOKIE}=${coordToken}`,
        'content-type': 'application/json',
      };

      const coordGet = await getClinicianMedia(
        new Request('http://localhost:3000/api/clinician/media', { headers: coordHeaders })
      );
      expect(coordGet.status).toBe(403);

      const coordPost = await postClinicianMedia(
        new Request('http://localhost:3000/api/clinician/media', {
          method: 'POST',
          headers: coordHeaders,
          body: JSON.stringify({}),
        })
      );
      expect(coordPost.status).toBe(403);

      const fakeId = randomUUID();
      const coordPatch = await patchClinicianMedia(
        new Request(`http://localhost:3000/api/clinician/media/${fakeId}`, {
          method: 'PATCH',
          headers: coordHeaders,
          body: JSON.stringify({ isPublished: false }),
        }),
        { params: Promise.resolve({ id: fakeId }) }
      );
      expect(coordPatch.status).toBe(403);

      const coordDelete = await deleteClinicianMedia(
        new Request(`http://localhost:3000/api/clinician/media/${fakeId}`, {
          method: 'DELETE',
          headers: coordHeaders,
        }),
        { params: Promise.resolve({ id: fakeId }) }
      );
      expect(coordDelete.status).toBe(403);
    });
  });

  describe('Media & Video URL Validation', () => {
    it('validates local gallery image paths strictly against traversal and external URLs', () => {
      expect(isValidLocalGalleryImagePath('/images/showcase/clinic-reception.jpg')).toBe(true);
      expect(isValidLocalGalleryImagePath('/media/pilot/doctor-portrait.jpg')).toBe(true);
      expect(isValidLocalGalleryImagePath('/images/showcase/../secret.jpg')).toBe(false);
      expect(isValidLocalGalleryImagePath('https://evil.example/photo.jpg')).toBe(false);
      expect(isValidLocalGalleryImagePath('/images/showcase/vector.svg')).toBe(false);
    });

    it('extracts YouTube IDs and validates Instagram / local MP4 video URLs safely', () => {
      expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
        'dQw4w9WgXcQ'
      );
      expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
      expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
        'dQw4w9WgXcQ'
      );
      expect(buildYouTubeNoCookieEmbedUrl('dQw4w9WgXcQ')).toBe(
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1'
      );

      expect(isInstagramVideoUrl('https://www.instagram.com/reel/CxYz12345/')).toBe(true);
      expect(isInstagramVideoUrl('http://www.instagram.com/reel/CxYz12345/')).toBe(false);
      expect(isLocalMp4VideoUrl('/media/reels/dermoscopy.mp4')).toBe(true);
      expect(isLocalMp4VideoUrl('/media/../secret.mp4')).toBe(false);

      expect(isValidClinicVideoUrl('https://www.instagram.com/reel/CxYz12345/')).toBe(true);
      expect(isValidClinicVideoUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
      expect(isValidClinicVideoUrl('javascript:alert(1)')).toBe(false);
      expect(isValidClinicVideoUrl('https://malicious.example/video.mp4')).toBe(false);
    });

    it('enforces CreateClinicMediaSchema rules for photos and video reels', () => {
      const validPhoto = CreateClinicMediaSchema.safeParse({
        mediaType: 'photo',
        category: 'hospital',
        titleAz: 'Klinika qəbul otağı',
        localImagePath: '/images/showcase/clinic-reception.jpg',
      });
      expect(validPhoto.success).toBe(true);

      const reelWithoutVideo = CreateClinicMediaSchema.safeParse({
        mediaType: 'video_reel',
        category: 'education',
        titleAz: 'Akne müalicəsi',
        localImagePath: '/media/pilot/guide-acne.jpg',
      });
      expect(reelWithoutVideo.success).toBe(false);

      const validReel = CreateClinicMediaSchema.safeParse({
        mediaType: 'video_reel',
        category: 'education',
        titleAz: 'Akne müalicəsi',
        localImagePath: '/media/pilot/guide-acne.jpg',
        videoUrl: 'https://www.instagram.com/reel/ABC123/',
        durationLabel: '0:45',
      });
      expect(validReel.success).toBe(true);

      const badDuration = CreateClinicMediaSchema.safeParse({
        mediaType: 'video_reel',
        category: 'education',
        titleAz: 'Akne müalicəsi',
        localImagePath: '/media/pilot/guide-acne.jpg',
        videoUrl: 'https://www.instagram.com/reel/ABC123/',
        durationLabel: '45sec',
      });
      expect(badDuration.success).toBe(false);
    });

    it('rejects PDF uploads in gallery media creation via magic-byte inspection', async () => {
      const mockDb = {} as DrizzleDb;
      await expect(
        createClinicianMediaItem(
          {
            mediaType: 'photo',
            category: 'hospital',
            titleAz: 'PDF test',
            imageUpload: { dataBase64: FAKE_PDF_BASE64, mimeType: 'application/pdf' },
          },
          mockDb
        )
      ).rejects.toThrow(/JPEG, PNG|WebP/i);
    });

    it('accepts valid PNG magic bytes and stores them in caseMediaAssets', async () => {
      const insertedAssetId = randomUUID();
      const insertedItemId = randomUUID();
      const now = new Date();

      const insertMock = vi
        .fn()
        .mockReturnValueOnce({
          values: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ id: insertedAssetId }]),
          }),
        })
        .mockReturnValueOnce({
          values: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([
              {
                id: insertedItemId,
                mediaType: 'photo',
                category: 'doctor',
                titleAz: 'Yeni həkim fotosu',
                titleRu: 'Yeni həkim fotosu',
                titleEn: 'Yeni həkim fotosu',
                captionAz: '',
                captionRu: '',
                captionEn: '',
                mediaAssetId: insertedAssetId,
                localImagePath: null,
                videoUrl: null,
                durationLabel: null,
                displayOrder: 0,
                isPublished: true,
                createdAt: now,
              },
            ]),
          }),
        });

      const mockDb = { insert: insertMock } as unknown as DrizzleDb;

      const created = await createClinicianMediaItem(
        {
          mediaType: 'photo',
          category: 'doctor',
          titleAz: 'Yeni həkim fotosu',
          imageUpload: { dataBase64: VALID_PNG_BASE64, mimeType: 'image/png' },
        },
        mockDb
      );

      expect(created.id).toBe(insertedItemId);
      expect(created.imageUrl).toBe(`/api/media/gallery/${insertedAssetId}`);
    });
  });

  describe('Cached Public Gallery Query', () => {
    it('exports clinic-media cache tag and resolves uploaded vs local gallery image URLs', async () => {
      expect(CLINIC_MEDIA_CACHE_TAG).toBe('clinic-media');

      const assetId = randomUUID();
      const now = new Date();
      const rows = [
        {
          id: randomUUID(),
          mediaType: 'photo' as const,
          category: 'hospital' as const,
          titleAz: 'Klinika fotosu',
          titleRu: '',
          titleEn: '',
          captionAz: 'Təsvir',
          captionRu: '',
          captionEn: '',
          mediaAssetId: assetId,
          localImagePath: null,
          videoUrl: null,
          durationLabel: null,
          displayOrder: 1,
          isPublished: true,
          createdAt: now,
        },
        {
          id: randomUUID(),
          mediaType: 'video_reel' as const,
          category: 'education' as const,
          titleAz: 'Akne bələdçisi',
          titleRu: 'Гид по акне',
          titleEn: 'Acne guide',
          captionAz: 'Qısa izah',
          captionRu: 'Краткое описание',
          captionEn: 'Short summary',
          mediaAssetId: null,
          localImagePath: '/media/pilot/guide-acne.jpg',
          videoUrl: 'https://www.instagram.com/dermatoloq_dr.parvizdadashov/',
          durationLabel: '0:45',
          displayOrder: 2,
          isPublished: true,
          createdAt: now,
        },
      ];

      const mockDb = {
        select: vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockResolvedValue(rows),
            }),
          }),
        }),
      } as unknown as DrizzleDb;

      const result = await getPublishedClinicMedia({ db: mockDb });
      expect(result).toHaveLength(2);
      expect(result[0]?.imageUrl).toBe(`/api/media/gallery/${assetId}`);
      expect(result[0]?.titleEn).toBe('Klinika fotosu');
      expect(result[1]?.imageUrl).toBe('/media/pilot/guide-acne.jpg');
      expect(result[1]?.titleEn).toBe('Acne guide');
    });
  });
});
