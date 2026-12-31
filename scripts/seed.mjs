import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const isRemote = process.argv.includes('--remote');
const modeFlag = isRemote ? '--remote' : '--local';

const adminEmail = process.env.ADMIN_INIT_EMAIL || 'admin@rgadgets.lk';
const adminPassword = process.env.ADMIN_INIT_PASSWORD || 'RGadgets@2026!';
const adminName = process.env.ADMIN_INIT_NAME || 'RGadgets Owner';

function hashPasswordNode(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return { salt, hash };
}

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

const { salt, hash } = hashPasswordNode(adminPassword);

const categories = [
  ['Phone Cases & Covers', 'දුරකථන ආවරණ', 'தொலைபேசி கவர்கள்', 'phone-cases-covers', 'Shockproof, MagSafe, silicone, and ultra-slim cases for all major smartphones.', 1],
  ['Tempered Glass & Screen Protectors', 'ටෙම්පර්ඩ් ග්ලාස්', 'டெம்பர்ட் கிளாஸ்', 'tempered-glass-screen-protectors', '9H anti-scratch, privacy, and UV curved screen protectors.', 2],
  ['Chargers & Adapters', 'චාජර් සහ ඇඩැප්ටර්', 'சார்ஜர்கள் & அடாப்டர்கள்', 'chargers-adapters', 'Original GaN fast chargers, PD wall adapters, and multi-port hubs.', 3],
  ['Charging & Data Cables', 'චාජින් කේබල්', 'சார்ஜிங் கேபிள்கள்', 'charging-data-cables', 'Braided USB-C to USB-C, Lightning, and 100W fast charging cables.', 4],
  ['Power Banks', 'පවර් බෑන්ක්', 'பவர் பேங்க்கள்', 'power-banks', 'High-capacity 10,000mAh to 30,000mAh fast charging & MagSafe power banks.', 5],
  ['Wireless Earbuds', 'වයර්ලස් ඉයර්බඩ්ස්', 'வயர்லெஸ் இயர்பட்ஸ்', 'wireless-earbuds', 'ANC Bluetooth earbuds with crystal-clear calls and low-latency gaming mode.', 6],
  ['Headphones & Earphones', 'හෙඩ්ෆෝන් සහ ඉයර්ෆෝන්', 'ஹெட்ஃபோன்கள் & இயர்ஃபோன்கள்', 'headphones-earphones', 'Over-ear wireless headphones and wired USB-C / 3.5mm earphones.', 7],
  ['Car Chargers & Phone Holders', 'කාර් චාජර් සහ හෝල්ඩර්', 'கார் சார்ஜர்கள் & ஹோல்டர்கள்', 'car-chargers-phone-holders', 'Fast PD car chargers and magnetic dashboard / air-vent mounts.', 8],
  ['Smartwatches & Accessories', 'ස්මාර්ට් ඔරලෝසු', 'ஸ்மார்ட்வாட்ச்கள்', 'smartwatches-accessories', 'AMOLED smartwatches, replacement straps, and magnetic chargers.', 9],
  ['Mobile Gaming Accessories', 'ගේමින් උපාංග', 'கேமிங் சாதனங்கள்', 'mobile-gaming-accessories', 'Peltier phone coolers, trigger controllers, and gaming finger sleeves.', 10],
  ['Wireless Chargers', 'වයර්ලස් චාජර්', 'வயர்லெஸ் சார்ஜர்கள்', 'wireless-chargers', 'Qi2 and MagSafe 3-in-1 charging stands and fast wireless pads.', 11],
  ['Bluetooth Speakers', 'බ්ලූටූත් ස්පීකර්', 'புளூடூத் ஸ்பீக்கர்கள்', 'bluetooth-speakers', 'Portable waterproof Bluetooth speakers with deep bass.', 12],
  ['Mobile Cleaning Accessories', 'පිරිසිදු කිරීමේ කට්ටල', 'சுத்தம் செய்யும் கருவிகள்', 'mobile-cleaning-accessories', 'Multi-in-1 screen sprays, microfiber kits, and earbud cleaning pens.', 13],
  ['Camera Lens Protectors', 'කැමරා ලෙන්ස් ආරක්ෂක', 'கேமரா லென்ஸ் பாதுகாப்பு', 'camera-lens-protectors', 'Sapphire-grade individual lens rings with zero glare.', 14],
  ['Mobile Accessory Combo Packs', 'කොම්බෝ පැක්', 'காம்போ பேக்குகள்', 'mobile-accessory-combo-packs', 'Value bundles pairing cases, tempered glass, and fast chargers.', 15],
];

const brands = [
  // Smartphone brands (15)
  ['Apple', 'apple', 'both', 1, 1],
  ['Samsung', 'samsung', 'both', 1, 2],
  ['Xiaomi', 'xiaomi', 'both', 1, 3],
  ['Redmi', 'redmi', 'phone', 1, 4],
  ['POCO', 'poco', 'phone', 1, 5],
  ['OPPO', 'oppo', 'phone', 1, 6],
  ['Vivo', 'vivo', 'phone', 1, 7],
  ['Realme', 'realme', 'phone', 1, 8],
  ['Honor', 'honor', 'phone', 1, 9],
  ['Huawei', 'huawei', 'phone', 0, 10],
  ['OnePlus', 'oneplus', 'phone', 1, 11],
  ['Google Pixel', 'google-pixel', 'phone', 1, 12],
  ['Nothing', 'nothing', 'phone', 1, 13],
  ['Tecno', 'tecno', 'phone', 0, 14],
  ['Infinix', 'infinix', 'phone', 0, 15],
  // Accessory brands
  ['Anker', 'anker', 'accessory', 1, 16],
  ['UGREEN', 'ugreen', 'accessory', 1, 17],
  ['Baseus', 'baseus', 'accessory', 1, 18],
  ['Spigen', 'spigen', 'accessory', 1, 19],
  ['SoundPEATS', 'soundpeats', 'accessory', 1, 20],
  ['RGadgets Essentials', 'rgadgets-essentials', 'accessory', 0, 21],
];

const phoneModels = [
  ['apple', 'iPhone 16 Pro Max', 'iphone-16-pro-max', 2024, 1],
  ['apple', 'iPhone 16 Pro', 'iphone-16-pro', 2024, 2],
  ['apple', 'iPhone 16', 'iphone-16', 2024, 3],
  ['apple', 'iPhone 15 Pro Max', 'iphone-15-pro-max', 2023, 4],
  ['apple', 'iPhone 15', 'iphone-15', 2023, 5],
  ['apple', 'iPhone 14', 'iphone-14', 2022, 6],
  ['samsung', 'Galaxy S25 Ultra', 'galaxy-s25-ultra', 2025, 1],
  ['samsung', 'Galaxy S24 Ultra', 'galaxy-s24-ultra', 2024, 2],
  ['samsung', 'Galaxy A55 5G', 'galaxy-a55-5g', 2024, 3],
  ['samsung', 'Galaxy A35 5G', 'galaxy-a35-5g', 2024, 4],
  ['redmi', 'Redmi Note 14 Pro', 'redmi-note-14-pro', 2025, 1],
  ['redmi', 'Redmi Note 13 Pro', 'redmi-note-13-pro', 2024, 2],
  ['poco', 'POCO X6 Pro', 'poco-x6-pro', 2024, 1],
  ['google-pixel', 'Google Pixel 9 Pro', 'google-pixel-9-pro', 2024, 1],
  ['google-pixel', 'Google Pixel 8a', 'google-pixel-8a', 2024, 2],
  ['oneplus', 'OnePlus 13', 'oneplus-13', 2025, 1],
  ['nothing', 'Nothing Phone (2a)', 'nothing-phone-2a', 2024, 1],
  ['xiaomi', 'Xiaomi 14T Pro', 'xiaomi-14t-pro', 2024, 1],
];

const deliveryZones = [
  ['Colombo', 350, '1-2 business days', 1],
  ['Gampaha', 400, '1-2 business days', 2],
  ['Kalutara', 400, '1-2 business days', 3],
  ['Kandy', 450, '2-3 business days', 4],
  ['Galle', 450, '2-3 business days', 5],
  ['Matara', 450, '2-3 business days', 6],
  ['Kurunegala', 450, '2-3 business days', 7],
  ['Negombo', 400, '1-2 business days', 8],
  ['Ratnapura', 450, '2-3 business days', 9],
  ['Kegalle', 450, '2-3 business days', 10],
  ['Matale', 450, '2-3 business days', 11],
  ['Nuwara Eliya', 500, '2-4 business days', 12],
  ['Hambantota', 500, '2-4 business days', 13],
  ['Badulla', 500, '2-4 business days', 14],
  ['Monaragala', 550, '3-4 business days', 15],
  ['Anuradhapura', 500, '2-3 business days', 16],
  ['Polonnaruwa', 500, '2-4 business days', 17],
  ['Puttalam', 450, '2-3 business days', 18],
  ['Trincomalee', 550, '3-4 business days', 19],
  ['Batticaloa', 550, '3-4 business days', 20],
  ['Ampara', 550, '3-4 business days', 21],
  ['Jaffna', 550, '3-4 business days', 22],
  ['Kilinochchi', 550, '3-5 business days', 23],
  ['Mannar', 550, '3-5 business days', 24],
  ['Vavuniya', 550, '3-4 business days', 25],
  ['Mullaitivu', 550, '3-5 business days', 26],
];

const products = [
  {
    sku: 'RG-CASE-16PM-MAG',
    name: 'Spigen Ultra Hybrid MagFit Case for iPhone 16 Pro Max',
    slug: 'spigen-ultra-hybrid-magfit-iphone-16-pro-max',
    catSlug: 'phone-cases-covers',
    brandSlug: 'spigen',
    shortDesc: 'Crystal-clear anti-yellowing MagSafe case with military-grade Air Cushion drop protection.',
    desc: 'Engineered with durable PC back and flexible TPU bumper, built-in magnetic ring for full MagSafe charging and accessory compatibility, and raised bezels to protect your screen and camera array.',
    regular: 8900,
    discount: 7450,
    cost: 4800,
    stock: 24,
    colors: [{ name: 'Crystal Clear', hex: '#E2E8F0' }, { name: 'Frost Black', hex: '#1E293B' }],
    specs: { Material: 'TPU + Polycarbonate', MagSafe: 'Yes (N52 Magnets)', DropProtection: 'MIL-STD 810G-516.6', Weight: '34g' },
    warranty: '3 Months Replacement Warranty',
    featured: 1, bestSeller: 1, newArrival: 1, flashDeal: 0, combo: 0,
    models: ['iphone-16-pro-max'],
  },
  {
    sku: 'RG-CHG-ANK-65W',
    name: 'Anker Nano II 65W GaN II 3-Port Fast Charger',
    slug: 'anker-nano-ii-65w-gan-3-port-fast-charger',
    catSlug: 'chargers-adapters',
    brandSlug: 'anker',
    shortDesc: 'Ultra-compact 65W GaN charger with 2x USB-C and 1x USB-A ports for phones, tablets, and laptops.',
    desc: 'Powered by GaN II technology with ActiveShield temperature monitoring. Charges iPhone 16, Samsung S25 Ultra (Super Fast Charging 2.0), and MacBook Air simultaneously from a single wall socket.',
    regular: 14500,
    discount: 12900,
    cost: 8900,
    stock: 18,
    colors: [{ name: 'Matte Black', hex: '#0F172A' }, { name: 'Aurora White', hex: '#F8FAFC' }],
    specs: { Output: '65W Max (PD 3.0 / PPS)', Ports: '2x USB-C + 1x USB-A', PlugType: 'UK 3-Pin (Sri Lanka Compatible)', Technology: 'GaN II + ActiveShield' },
    warranty: '1 Year Local Warranty',
    featured: 1, bestSeller: 1, newArrival: 0, flashDeal: 1, combo: 0,
    models: ['iphone-16-pro-max', 'iphone-16-pro', 'galaxy-s25-ultra', 'galaxy-s24-ultra', 'google-pixel-9-pro', 'oneplus-13'],
  },
  {
    sku: 'RG-PB-UGR-20K',
    name: 'UGREEN Nexode 20,000mAh 100W Fast Charging Power Bank',
    slug: 'ugreen-nexode-20000mah-100w-power-bank',
    catSlug: 'power-banks',
    brandSlug: 'ugreen',
    shortDesc: 'Airline-safe 20,000mAh power bank with smart TFT display and 100W bi-directional USB-C output.',
    desc: 'Built for Sri Lankan power cuts, travel, and heavy gamers. Delivers up to 100W USB-C PD output to charge smartphones up to 4 times or top up laptops on the move.',
    regular: 21500,
    discount: 18900,
    cost: 13500,
    stock: 12,
    colors: [{ name: 'Space Grey', hex: '#334155' }],
    specs: { Capacity: '20,000mAh (72Wh)', MaxOutput: '100W USB-C PD', Ports: '2x USB-C + 1x USB-A', Display: 'Digital Battery & Wattage Screen' },
    warranty: '1 Year Local Warranty',
    featured: 1, bestSeller: 1, newArrival: 1, flashDeal: 0, combo: 0,
    models: ['iphone-16-pro-max', 'galaxy-s25-ultra', 'redmi-note-14-pro', 'poco-x6-pro'],
  },
  {
    sku: 'RG-EAR-SP-AIR4P',
    name: 'SoundPEATS Air4 Pro Adaptive ANC Wireless Earbuds',
    slug: 'soundpeats-air4-pro-adaptive-anc-earbuds',
    catSlug: 'wireless-earbuds',
    brandSlug: 'soundpeats',
    shortDesc: '45dB Hybrid Active Noise Cancellation, aptX Lossless audio, 6-mic clear calls, and 88ms gaming mode.',
    desc: 'Equipped with Qualcomm QCC3071 chipset, 13mm dynamic drivers, multipoint Bluetooth 5.3 connection, and up to 26 hours total playtime with the charging case.',
    regular: 16900,
    discount: 14400,
    cost: 9800,
    stock: 15,
    colors: [{ name: 'Midnight Black', hex: '#0F172A' }, { name: 'Pearl White', hex: '#F1F5F9' }],
    specs: { Bluetooth: '5.3 (Multipoint)', ANC: 'Up to 45dB Adaptive Hybrid ANC', Battery: '6.5h Buds / 26h Total', Codec: 'aptX Adaptive Lossless / AAC / SBC' },
    warranty: '6 Months Local Warranty',
    featured: 1, bestSeller: 1, newArrival: 0, flashDeal: 1, combo: 0,
    models: ['iphone-16-pro-max', 'galaxy-s25-ultra', 'google-pixel-9-pro', 'nothing-phone-2a'],
  },
  {
    sku: 'RG-TG-S25U-AR',
    name: 'Anti-Reflective 9H Tempered Glass for Galaxy S25 Ultra (2-Pack)',
    slug: 'anti-reflective-9h-tempered-glass-galaxy-s25-ultra',
    catSlug: 'tempered-glass-screen-protectors',
    brandSlug: 'rgadgets-essentials',
    shortDesc: 'Ultrasonic fingerprint-compatible 9H glass with easy auto-alignment applicator tray.',
    desc: 'Maintains the S25 Ultra anti-glare clarity while protecting against drops and scratches. Oleophobic coating resists fingerprints and dust.',
    regular: 3500,
    discount: 2800,
    cost: 1200,
    stock: 42,
    colors: [{ name: 'HD Clear', hex: '#CBD5E1' }],
    specs: { Hardness: '9H Tempered Glass', FingerprintSupport: '100% Ultrasonic Compatible', PackSize: '2 Glasses + Alignment Frame' },
    warranty: '7 Days Replacement',
    featured: 0, bestSeller: 1, newArrival: 1, flashDeal: 0, combo: 0,
    models: ['galaxy-s25-ultra'],
  },
  {
    sku: 'RG-CBL-BAS-100W',
    name: 'Baseus Crystal Shine 100W Braided USB-C to USB-C Cable (2m)',
    slug: 'baseus-crystal-shine-100w-usb-c-cable-2m',
    catSlug: 'charging-data-cables',
    brandSlug: 'baseus',
    shortDesc: 'Durable nylon-braided 100W PD fast charging cable with smart E-Marker chip.',
    desc: 'Extra-long 2-meter cable engineered to withstand 10,000+ bends. Supports 5A/20V 100W fast charging and 480Mbps data sync.',
    regular: 2900,
    discount: 2350,
    cost: 1100,
    stock: 60,
    colors: [{ name: 'Midnight Black', hex: '#0F172A' }, { name: 'Electric Blue', hex: '#2563EB' }],
    specs: { Length: '2 Meters', Power: '100W Max (20V/5A)', Connector: 'USB-C to USB-C', Material: 'Aluminum Alloy + Braided Nylon' },
    warranty: '6 Months Warranty',
    featured: 0, bestSeller: 1, newArrival: 0, flashDeal: 0, combo: 0,
    models: ['iphone-16-pro-max', 'iphone-16', 'galaxy-s25-ultra', 'galaxy-a55-5g', 'redmi-note-14-pro', 'oneplus-13'],
  },
  {
    sku: 'RG-GAM-COOL-X1',
    name: 'RGB Magnetic Semiconductor Phone Cooler (Peltier 18W)',
    slug: 'rgb-magnetic-semiconductor-phone-cooler-18w',
    catSlug: 'mobile-gaming-accessories',
    brandSlug: 'rgadgets-essentials',
    shortDesc: 'Drops phone temperature by up to 18°C during PUBG, COD Mobile, and Genshin Impact sessions.',
    desc: 'Whisper-quiet 7-blade fan with thermoelectric Peltier cooling plate, live temperature LED readout, and both MagSafe magnetic attachment and universal clip.',
    regular: 6800,
    discount: 5400,
    cost: 3200,
    stock: 19,
    colors: [{ name: 'Cyber Black', hex: '#0F172A' }],
    specs: { CoolingPower: '18W Peltier Semiconductor', Noise: '< 28dB', Mount: 'MagSafe + Universal Back Clip', Display: 'Live °C Temp Display' },
    warranty: '3 Months Warranty',
    featured: 1, bestSeller: 0, newArrival: 1, flashDeal: 1, combo: 0,
    models: ['iphone-16-pro-max', 'galaxy-s25-ultra', 'poco-x6-pro', 'redmi-note-14-pro', 'oneplus-13'],
  },
  {
    sku: 'RG-CMB-IP16-PRO',
    name: 'iPhone 16 Pro Max Ultimate Protection & Fast Charge Combo',
    slug: 'iphone-16-pro-max-ultimate-combo-pack',
    catSlug: 'mobile-accessory-combo-packs',
    brandSlug: 'rgadgets-essentials',
    shortDesc: 'Save Rs. 3,100! Includes MagSafe Clear Case + 9H Tempered Glass + Sapphire Camera Lens Rings + 20W PD Adapter.',
    desc: 'Everything you need on day one for your iPhone 16 Pro Max. Hand-picked RGadgets bundle tested for precision fit and safe fast charging.',
    regular: 16500,
    discount: 13400,
    cost: 7900,
    stock: 14,
    colors: [{ name: 'Clear + Titanium Black', hex: '#1E293B' }],
    specs: { Includes: 'MagSafe Case, 9H Glass, Lens Protector, 20W PD Charger', Savings: 'Rs. 3,100 Bundle Discount' },
    warranty: '6 Months Bundle Warranty',
    featured: 1, bestSeller: 1, newArrival: 1, flashDeal: 0, combo: 1,
    models: ['iphone-16-pro-max'],
  },
  {
    sku: 'RG-CAR-BAS-MNT',
    name: 'Baseus C02 Pro 15W MagSafe Magnetic Car Mount & Charger',
    slug: 'baseus-c02-pro-15w-magsafe-car-mount',
    catSlug: 'car-chargers-phone-holders',
    brandSlug: 'baseus',
    shortDesc: 'Bendable titanium-alloy dashboard arm with ultra-strong N52 magnets and 15W wireless charging.',
    desc: 'Holds firmly even on rough Sri Lankan roads. Includes 3M adhesive base and free metal ring for non-MagSafe Android phones.',
    regular: 9500,
    discount: 7900,
    cost: 4900,
    stock: 11,
    colors: [{ name: 'Obsidian Black', hex: '#0F172A' }],
    specs: { Output: '15W Wireless Fast Charge', Mount: 'Dashboard / Center Console', Magnets: 'N52 Neodymium Ring' },
    warranty: '6 Months Warranty',
    featured: 0, bestSeller: 0, newArrival: 1, flashDeal: 0, combo: 0,
    models: ['iphone-16-pro-max', 'iphone-15-pro-max', 'galaxy-s25-ultra', 'galaxy-s24-ultra'],
  },
  {
    sku: 'RG-WCH-ANK-3IN1',
    name: 'Anker MagGo 3-in-1 Foldable Qi2 15W Wireless Charging Station',
    slug: 'anker-maggo-3-in-1-qi2-charging-station',
    catSlug: 'wireless-chargers',
    brandSlug: 'anker',
    shortDesc: 'Pocket-sized foldable Qi2 certified charger for iPhone, Apple Watch, and AirPods.',
    desc: 'Official Qi2 15W fast wireless charging in a travel-friendly folding design. Keeps your desk or bedside clutter-free.',
    regular: 28500,
    discount: 25900,
    cost: 19200,
    stock: 4,
    colors: [{ name: 'Midnight Navy', hex: '#0F172A' }, { name: 'Shell White', hex: '#F8FAFC' }],
    specs: { Standard: 'Qi2 Certified 15W', Devices: 'Phone + Watch + Earbuds', Weight: '195g' },
    warranty: '1 Year Local Warranty',
    featured: 1, bestSeller: 0, newArrival: 1, flashDeal: 0, combo: 0,
    models: ['iphone-16-pro-max', 'iphone-16-pro', 'iphone-15-pro-max'],
  },
];

const settings = {
  business_name: 'RGadgets – Powered by RSolutions',
  short_name: 'RGadgets',
  tagline: 'Upgrade Your Mobile Experience.',
  currency: 'LKR',
  currency_symbol: 'Rs.',
  default_language: 'en',
  announcement_bar: 'Islandwide Delivery Across Sri Lanka | Free Delivery on Orders Above Rs. 15,000 | Cash on Delivery Available',
  whatsapp_number: '+94700000000',
  telephone: '+94700000000',
  email: 'info@example.com',
  address: 'Colombo, Sri Lanka (Online Store – Islandwide Delivery)',
  google_maps_url: 'https://maps.google.com/?q=Colombo,Sri+Lanka',
  business_hours: 'Monday–Saturday, 9:00 AM – 7:00 PM',
  facebook_url: '',
  instagram_url: '',
  tiktok_url: '',
  free_delivery_threshold_lkr: '15000',
  cod_enabled: 'true',
  bank_transfer_enabled: 'true',
  bank_details: 'Bank: Commercial Bank of Ceylon\nAccount Name: RSolutions\nAccount Number: To be updated in Admin Settings\nBranch: Colombo\nPlease send your transfer slip via WhatsApp with your Order Number.',
  seo_default_title: 'RGadgets – Powered by RSolutions | Mobile Phone Accessories Sri Lanka',
  seo_default_description: 'Shop authentic phone cases, 9H tempered glass, GaN fast chargers, power banks, wireless earbuds, and gaming accessories with islandwide delivery across Sri Lanka.',
};

const cmsPages = [
  ['about-us', 'About RGadgets – Powered by RSolutions', 'RGadgets is Sri Lanka’s trusted online mobile phone accessories store, powered by RSolutions. We curate authentic, quality-tested smartphone accessories—from protective cases and 9H tempered glass to GaN fast chargers, high-capacity power banks, wireless earbuds, and mobile gaming gear.\n\nEvery item is verified for quality before dispatch, backed by transparent local warranties and fast islandwide Cash on Delivery and Bank Transfer options.'],
  ['delivery-information', 'Delivery Information', 'We deliver islandwide across all 25 districts of Sri Lanka via trusted courier partners.\n\n• Colombo, Gampaha & Kalutara: 1–2 business days (Rs. 350 – Rs. 400)\n• Major Cities (Kandy, Galle, Matara, Kurunegala): 2–3 business days (Rs. 450)\n• Outstation Districts: 2–4 business days (Rs. 500 – Rs. 550)\n• Free Delivery: Automatically applied on orders above Rs. 15,000.\n\nOnce shipped, you can track your order directly on our Order Tracking page using your Order Number and phone number.'],
  ['return-refund-policy', 'Return & Refund Policy', 'Your satisfaction matters. If you receive a damaged, defective, or incorrect item, contact us within 7 days of delivery via WhatsApp or email with your Order Number and an unboxing photo.\n\nItems must be unused and in original packaging. Approved returns are eligible for an immediate replacement or full refund via bank transfer within 3–5 business days.'],
  ['warranty-policy', 'Warranty Policy', 'All eligible RGadgets products carry a clear local warranty stated on the product page (ranging from 7 days to 1 year depending on the brand).\n\nWarranty covers manufacturing defects and power failures under normal use. Physical damage, water ingress (unless rated), and unauthorized repairs are excluded. Keep your digital invoice or Order Number to claim warranty smoothly.'],
  ['privacy-policy', 'Privacy Policy', 'RGadgets – Powered by RSolutions respects your privacy. We collect only the information needed to fulfill your orders, arrange courier delivery, and provide customer support (name, phone number, email, and delivery address).\n\nWe never sell or rent your personal data to third parties. Passwords are stored using strong cryptographic hashing (PBKDF2).'],
  ['terms-conditions', 'Terms & Conditions', 'By placing an order on RGadgets, you agree to provide accurate delivery and contact information. All prices are listed in Sri Lankan Rupees (LKR) and include applicable local charges unless stated otherwise.\n\nOrders placed via Cash on Delivery may be confirmed via phone or WhatsApp prior to dispatch.'],
];

const faqs = [
  ['Orders & Delivery', 'Do you deliver islandwide across Sri Lanka?', 'Yes! We deliver to all 25 districts across Sri Lanka. Colombo & suburbs typically take 1–2 business days, and outstation areas take 2–4 business days.', 1],
  ['Payment', 'Can I pay Cash on Delivery (COD)?', 'Yes, Cash on Delivery is available islandwide. You can also pay via Bank Transfer or place an order directly through WhatsApp.', 2],
  ['Warranty', 'Are your chargers, power banks, and earbuds genuine?', '100%. Every product at RGadgets is sourced from verified distributors and includes a clearly stated local warranty.', 3],
  ['Compatibility', 'How do I find accessories that fit my exact phone model?', 'Use our "Shop by Phone Brand" or "Shop by Phone Model" selector in the navigation bar to filter cases, tempered glass, and accessories guaranteed to fit your device.', 4],
  ['Tracking', 'How do I track my order?', 'Visit the Order Tracking page and enter your Order Number (e.g., RG-20261213-0001) along with your phone number to view live status and courier tracking details.', 5],
];

const lines = [
  'PRAGMA foreign_keys = ON;',
  '',
  `INSERT OR IGNORE INTO admin_users (email, name, role, password_hash, password_salt, is_active) VALUES (${sqlStr(adminEmail)}, ${sqlStr(adminName)}, 'owner', ${sqlStr(hash)}, ${sqlStr(salt)}, 1);`,
  '',
  `INSERT OR IGNORE INTO suppliers (name, contact_person, phone, email, address, notes) VALUES ('Colombo Tech Distributors', 'Kasun Perera', '+94771234567', 'supply@colombotech.lk', 'Colombo 03, Sri Lanka', 'Primary Anker & UGREEN distributor');`,
  `INSERT OR IGNORE INTO suppliers (name, contact_person, phone, email, address, notes) VALUES ('Lanka Mobile Hub Wholesale', 'Nimal Silva', '+94719876543', 'orders@lmh.lk', 'Colombo 11, Sri Lanka', 'Cases, tempered glass & gaming accessories');`,
  '',
];

for (const [name, nameSi, nameTa, slug, desc, sort] of categories) {
  lines.push(
    `INSERT OR IGNORE INTO categories (name, name_si, name_ta, slug, description, sort_order, is_active) VALUES (${sqlStr(name)}, ${sqlStr(nameSi)}, ${sqlStr(nameTa)}, ${sqlStr(slug)}, ${sqlStr(desc)}, ${sort}, 1);`
  );
}

lines.push('');
for (const [name, slug, type, featured, sort] of brands) {
  lines.push(
    `INSERT OR IGNORE INTO brands (name, slug, brand_type, is_featured, sort_order, is_active) VALUES (${sqlStr(name)}, ${sqlStr(slug)}, ${sqlStr(type)}, ${featured}, ${sort}, 1);`
  );
}

lines.push('');
for (const [brandSlug, name, slug, year, sort] of phoneModels) {
  lines.push(
    `INSERT OR IGNORE INTO phone_models (brand_id, name, slug, release_year, sort_order, is_active) VALUES ((SELECT id FROM brands WHERE slug = ${sqlStr(brandSlug)}), ${sqlStr(name)}, ${sqlStr(slug)}, ${year}, ${sort}, 1);`
  );
}

lines.push('');
for (const [district, fee, days, sort] of deliveryZones) {
  lines.push(
    `INSERT OR IGNORE INTO delivery_zones (district, delivery_fee_lkr, estimated_days, is_active, sort_order) VALUES (${sqlStr(district)}, ${fee}, ${sqlStr(days)}, 1, ${sort});`
  );
}

lines.push('');
for (const p of products) {
  lines.push(
    `INSERT OR IGNORE INTO products (sku, name, slug, category_id, brand_id, supplier_id, short_description, description, regular_price_lkr, discount_price_lkr, supplier_cost_lkr, stock_qty, low_stock_threshold, colors_json, specs_json, warranty_period, condition, is_featured, is_best_seller, is_new_arrival, is_flash_deal, is_combo_pack, is_published, availability_status) VALUES (` +
      `${sqlStr(p.sku)}, ${sqlStr(p.name)}, ${sqlStr(p.slug)}, ` +
      `(SELECT id FROM categories WHERE slug = ${sqlStr(p.catSlug)}), ` +
      `(SELECT id FROM brands WHERE slug = ${sqlStr(p.brandSlug)}), ` +
      `1, ${sqlStr(p.shortDesc)}, ${sqlStr(p.desc)}, ${p.regular}, ${p.discount ?? 'NULL'}, ${p.cost}, ${p.stock}, 5, ` +
      `${sqlStr(JSON.stringify(p.colors))}, ${sqlStr(JSON.stringify(p.specs))}, ${sqlStr(p.warranty)}, 'new', ` +
      `${p.featured}, ${p.bestSeller}, ${p.newArrival}, ${p.flashDeal}, ${p.combo}, 1, 'in_stock');`
  );
  for (const mSlug of p.models) {
    lines.push(
      `INSERT OR IGNORE INTO product_phone_models (product_id, phone_model_id) SELECT p.id, m.id FROM products p, phone_models m WHERE p.slug = ${sqlStr(p.slug)} AND m.slug = ${sqlStr(mSlug)};`
    );
  }
}

lines.push('');
for (const [key, value] of Object.entries(settings)) {
  lines.push(
    `INSERT OR IGNORE INTO site_settings (key, value) VALUES (${sqlStr(key)}, ${sqlStr(value)});`
  );
}

lines.push('');
for (const [slug, title, content] of cmsPages) {
  lines.push(
    `INSERT OR IGNORE INTO cms_pages (slug, title, content, seo_title, seo_description, is_published) VALUES (${sqlStr(slug)}, ${sqlStr(title)}, ${sqlStr(content)}, ${sqlStr(title + ' | RGadgets')}, ${sqlStr(content.slice(0, 150))}, 1);`
  );
}

lines.push('');
for (const [cat, q, a, sort] of faqs) {
  lines.push(
    `INSERT OR IGNORE INTO faqs (category, question, answer, sort_order, is_published) VALUES (${sqlStr(cat)}, ${sqlStr(q)}, ${sqlStr(a)}, ${sort}, 1);`
  );
}

lines.push('');
lines.push(
  `INSERT OR IGNORE INTO banners (title, subtitle, badge_text, cta_text, cta_url, placement, sort_order, is_active) VALUES ('Upgrade Your Mobile Experience.', 'Authentic GaN fast chargers, MagSafe cases, ANC earbuds & 9H glass delivered islandwide across Sri Lanka.', 'NEW ARRIVALS 2026', 'Shop All Accessories', '/shop', 'hero', 1, 1);`
);
lines.push(
  `INSERT OR IGNORE INTO banners (title, subtitle, badge_text, cta_text, cta_url, placement, sort_order, is_active) VALUES ('Flash Deals & Bundle Savings', 'Save up to 20% on power banks, cooling fans, and iPhone/Samsung protection combos.', 'LIMITED TIME', 'View Special Offers', '/special-offers', 'promo', 2, 1);`
);

lines.push('');
lines.push(
  `INSERT OR IGNORE INTO coupons (code, description, discount_type, discount_value, min_order_lkr, max_discount_lkr, usage_limit, is_active) VALUES ('WELCOME10', '10% off your first order (min Rs. 3,000, max Rs. 2,000 off)', 'percentage', 10, 3000, 2000, 500, 1);`
);

lines.push('');
lines.push(
  `INSERT OR IGNORE INTO blog_posts (title, slug, excerpt, content, author_name, tags_json, is_published, published_at, seo_title, seo_description) VALUES ('How to Choose the Right GaN Fast Charger in Sri Lanka', 'how-to-choose-gan-fast-charger-sri-lanka', 'Avoid battery degradation and counterfeit bricks. Here is what PD, PPS, and GaN II actually mean for your smartphone.', 'Modern smartphones from Apple, Samsung, Xiaomi, and Google rely on USB Power Delivery (PD) and Programmable Power Supply (PPS) standards. Cheap uncertified adapters overheat and shorten battery health.\n\nLook for UK 3-pin certified GaN chargers from trusted brands like Anker, UGREEN, and Baseus with built-in surge protection.', 'RGadgets Editorial', '["Chargers","Buying Guide","Battery Health"]', 1, datetime('now'), 'How to Choose a GaN Fast Charger in Sri Lanka | RGadgets', 'Learn how to choose a safe, genuine GaN PD fast charger for iPhone, Samsung, and Xiaomi in Sri Lanka.');`
);

const outDir = path.resolve('.wrangler');
fs.mkdirSync(outDir, { recursive: true });
const seedSqlPath = path.join(outDir, 'seed.generated.sql');
fs.writeFileSync(seedSqlPath, lines.join('\n'), 'utf8');

console.log(`Seeding D1 (${modeFlag}) using ${seedSqlPath}...`);
execFileSync('npx', ['wrangler', 'd1', 'execute', 'rgadgets-db', modeFlag, '--file', seedSqlPath], {
  stdio: 'inherit',
});

console.log('\nSeed complete!');
console.log(`Initial Owner Login: ${adminEmail} / ${adminPassword}`);
