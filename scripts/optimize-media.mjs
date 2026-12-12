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

const HERO_FILENAMES = new Set(['hero-backdrop.jpg', 'aesthetic-clinic-suite.jpg']);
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

async function main() {
  // Optional sync: if doctor-hero.jpg was dropped into public/images/dr-parviz/, mirror to doctor-portrait.jpg
  const customHeroPortrait = path.join(ROOT, 'public', 'images', 'dr-parviz', 'doctor-hero.jpg');
  const activePortrait = path.join(ROOT, 'public', 'media', 'pilot', 'doctor-portrait.jpg');
  if (fs.existsSync(customHeroPortrait)) {
    fs.copyFileSync(customHeroPortrait, activePortrait);
    console.log(
      '[media:sync] Activated public/images/dr-parviz/doctor-hero.jpg -> doctor-portrait.jpg'
    );
  }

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
}

main().catch((err) => {
  console.error('[optimize-media] Failed:', err);
  process.exit(1);
});
