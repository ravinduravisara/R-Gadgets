import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const isRemote = process.argv.includes('--remote');
const modeFlag = isRemote ? '--remote' : '--local';
const stagingDir = path.resolve('.wrangler/media-staging');
fs.mkdirSync(stagingDir, { recursive: true });

const ARTIFACT_DIR = '/Users/ravinduravisara/.gemini/antigravity/brain/fcf7000c-5b19-4e70-980c-c0a952dc65fa';

async function resolveWikimediaImage(searchTerm) {
  const apiUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=10` +
    `&gsrsearch=${encodeURIComponent(searchTerm)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=1600&format=json`;
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': 'RGadgetsStoreMediaImporter/1.0 (https://rgadgets.lk)' },
  });
  if (!res.ok) throw new Error(`Wikimedia API HTTP ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (info && (info.mime === 'image/jpeg' || info.mime === 'image/png') && (info.thumburl || info.url)) {
      return info.thumburl || info.url;
    }
  }
  throw new Error(`No Wikimedia image found for ${searchTerm}`);
}

const ASSETS = [
  {
    kind: 'banner',
    placement: 'hero',
    keyBase: 'banners/hero-rgadgets',
    alt: 'RGadgets flagship mobile accessories collection on midnight navy studio backdrop',
    localSource: path.join(ARTIFACT_DIR, 'hero_banner_1797224801827.jpg'),
  },
  {
    kind: 'product',
    slug: 'soundpeats-air4-pro-adaptive-anc-earbuds',
    keyBase: 'products/soundpeats-air4-pro',
    alt: 'SoundPEATS Air4 Pro Adaptive ANC Wireless Earbuds in Matte Black with charging case',
    localSource: path.join(ARTIFACT_DIR, 'anc_earbuds_1797224787409.jpg'),
  },
  {
    kind: 'product',
    slug: 'baseus-crystal-shine-100w-usb-c-cable-2m',
    keyBase: 'products/baseus-100w-usbc-cable',
    alt: 'Baseus Crystal Shine 100W Braided USB-C to USB-C Fast Charging Cable',
    localSource: path.join(ARTIFACT_DIR, 'usbc_cable_1797224785303.jpg'),
  },
  {
    kind: 'product',
    slug: 'spigen-ultra-hybrid-magfit-iphone-16-pro-max',
    keyBase: 'products/spigen-magsafe-case',
    alt: 'Spigen Ultra Hybrid MagFit clear MagSafe protective case for iPhone 16 Pro Max',
    directUrl: 'https://images.unsplash.com/photo-1708430633913-033362b8b91a?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'anker-nano-ii-65w-gan-3-port-fast-charger',
    keyBase: 'products/anker-65w-gan-charger',
    alt: 'Anker Nano II 65W GaN 3-Port Fast Wall Charger',
    wikiSearch: 'Anker USB-C charger',
    fallbackUrl: 'https://images.unsplash.com/photo-1760708825913-65a50b3dc39b?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'ugreen-nexode-20000mah-100w-power-bank',
    keyBase: 'products/ugreen-20000mah-power-bank',
    alt: 'UGREEN Nexode 20,000mAh 100W Fast Charging Power Bank',
    directUrl: 'https://images.unsplash.com/photo-1760708825913-65a50b3dc39b?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'anti-reflective-9h-tempered-glass-galaxy-s25-ultra',
    keyBase: 'products/galaxy-s25-tempered-glass',
    alt: 'Anti-Reflective 9H Tempered Glass Screen Protector for Samsung Galaxy S25 Ultra',
    wikiSearch: 'Samsung Galaxy S24 Ultra smartphone',
    fallbackUrl: 'https://images.unsplash.com/photo-1738830260465-6d1aead840f1?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'rgb-magnetic-semiconductor-phone-cooler-18w',
    keyBase: 'products/rgb-gaming-phone-cooler',
    alt: 'RGB Magnetic Semiconductor Mobile Gaming Phone Cooler',
    directUrl: 'https://images.unsplash.com/photo-1646950887163-25b5bff58eed?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'iphone-16-pro-max-ultimate-combo-pack',
    keyBase: 'products/iphone-16-combo-pack',
    alt: 'iPhone 16 Pro Max Ultimate Protection and Fast Charge Combo Pack',
    wikiSearch: 'iPhone MagSafe charger case',
    fallbackUrl: 'https://images.unsplash.com/photo-1761322667465-272f507c3673?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'baseus-c02-pro-15w-magsafe-car-mount',
    keyBase: 'products/baseus-magsafe-car-mount',
    alt: 'Baseus C02 Pro 15W MagSafe Magnetic Car Mount & Charger',
    directUrl: 'https://images.unsplash.com/photo-1717007873182-7cc5d673cbff?auto=format&fit=crop&w=1600&q=85',
  },
  {
    kind: 'product',
    slug: 'anker-maggo-3-in-1-qi2-charging-station',
    keyBase: 'products/anker-qi2-charging-station',
    alt: 'Anker MagGo 3-in-1 Foldable Qi2 15W Wireless Charging Station',
    wikiSearch: 'Qi wireless charger smartphone',
    fallbackUrl: 'https://images.unsplash.com/photo-1539787200876-3c033a7bebcd?auto=format&fit=crop&w=1600&q=85',
  },
];

function sqlStr(v) {
  return `'${String(v).replace(/'/g, "''")}'`;
}

function resizeJpeg(srcPath, destPath, maxDim) {
  fs.copyFileSync(srcPath, destPath);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', '-Z', String(maxDim), destPath, '--out', destPath], {
    stdio: 'ignore',
  });
}

function uploadToR2(key, filePath) {
  execFileSync(
    'npx',
    ['wrangler', 'r2', 'object', 'put', `rgadgets-images/${key}`, modeFlag, '--file', filePath, '--content-type', 'image/jpeg'],
    { stdio: 'ignore' }
  );
}

async function downloadToFile(url, destPath) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'RGadgetsStoreMediaImporter/1.0 (https://rgadgets.lk)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 5000) throw new Error(`Image too small (${buf.length} bytes) for ${url}`);
  fs.writeFileSync(destPath, buf);
}

async function run() {
  const sqlLines = [];

  for (const item of ASSETS) {
    const rawPath = path.join(stagingDir, `${item.keyBase.replace(/\//g, '_')}-raw.jpg`);
    const mainPath = path.join(stagingDir, `${item.keyBase.replace(/\//g, '_')}-main.jpg`);
    const thumbPath = path.join(stagingDir, `${item.keyBase.replace(/\//g, '_')}-thumb.jpg`);

    if (item.localSource && fs.existsSync(item.localSource)) {
      fs.copyFileSync(item.localSource, rawPath);
      console.log(`✓ Using studio photo: ${item.keyBase}`);
    } else if (item.directUrl) {
      console.log(`↓ Downloading Unsplash photo for ${item.keyBase}...`);
      await downloadToFile(item.directUrl, rawPath);
    } else {
      try {
        const wikiUrl = await resolveWikimediaImage(item.wikiSearch);
        console.log(`↓ Downloading Wikimedia photo for ${item.keyBase}...`);
        await downloadToFile(wikiUrl, rawPath);
      } catch (err) {
        console.log(`  ↻ Falling back to Unsplash for ${item.keyBase} (${err.message})`);
        await downloadToFile(item.fallbackUrl, rawPath);
      }
    }

    resizeJpeg(rawPath, mainPath, 1600);
    resizeJpeg(rawPath, thumbPath, 400);

    const mainKey = `${item.keyBase}.jpg`;
    const thumbKey = `${item.keyBase}-thumb.jpg`;

    uploadToR2(mainKey, mainPath);
    uploadToR2(thumbKey, thumbPath);
    console.log(`  ↑ Uploaded to R2 (${modeFlag}): /img/${mainKey}`);

    if (item.kind === 'banner') {
      sqlLines.push(
        `UPDATE banners SET image_key = ${sqlStr(mainKey)}, thumb_key = ${sqlStr(thumbKey)}, image_alt = ${sqlStr(item.alt)}, updated_at = datetime('now') WHERE placement = ${sqlStr(item.placement)};`
      );
    } else {
      sqlLines.push(
        `DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE slug = ${sqlStr(item.slug)});`
      );
      sqlLines.push(
        `INSERT INTO product_images (product_id, image_key, thumb_key, alt_text, sort_order, is_primary) SELECT id, ${sqlStr(mainKey)}, ${sqlStr(thumbKey)}, ${sqlStr(item.alt)}, 0, 1 FROM products WHERE slug = ${sqlStr(item.slug)};`
      );
    }
  }

  const sqlPath = path.join(stagingDir, 'link-images.sql');
  fs.writeFileSync(sqlPath, sqlLines.join('\n'), 'utf8');
  console.log(`\nLinking ${ASSETS.length} images in D1 (${modeFlag})...`);
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'rgadgets-db', modeFlag, '--file', sqlPath], {
    stdio: 'inherit',
  });
  console.log('\n✅ All 11 product & hero images optimized, uploaded to R2, and linked in D1!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
