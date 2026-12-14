#!/usr/bin/env node
/**
 * Optimizes all local photography inside public/images/ and public/media/
 * so every asset serves instantaneously (< 100ms) without runtime CPU transcoding.
 *
 * Budgets:
 *   - Hero / full-bleed backgrounds: max 1600px wide, <= 160 KB
 *   - Cards, portraits, before/after, guides, gallery, posters: max 900px wide, <= 90 KB
 *
 * Also supports `npm run media:sync`: drop updated clinic files into
 * public/images/dr-parviz/ (see README.txt) and run `npm run media:sync`.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SCAN_DIRS = [path.join(ROOT, 'public', 'images'), path.join(ROOT, 'public', 'media')];

const HERO_FILENAMES = new Set([
  'hero-backdrop.jpg',
  'hero-bg-poster.jpg',
  'aesthetic-clinic-suite.jpg',
]);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('_')) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(fullPath));
    } else if (IMAGE_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(fullPath);
    }
  }
  return out;
}

async function optimizeImage(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const base = path.basename(filePath).toLowerCase();
  const ext = path.extname(filePath).toLowerCase();

  const isHero = HERO_FILENAMES.has(base);
  const maxWidth = isHero ? 1600 : 900;
  const maxBytes = (isHero ? 160 : 90) * 1024;

  const originalBuf = fs.readFileSync(filePath);
  const originalMeta = await sharp(originalBuf).metadata();
  const needsResize = (originalMeta.width ?? 0) > maxWidth;
  const needsCompress = originalBuf.length > maxBytes;

  if (!needsResize && !needsCompress) {
    return {
      rel,
      beforeKb: Math.round(originalBuf.length / 1024),
      afterKb: Math.round(originalBuf.length / 1024),
      width: originalMeta.width ?? 0,
      height: originalMeta.height ?? 0,
      changed: false,
      maxKb: Math.round(maxBytes / 1024),
    };
  }

  let targetWidth = Math.min(originalMeta.width ?? maxWidth, maxWidth);
  let bestBuf = null;

  for (let pass = 0; pass < 3; pass++) {
    const pipeline = sharp(originalBuf)
      .rotate()
      .resize({ width: targetWidth, withoutEnlargement: true });

    let quality = 82;
    while (quality >= 48) {
      let candidate;
      if (ext === '.webp') {
        candidate = await pipeline.clone().webp({ quality, effort: 5 }).toBuffer();
      } else if (ext === '.png') {
        candidate = await pipeline
          .clone()
          .png({ compressionLevel: 9, palette: true, quality })
          .toBuffer();
      } else {
        candidate = await pipeline
          .clone()
          .jpeg({ quality, progressive: true, mozjpeg: true })
          .toBuffer();
      }

      bestBuf = candidate;
      if (candidate.length <= maxBytes) break;
      quality -= 6;
    }

    if (bestBuf && bestBuf.length <= maxBytes) break;
    targetWidth = Math.round(targetWidth * 0.85);
  }

  if (!bestBuf) {
    throw new Error(`Failed to optimize ${rel}`);
  }

  fs.writeFileSync(filePath, bestBuf);
  const finalMeta = await sharp(bestBuf).metadata();
  return {
    rel,
    beforeKb: Math.round(originalBuf.length / 1024),
    afterKb: Math.round(bestBuf.length / 1024),
    width: finalMeta.width ?? 0,
    height: finalMeta.height ?? 0,
    changed: true,
    maxKb: Math.round(maxBytes / 1024),
  };
}

async function findNewestDropIn(basePathNoExt) {
  let newest = null;
  for (const ext of IMAGE_EXTS) {
    const candidate = `${basePathNoExt}${ext}`;
    if (!fs.existsSync(candidate)) continue;
    const stat = fs.statSync(candidate);
    if (!newest || stat.mtimeMs > newest.mtimeMs) {
      newest = { filePath: candidate, ext, mtimeMs: stat.mtimeMs };
    }
  }
  return newest;
}

async function normalizeToJpeg(sourcePath, targetJpgPath) {
  if (path.resolve(sourcePath) === path.resolve(targetJpgPath)) return;
  const ext = path.extname(sourcePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') {
    fs.copyFileSync(sourcePath, targetJpgPath);
  } else {
    const buf = await sharp(fs.readFileSync(sourcePath))
      .rotate()
      .jpeg({ quality: 88, progressive: true, mozjpeg: true })
      .toBuffer();
    fs.writeFileSync(targetJpgPath, buf);
  }
}

async function syncDoctorPortrait() {
  const heroBase = path.join(ROOT, 'public', 'images', 'dr-parviz', 'doctor-hero');
  const portraitBase = path.join(ROOT, 'public', 'media', 'pilot', 'doctor-portrait');
  const heroJpg = `${heroBase}.jpg`;
  const portraitJpg = `${portraitBase}.jpg`;

  const newestHero = await findNewestDropIn(heroBase);
  const newestPortrait = await findNewestDropIn(portraitBase);

  if (!newestHero && !newestPortrait) return;

  // Pick whichever file was updated most recently so media:sync never overwrites
  // a newer doctor-portrait.* with an older doctor-hero.* (or vice versa).
  const winner =
    newestHero && (!newestPortrait || newestHero.mtimeMs >= newestPortrait.mtimeMs)
      ? { side: 'hero', ...newestHero }
      : { side: 'portrait', ...newestPortrait };

  const heroMtime = fs.existsSync(heroJpg) ? fs.statSync(heroJpg).mtimeMs : 0;
  const portraitMtime = fs.existsSync(portraitJpg) ? fs.statSync(portraitJpg).mtimeMs : 0;
  const bothSyncedJpg =
    winner.ext === '.jpg' &&
    fs.existsSync(heroJpg) &&
    fs.existsSync(portraitJpg) &&
    Math.abs(heroMtime - portraitMtime) < 1000 &&
    fs.statSync(heroJpg).size === fs.statSync(portraitJpg).size;

  if (!bothSyncedJpg) {
    await normalizeToJpeg(winner.filePath, heroJpg);
    await normalizeToJpeg(heroJpg, portraitJpg);
    const syncedTime = new Date(Math.max(Date.now(), winner.mtimeMs));
    fs.utimesSync(heroJpg, syncedTime, syncedTime);
    fs.utimesSync(portraitJpg, syncedTime, syncedTime);
    console.log(
      `[media:sync] Synced newest portrait (${path.relative(ROOT, winner.filePath).replace(/\\/g, '/')}) -> doctor-hero.jpg & doctor-portrait.jpg`
    );
  }

  // Remove alternate-extension drop-in files (.jpeg/.png/.webp) after normalizing to .jpg
  for (const base of [heroBase, portraitBase]) {
    for (const ext of ['.jpeg', '.png', '.webp']) {
      const alt = `${base}${ext}`;
      if (fs.existsSync(alt)) {
        fs.rmSync(alt, { force: true });
        console.log(
          `[media:sync] Removed normalized drop-in ${path.relative(ROOT, alt).replace(/\\/g, '/')}`
        );
      }
    }
  }
}

function syncPublicToStandalone() {
  const standaloneDir = path.join(ROOT, '.next', 'standalone');
  if (!fs.existsSync(standaloneDir)) return;
  const srcPublic = path.join(ROOT, 'public');
  const dstPublic = path.join(standaloneDir, 'public');
  fs.rmSync(dstPublic, { recursive: true, force: true });
  fs.cpSync(srcPublic, dstPublic, { recursive: true });
  console.log('[media:sync] Mirrored public/ -> .next/standalone/public/');
}

async function main() {
  await syncDoctorPortrait();

  const files = SCAN_DIRS.flatMap((d) => walk(d)).sort();
  let totalBefore = 0;
  let totalAfter = 0;
  let overBudget = 0;

  for (const file of files) {
    const res = await optimizeImage(file);
    totalBefore += res.beforeKb;
    totalAfter += res.afterKb;
    const status = res.afterKb <= res.maxKb ? 'OK' : 'OVER';
    if (status === 'OVER') overBudget++;
    const tag = res.changed ? `${res.beforeKb}KB -> ${res.afterKb}KB` : `${res.afterKb}KB (kept)`;
    console.log(`[${status}] ${res.rel.padEnd(54)} ${tag.padEnd(18)} ${res.width}x${res.height}`);
  }

  console.log('');
  console.log(
    `Optimized ${files.length} images: ${totalBefore} KB -> ${totalAfter} KB (saved ${totalBefore - totalAfter} KB)`
  );

  if (overBudget > 0) {
    console.error(`${overBudget} image(s) exceeded byte budget.`);
    process.exit(1);
  }

  syncPublicToStandalone();
}

main().catch((err) => {
  console.error('[optimize-media] Failed:', err);
  process.exit(1);
});
