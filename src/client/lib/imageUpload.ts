import { apiFetch } from './api';

async function loadImageBitmap(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file'));
    };
    img.src = url;
  });
}

async function resizeToWebpBlob(
  img: HTMLImageElement,
  maxWidth: number,
  quality: number
): Promise<Blob> {
  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to compress image to WebP'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

export interface UploadedImageResult {
  image_key: string;
  thumb_key: string;
  url: string;
  thumb_url: string;
}

/**
 * Compresses & resizes image IN THE BROWSER (max 1600px WebP + 400px WebP thumbnail)
 * so Cloudflare Worker CPU stays well under 10ms per request.
 */
export async function compressAndUploadImage(
  file: File,
  folder = 'products'
): Promise<UploadedImageResult> {
  const img = await loadImageBitmap(file);
  const [mainBlob, thumbBlob] = await Promise.all([
    resizeToWebpBlob(img, 1600, 0.85),
    resizeToWebpBlob(img, 400, 0.8),
  ]);

  const formData = new FormData();
  formData.append('folder', folder);
  formData.append('file', new File([mainBlob], 'image.webp', { type: 'image/webp' }));
  formData.append('thumb', new File([thumbBlob], 'thumb.webp', { type: 'image/webp' }));

  return apiFetch<UploadedImageResult>('/api/admin/upload', {
    method: 'POST',
    body: formData,
  });
}
