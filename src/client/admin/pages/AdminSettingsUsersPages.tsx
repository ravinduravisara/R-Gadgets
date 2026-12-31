import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch } from '../../lib/api';
import { useAdminFeedback } from '../components/AdminFeedback';
import { useAdminAuth } from '../AdminAuthContext';

// ============================================================
// BUSINESS & SEO SETTINGS PAGE
// ============================================================

const SETTING_FIELDS: Array<{ key: string; label: string; type?: 'text' | 'textarea' | 'number'; group: string }> = [
  { key: 'business_name', label: 'Business Name', group: 'Brand & Store' },
  { key: 'tagline', label: 'Tagline', group: 'Brand & Store' },
  { key: 'announcement_bar', label: 'Top Promotional Announcement Bar', group: 'Brand & Store' },
  { key: 'whatsapp_number', label: 'WhatsApp Number (+94XXXXXXXXX)', group: 'Contact & Hours' },
  { key: 'telephone', label: 'Telephone Number', group: 'Contact & Hours' },
  { key: 'email', label: 'Contact Email', group: 'Contact & Hours' },
  { key: 'address', label: 'Business Address / Service Area', group: 'Contact & Hours' },
  { key: 'google_maps_url', label: 'Google Maps Link', group: 'Contact & Hours' },
  { key: 'business_hours', label: 'Business Hours', group: 'Contact & Hours' },
  { key: 'facebook_url', label: 'Facebook Page URL', group: 'Social Links' },
  { key: 'instagram_url', label: 'Instagram Profile URL', group: 'Social Links' },
  { key: 'tiktok_url', label: 'TikTok Profile URL', group: 'Social Links' },
  { key: 'free_delivery_threshold_lkr', label: 'Free Delivery Threshold (LKR)', type: 'number', group: 'Delivery & Payments' },
  { key: 'bank_details', label: 'Bank Transfer Account Details', type: 'textarea', group: 'Delivery & Payments' },
  { key: 'seo_default_title', label: 'Default Homepage SEO Title', group: 'SEO Defaults' },
  { key: 'seo_default_description', label: 'Default Homepage SEO Meta Description', type: 'textarea', group: 'SEO Defaults' },
];

export function AdminSettingsPage() {
  const { toast } = useAdminFeedback();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ settings: Record<string, string> }>('/api/admin/settings').then((r) => setSettings(r.settings));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
      toast('Store settings saved & cache updated');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const groups = [...new Set(SETTING_FIELDS.map((f) => f.group))];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Business &amp; SEO Settings</h1>
          <p className="text-sm text-slate-500">All contact details, social links, delivery threshold, bank info &amp; SEO defaults.</p>
        </div>
        <button type="submit" disabled={saving} className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {groups.map((group) => (
        <div key={group} className="rounded-2xl bg-white p-6 border border-slate-200 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#0F172A] border-b border-slate-100 pb-2">
            {group}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {SETTING_FIELDS.filter((f) => f.group === group).map((field) => (
              <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{field.label}</label>
                {field.type === 'textarea' ? (
                  <textarea
                    rows={3}
                    value={settings[field.key] ?? ''}
                    onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                ) : (
                  <input
                    type={field.type || 'text'}
                    value={settings[field.key] ?? ''}
                    onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </form>
  );
}

// ============================================================
// ADMIN USERS PAGE (OWNER ONLY)
// ============================================================

interface AdminUserRow {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'staff';
  is_active: number;
  created_at: string;
}

export function AdminUsersPage() {
  const { user } = useAdminAuth();
  const { toast, confirm } = useAdminFeedback();
  const [items, setItems] = useState<AdminUserRow[]>([]);
  const [form, setForm] = useState({ name: '', email: '', role: 'staff' as 'owner' | 'staff', password: '' });

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: AdminUserRow[] }>('/api/admin/users');
    setItems(res.items);
  }, []);

  useEffect(() => {
    if (user?.role === 'owner') void load();
  }, [user, load]);

  if (user?.role !== 'owner') {
    return <div className="rounded-2xl bg-white p-8 border text-center text-sm text-slate-500">Owner permissions required.</div>;
  }

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify({ ...form, is_active: true }) });
      toast('Staff user created');
      setForm({ name: '', email: '', role: 'staff', password: '' });
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create user', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Admin Users &amp; Staff Logins</h1>
        <p className="text-sm text-slate-500">Create staff logins with secure PBKDF2-hashed passwords.</p>
      </div>

      <form onSubmit={handleAdd} className="rounded-2xl bg-white p-5 border border-slate-200 grid sm:grid-cols-5 gap-3 items-end">
        <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input required type="password" minLength={10} placeholder="Password (10+ chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'owner' | 'staff' })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
          <option value="staff">Staff</option>
          <option value="owner">Owner</option>
        </select>
        <button type="submit" className="rounded-xl bg-[#2563EB] py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + Add User
        </button>
      </form>

      <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
        {items.map((u) => (
          <div key={u.id} className="p-4 flex items-center justify-between gap-4 text-sm">
            <div>
              <div className="font-bold text-[#0F172A]">{u.name}</div>
              <div className="text-xs text-slate-500">{u.email} · <span className="uppercase font-semibold text-[#2563EB]">{u.role}</span></div>
            </div>
            {u.id !== user.id && (
              <button
                type="button"
                onClick={async () => {
                  if (!(await confirm({ title: 'Remove Admin User?', message: `Revoke access for ${u.email}?` }))) return;
                  await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                  toast('User removed');
                  await load();
                }}
                className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-[#EF4444]"
              >
                Delete
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
