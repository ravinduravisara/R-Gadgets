import { useRef, useState } from 'react';
import { compressAndUploadImage } from '../../lib/imageUpload';
import { useAdminFeedback } from './AdminFeedback';

export interface ProductImageItem {
  image_key: string;
  thumb_key: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

interface ImageGalleryUploaderProps {
  images: ProductImageItem[];
  onChange: (images: ProductImageItem[]) => void;
  folder?: string;
  single?: boolean;
}

export function ImageGalleryUploader({
  images,
  onChange,
  folder = 'products',
  single = false,
}: ImageGalleryUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const { toast } = useAdminFeedback();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const list = Array.from(files).slice(0, single ? 1 : 10);
      const uploaded: ProductImageItem[] = [];
      for (const file of list) {
        const res = await compressAndUploadImage(file, folder);
        uploaded.push({
          image_key: res.image_key,
          thumb_key: res.thumb_key,
          alt_text: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          sort_order: images.length + uploaded.length,
          is_primary: images.length === 0 && uploaded.length === 0,
        });
      }
      const next = single ? uploaded : [...images, ...uploaded];
      onChange(
        next.map((img, i) => ({
          ...img,
          sort_order: i,
          is_primary: i === 0,
        }))
      );
      toast(`${uploaded.length} image(s) compressed to WebP & uploaded`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Image upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const copy = [...images];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    onChange(copy.map((img, i) => ({ ...img, sort_order: i, is_primary: i === 0 })));
  };

  const removeImage = (index: number) => {
    const copy = images.filter((_, i) => i !== index);
    onChange(copy.map((img, i) => ({ ...img, sort_order: i, is_primary: i === 0 })));
  };

  const updateAlt = (index: number, alt_text: string) => {
    const copy = [...images];
    copy[index] = { ...copy[index], alt_text };
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple={!single}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {uploading ? 'Compressing & Uploading...' : single ? 'Upload Image' : '+ Upload Images'}
        </button>
        <span className="text-xs text-slate-500">
          Auto-compressed in browser to WebP (1600px + 400px thumb). Drag cards to reorder; first image is primary.
        </span>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.image_key}-${idx}`}
              draggable={!single}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) moveImage(dragIndex, idx);
                setDragIndex(null);
              }}
              className={`rounded-xl border p-2.5 bg-slate-50 space-y-2 ${
                idx === 0 ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30' : 'border-slate-200'
              }`}
            >
              <div className="relative aspect-square rounded-lg overflow-hidden bg-white border border-slate-200">
                <img
                  src={`/img/${img.thumb_key || img.image_key}`}
                  alt={img.alt_text || 'Product preview'}
                  className="h-full w-full object-contain"
                />
                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 rounded-md bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white">
                    PRIMARY
                  </span>
                )}
              </div>

              <input
                type="text"
                value={img.alt_text}
                onChange={(e) => updateAlt(idx, e.target.value)}
                placeholder="Alt text (for SEO & accessibility)"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#2563EB] focus:outline-none"
              />

              <div className="flex items-center justify-between gap-1">
                {!single && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, idx - 1)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs hover:bg-slate-100 disabled:opacity-40"
                      title="Move left"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, idx + 1)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs hover:bg-slate-100 disabled:opacity-40"
                      title="Move right"
                    >
                      →
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="ml-auto rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-[#EF4444] hover:bg-red-100"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
