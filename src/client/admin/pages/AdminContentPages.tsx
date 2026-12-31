import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { slugify } from '../../../shared/constants';
import { useAdminFeedback } from '../components/AdminFeedback';
import { ImageGalleryUploader } from '../components/ImageGalleryUploader';

// ============================================================
// BANNERS PAGE
// ============================================================

interface BannerRow {
  id: number;
  title: string;
  subtitle: string;
  badge_text: string;
  cta_text: string;
  cta_url: string;
  image_key: string;
  thumb_key: string;
  image_alt: string;
  placement: 'hero' | 'promo' | 'announcement';
  sort_order: number;
  is_active: number;
}

export function AdminBannersPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<BannerRow[]>([]);
  const [editing, setEditing] = useState<Partial<BannerRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: BannerRow[] }>('/api/admin/banners');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      title: editing.title || '',
      subtitle: editing.subtitle || '',
      badge_text: editing.badge_text || '',
      cta_text: editing.cta_text || 'Shop Now',
      cta_url: editing.cta_url || '/shop',
      image_key: editing.image_key || '',
      thumb_key: editing.thumb_key || '',
      image_alt: editing.image_alt || '',
      placement: editing.placement || 'hero',
      sort_order: Number(editing.sort_order ?? 0),
      is_active: Boolean(editing.is_active ?? true),
    };
    if (editing.id) {
      await apiFetch(`/api/admin/banners/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/banners', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('Banner saved');
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Banners &amp; Hero Promotions</h1>
          <p className="text-sm text-slate-500">Update homepage hero banners and promotional strips anytime.</p>
        </div>
        <button type="button" onClick={() => setEditing({ placement: 'hero', cta_text: 'Shop Now', cta_url: '/shop', is_active: 1, sort_order: items.length + 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          + Add Banner
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {items.map((b) => (
          <div key={b.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-blue-100 text-[#2563EB] px-2.5 py-0.5 text-xs font-bold uppercase">{b.placement}</span>
              <span className={`text-xs font-semibold ${b.is_active ? 'text-[#22C55E]' : 'text-slate-400'}`}>
                {b.is_active ? 'Active' : 'Hidden'}
              </span>
            </div>
            {b.image_key && (
              <img src={`/img/${b.thumb_key || b.image_key}`} alt={b.image_alt || b.title} className="h-32 w-full object-cover rounded-xl" />
            )}
            <div>
              <h3 className="font-bold text-[#0F172A]">{b.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{b.subtitle}</p>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(b)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
              <button
                type="button"
                onClick={async () => {
                  if (!(await confirm({ title: 'Delete Banner?', message: `Delete "${b.title}"?` }))) return;
                  await apiFetch(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
                  toast('Banner deleted');
                  await load();
                }}
                className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4">
          <form onSubmit={handleSave} className="mx-auto my-8 max-w-xl rounded-2xl bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">{editing.id ? 'Edit Banner' : 'Add Banner'}</h2>
            <input required placeholder="Headline Title" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={2} placeholder="Subtitle" value={editing.subtitle || ''} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Badge (e.g. FLASH SALE)" value={editing.badge_text || ''} onChange={(e) => setEditing({ ...editing, badge_text: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <select value={editing.placement || 'hero'} onChange={(e) => setEditing({ ...editing, placement: e.target.value as BannerRow['placement'] })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="hero">Hero Banner</option>
                <option value="promo">Promo Strip</option>
                <option value="announcement">Announcement</option>
              </select>
              <input placeholder="CTA Button Text" value={editing.cta_text || ''} onChange={(e) => setEditing({ ...editing, cta_text: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="CTA URL (e.g. /shop)" value={editing.cta_url || ''} onChange={(e) => setEditing({ ...editing, cta_url: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <ImageGalleryUploader
              single
              folder="banners"
              images={editing.image_key ? [{ image_key: editing.image_key, thumb_key: editing.thumb_key || editing.image_key, alt_text: editing.image_alt || '', sort_order: 0, is_primary: true }] : []}
              onChange={(imgs) => setEditing({ ...editing, image_key: imgs[0]?.image_key || '', thumb_key: imgs[0]?.thumb_key || '', image_alt: imgs[0]?.alt_text || '' })}
            />
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })} />
              Active
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================
// ENQUIRIES PAGE
// ============================================================

interface EnquiryRow {
  id: number;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  product_name: string | null;
  status: 'new' | 'read' | 'replied';
  created_at: string;
}

export function AdminEnquiriesPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<EnquiryRow[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: EnquiryRow[] }>('/api/admin/enquiries');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: number, status: 'new' | 'read' | 'replied') => {
    await apiFetch(`/api/admin/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast(`Marked as ${status}`);
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Customer Enquiries</h1>
        <p className="text-sm text-slate-500">Messages submitted via Contact Us and Product Enquiry forms.</p>
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 border border-slate-200 text-center text-sm text-slate-500">
            No enquiries yet.
          </div>
        ) : (
          items.map((e) => (
            <div key={e.id} className="rounded-2xl bg-white p-5 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#0F172A]">{e.name}</span>
                  <span className="text-xs text-slate-500 ml-2">{e.phone} · {e.email}</span>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${e.status === 'new' ? 'bg-amber-100 text-amber-800' : e.status === 'replied' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                  {e.status}
                </span>
              </div>
              {e.product_name && <div className="text-xs font-semibold text-[#2563EB]">Product: {e.product_name}</div>}
              {e.subject && <div className="text-sm font-semibold text-slate-700">{e.subject}</div>}
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{e.message}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-400">{e.created_at}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => updateStatus(e.id, 'read')} className="rounded-lg border px-3 py-1 font-semibold">Mark Read</button>
                  <button type="button" onClick={() => updateStatus(e.id, 'replied')} className="rounded-lg bg-[#22C55E] text-white px-3 py-1 font-semibold">Mark Replied</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirm({ title: 'Delete Enquiry?', message: `Delete message from ${e.name}?` }))) return;
                      await apiFetch(`/api/admin/enquiries/${e.id}`, { method: 'DELETE' });
                      toast('Enquiry deleted');
                      await load();
                    }}
                    className="rounded-lg bg-red-50 px-3 py-1 font-semibold text-[#EF4444]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================
// CUSTOMER REVIEWS PAGE
// ============================================================

interface ReviewRow {
  id: number;
  product_name: string;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: number;
  is_approved: number;
  created_at: string;
}

export function AdminReviewsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<ReviewRow[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: ReviewRow[] }>('/api/admin/reviews');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (id: number, patch: { is_approved?: boolean; is_verified_purchase?: boolean }) => {
    await apiFetch(`/api/admin/reviews/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    toast('Review updated');
    await load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Customer Reviews</h1>
        <p className="text-sm text-slate-500">Approve genuine customer reviews before they appear on the storefront.</p>
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 border border-slate-200 text-center text-sm text-slate-500">No reviews submitted yet.</div>
        ) : (
          items.map((r) => (
            <div key={r.id} className="rounded-2xl bg-white p-5 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#0F172A]">{r.author_name}</span>
                  <span className="ml-2 text-amber-500">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                  <span className="ml-2 text-xs text-slate-400">on {r.product_name}</span>
                </div>
                <div className="flex gap-1.5">
                  {r.is_verified_purchase ? <span className="rounded-full bg-cyan-100 text-cyan-800 px-2.5 py-0.5 text-xs font-semibold">Verified Buyer</span> : null}
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.is_approved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                    {r.is_approved ? 'Approved' : 'Pending'}
                  </span>
                </div>
              </div>
              {r.title && <div className="text-sm font-semibold">{r.title}</div>}
              <p className="text-sm text-slate-600">{r.comment}</p>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
                <button type="button" onClick={() => toggle(r.id, { is_approved: !r.is_approved })} className="rounded-lg border px-3 py-1 font-semibold">
                  {r.is_approved ? 'Unapprove' : 'Approve'}
                </button>
                <button type="button" onClick={() => toggle(r.id, { is_verified_purchase: !r.is_verified_purchase })} className="rounded-lg border px-3 py-1 font-semibold">
                  Toggle Verified
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!(await confirm({ title: 'Delete Review?', message: 'Permanently delete this review?' }))) return;
                    await apiFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                    toast('Review deleted');
                    await load();
                  }}
                  className="rounded-lg bg-red-50 px-3 py-1 font-semibold text-[#EF4444]"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================
// BLOG PAGE
// ============================================================

interface BlogRow {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image_key: string;
  cover_thumb_key: string;
  cover_alt: string;
  author_name: string;
  is_published: number;
  seo_title: string;
  seo_description: string;
}

export function AdminBlogPage() {
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<BlogRow[]>([]);
  const [editing, setEditing] = useState<Partial<BlogRow> | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: BlogRow[] }>('/api/admin/blog');
    setItems(res.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload = {
      title: editing.title || '',
      slug: editing.slug || slugify(editing.title || ''),
      excerpt: editing.excerpt || '',
      content: editing.content || '',
      cover_image_key: editing.cover_image_key || '',
      cover_thumb_key: editing.cover_thumb_key || '',
      cover_alt: editing.cover_alt || '',
      author_name: editing.author_name || 'RGadgets Team',
      tags: [],
      is_published: Boolean(editing.is_published),
      seo_title: editing.seo_title || '',
      seo_description: editing.seo_description || '',
    };
    if (editing.id) {
      await apiFetch(`/api/admin/blog/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/blog', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('Blog post saved');
    setEditing(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Blog &amp; Buying Guides</h1>
          <p className="text-sm text-slate-500">Publish SEO-friendly smartphone accessory guides for Sri Lankan buyers.</p>
        </div>
        <button type="button" onClick={() => setEditing({ author_name: 'RGadgets Team', is_published: 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          + New Article
        </button>
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
        {items.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-[#0F172A]">{p.title}</div>
              <div className="text-xs text-slate-400">/{p.slug} · {p.is_published ? 'Published' : 'Draft'}</div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(p)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
              <button
                type="button"
                onClick={async () => {
                  if (!(await confirm({ title: 'Delete Article?', message: `Delete "${p.title}"?` }))) return;
                  await apiFetch(`/api/admin/blog/${p.id}`, { method: 'DELETE' });
                  toast('Deleted');
                  await load();
                }}
                className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4">
          <form onSubmit={handleSave} className="mx-auto my-8 max-w-2xl rounded-2xl bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">{editing.id ? 'Edit Article' : 'New Article'}</h2>
            <input required placeholder="Article Title" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value, slug: editing.id ? editing.slug : slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="slug" value={editing.slug || ''} onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            <textarea rows={2} placeholder="Short Excerpt" value={editing.excerpt || ''} onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea required rows={8} placeholder="Full Article Content" value={editing.content || ''} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <ImageGalleryUploader
              single
              folder="blog"
              images={editing.cover_image_key ? [{ image_key: editing.cover_image_key, thumb_key: editing.cover_thumb_key || editing.cover_image_key, alt_text: editing.cover_alt || '', sort_order: 0, is_primary: true }] : []}
              onChange={(imgs) => setEditing({ ...editing, cover_image_key: imgs[0]?.image_key || '', cover_thumb_key: imgs[0]?.thumb_key || '', cover_alt: imgs[0]?.alt_text || '' })}
            />
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.is_published)} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked ? 1 : 0 })} />
              Published
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================
// CMS PAGES & FAQS
// ============================================================

interface CmsPageRow {
  slug: string;
  title: string;
  content: string;
  seo_title: string;
  seo_description: string;
  is_published: number;
}

interface FaqRow {
  id: number;
  category: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: number;
}

export function AdminCmsAndFaqsPage() {
  const { toast, confirm } = useAdminFeedback();
  const [tab, setTab] = useState<'pages' | 'faqs'>('pages');
  const [pages, setPages] = useState<CmsPageRow[]>([]);
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [editingPage, setEditingPage] = useState<CmsPageRow | null>(null);
  const [editingFaq, setEditingFaq] = useState<Partial<FaqRow> | null>(null);

  const load = useCallback(async () => {
    const [p, f] = await Promise.all([
      apiFetch<{ items: CmsPageRow[] }>('/api/admin/pages'),
      apiFetch<{ items: FaqRow[] }>('/api/admin/faqs'),
    ]);
    setPages(p.items);
    setFaqs(f.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const savePage = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    await apiFetch(`/api/admin/pages/${editingPage.slug}`, {
      method: 'PUT',
      body: JSON.stringify({ ...editingPage, is_published: Boolean(editingPage.is_published) }),
    });
    toast('Page updated');
    setEditingPage(null);
    await load();
  };

  const saveFaq = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    const payload = {
      category: editingFaq.category || 'General',
      question: editingFaq.question || '',
      answer: editingFaq.answer || '',
      sort_order: Number(editingFaq.sort_order ?? 0),
      is_published: Boolean(editingFaq.is_published ?? true),
    };
    if (editingFaq.id) {
      await apiFetch(`/api/admin/faqs/${editingFaq.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/admin/faqs', { method: 'POST', body: JSON.stringify(payload) });
    }
    toast('FAQ saved');
    setEditingFaq(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Website Pages &amp; FAQs</h1>
          <p className="text-sm text-slate-500">Edit About Us, Delivery, Warranty, Return, Privacy, Terms &amp; FAQs.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('pages')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'pages' ? 'bg-[#0F172A] text-white' : 'bg-white border'}`}>
            Policy &amp; Info Pages ({pages.length})
          </button>
          <button type="button" onClick={() => setTab('faqs')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'faqs' ? 'bg-[#0F172A] text-white' : 'bg-white border'}`}>
            FAQs ({faqs.length})
          </button>
        </div>
      </div>

      {tab === 'pages' ? (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {pages.map((p) => (
            <div key={p.slug} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-[#0F172A]">{p.title}</div>
                <div className="text-xs font-mono text-slate-400">/{p.slug}</div>
              </div>
              <button type="button" onClick={() => setEditingPage(p)} className="rounded-lg border px-4 py-1.5 text-xs font-semibold">
                Edit Content
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <button type="button" onClick={() => setEditingFaq({ category: 'General', is_published: 1, sort_order: faqs.length + 1 })} className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
            + Add FAQ
          </button>
          <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
            {faqs.map((f) => (
              <div key={f.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#2563EB]">{f.category}</div>
                  <div className="font-bold text-[#0F172A]">{f.question}</div>
                  <p className="text-xs text-slate-600 mt-1">{f.answer}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => setEditingFaq(f)} className="rounded-lg border px-3 py-1 text-xs font-semibold">Edit</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirm({ title: 'Delete FAQ?', message: `Delete "${f.question}"?` }))) return;
                      await apiFetch(`/api/admin/faqs/${f.id}`, { method: 'DELETE' });
                      toast('FAQ deleted');
                      await load();
                    }}
                    className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {editingPage && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/60 p-4">
          <form onSubmit={savePage} className="mx-auto my-8 max-w-2xl rounded-2xl bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">Edit /{editingPage.slug}</h2>
            <input required value={editingPage.title} onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={10} value={editingPage.content} onChange={(e) => setEditingPage({ ...editingPage, content: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid sm:grid-cols-2 gap-3">
              <input placeholder="SEO Title" value={editingPage.seo_title} onChange={(e) => setEditingPage({ ...editingPage, seo_title: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input placeholder="SEO Description" value={editingPage.seo_description} onChange={(e) => setEditingPage({ ...editingPage, seo_description: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingPage(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save Page</button>
            </div>
          </form>
        </div>
      )}

      {editingFaq && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={saveFaq} className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-3">
            <h2 className="text-lg font-bold">{editingFaq.id ? 'Edit FAQ' : 'Add FAQ'}</h2>
            <input required placeholder="Category (e.g. Delivery, Warranty)" value={editingFaq.category || ''} onChange={(e) => setEditingFaq({ ...editingFaq, category: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Question" value={editingFaq.question || ''} onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea required rows={4} placeholder="Answer" value={editingFaq.answer || ''} onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingFaq(null)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white">Save FAQ</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
