import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { formatLkr } from '../../../shared/constants';
import { useStore, type CustomerProfile } from '../StoreContext';
import { TurnstileWidget } from '../components/TurnstileWidget';

// ============================================================
// CUSTOMER LOGIN & REGISTER
// ============================================================

export function CustomerAuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { customer, setCustomer, showToast } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [turnstileToken, setTurnstileToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (customer) return <Navigate to="/account" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: form.email, password: form.password }
          : { name: form.name, email: form.email, phone: form.phone, password: form.password, turnstile_token: turnstileToken || undefined };
      const res = await apiFetch<{ customer: CustomerProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCustomer(res.customer);
      showToast(mode === 'login' ? 'Welcome back!' : 'Account created!');
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {mode === 'login' ? 'Sign In' : 'Create Customer Account'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track orders, save your wishlist, and check out faster.
          </p>
        </div>

        {error && <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#EF4444]">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <>
              <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
              <input required type="tel" placeholder="Phone (+94 7X XXX XXXX)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
            </>
          )}
          <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
          <input required type="password" minLength={8} placeholder="Password (min 8 characters)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
          <TurnstileWidget onToken={setTurnstileToken} />
        <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="text-center text-xs text-slate-500">
          {mode === 'login' ? (
            <>
              New to RGadgets? <Link to="/register" className="font-bold text-[#2563EB] hover:underline">Create an account</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login" className="font-bold text-[#2563EB] hover:underline">Sign in</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// CUSTOMER ACCOUNT PAGE
// ============================================================

export function CustomerAccountPage() {
  const { customer, setCustomer, logoutCustomer, showToast } = useStore();
  const [orders, setOrders] = useState<Array<{ id: number; order_number: string; order_status: string; total_lkr: number; created_at: string; tracking_number: string }>>([]);
  const [profile, setProfile] = useState({
    name: customer?.name || '',
    phone: customer?.phone || '',
    default_address: customer?.default_address || '',
    default_district: customer?.default_district || 'Colombo',
  });

  useEffect(() => {
    if (customer) {
      setProfile({
        name: customer.name,
        phone: customer.phone,
        default_address: customer.default_address,
        default_district: customer.default_district,
      });
      apiFetch<{ items: typeof orders }>('/api/customer/orders').then((r) => setOrders(r.items)).catch(() => {});
    }
  }, [customer]);

  if (!customer) return <Navigate to="/login" replace />;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ customer: CustomerProfile }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
    setCustomer(res.customer);
    showToast('Profile saved');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">My Account</h1>
          <p className="text-xs text-slate-500">{customer.email}</p>
        </div>
        <button type="button" onClick={() => void logoutCustomer()} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
          Sign Out
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={saveProfile} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-bold text-[#0F172A]">Saved Profile &amp; Address</h2>
          <input required placeholder="Full Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input required placeholder="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="Default Delivery Address" value={profile.default_address} onChange={(e) => setProfile({ ...profile, default_address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="District" value={profile.default_district} onChange={(e) => setProfile({ ...profile, default_district: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-bold text-white">Save Profile</button>
        </form>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-bold text-[#0F172A]">Order History ({orders.length})</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No orders placed yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {orders.map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold text-[#0F172A]">{o.order_number}</div>
                    <div className="text-xs text-slate-400">{o.created_at.slice(0, 10)} · {o.order_status.toUpperCase()}</div>
                  </div>
                  <div className="font-bold">{formatLkr(o.total_lkr)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// ORDER TRACKING PAGE
// ============================================================

export function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    order: {
      order_number: string;
      customer_name: string;
      district: string;
      order_status: string;
      payment_method: string;
      payment_status: string;
      total_lkr: number;
      courier_name: string;
      tracking_number: string;
      estimated_delivery_date: string;
    };
    items: Array<{ product_name: string; quantity: number; line_total_lkr: number }>;
    history: Array<{ status: string; note: string; created_at: string }>;
  } | null>(null);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    try {
      const qs = new URLSearchParams({ order_number: orderNumber, phone });
      const res = await apiFetch<NonNullable<typeof result>>(`/api/public/orders/track?${qs}`);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Track Your Order</h1>
        <p className="text-sm text-slate-500 mt-1">Enter your RGadgets Order Number and phone number to check live delivery status.</p>
      </div>

      <form onSubmit={handleTrack} className="rounded-2xl bg-white border border-slate-200 p-6 grid sm:grid-cols-3 gap-3">
        <input required placeholder="Order # (RG-...)" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value.toUpperCase())} className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono" />
        <input required placeholder="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <button type="submit" className="rounded-xl bg-[#2563EB] py-2.5 text-sm font-bold text-white hover:bg-blue-700">
          Track Order
        </button>
      </form>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-[#EF4444] text-center">{error}</div>}

      {result && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
            <div>
              <div className="font-mono font-bold text-lg text-[#0F172A]">{result.order.order_number}</div>
              <div className="text-xs text-slate-500">{result.order.customer_name} · {result.order.district}</div>
            </div>
            <span className="rounded-full bg-blue-100 text-[#2563EB] px-3 py-1 text-xs font-bold uppercase">
              {result.order.order_status}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-400">Courier</div>
              <div className="font-bold mt-0.5">{result.order.courier_name || 'Assigning courier'}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-400">Tracking #</div>
              <div className="font-mono font-bold mt-0.5">{result.order.tracking_number || 'Pending'}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-400">Estimated Delivery</div>
              <div className="font-bold mt-0.5">{result.order.estimated_delivery_date}</div>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase text-slate-500">Order Timeline</h2>
            {result.history.map((h, i) => (
              <div key={i} className="flex justify-between text-xs rounded-lg bg-slate-50 px-3 py-2">
                <span><strong className="uppercase">{h.status}</strong>{h.note ? ` — ${h.note}` : ''}</span>
                <span className="text-slate-400">{h.created_at}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// CONTACT US PAGE
// ============================================================

export function ContactPage() {
  const { settings, buildWhatsAppUrl, showToast } = useStore();
  const [form, setForm] = useState({ name: '', phone: '', email: '', subject: '', message: '' });
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({ ...form, turnstile_token: turnstileToken || undefined }),
      });
      setForm({ name: '', phone: '', email: '', subject: '', message: '' });
      showToast('Thank you! Your message has been sent.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 grid lg:grid-cols-2 gap-8">
      <div className="space-y-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Contact Us</h1>
        <p className="text-sm text-slate-600">
          Need help choosing the right case, tempered glass, or fast charger for your smartphone? Reach out to RGadgets – Powered by RSolutions.
        </p>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3 text-sm">
          <div>
            <div className="text-xs text-slate-400">Telephone</div>
            <a href={`tel:${settings.telephone || '+94700000000'}`} className="font-bold text-[#2563EB] hover:underline">
              {settings.telephone || '+94 7X XXX XXXX'}
            </a>
          </div>
          <div>
            <div className="text-xs text-slate-400">WhatsApp Orders &amp; Support</div>
            <a href={buildWhatsAppUrl('Hi RGadgets! I have a question.')} target="_blank" rel="noreferrer" className="font-bold text-[#22C55E] hover:underline">
              {settings.whatsapp_number || '+94 7X XXX XXXX'} (Chat on WhatsApp →)
            </a>
          </div>
          <div>
            <div className="text-xs text-slate-400">Email</div>
            <a href={`mailto:${settings.email || 'info@example.com'}`} className="font-semibold text-[#0F172A]">
              {settings.email || 'info@example.com'}
            </a>
          </div>
          <div>
            <div className="text-xs text-slate-400">Business Hours</div>
            <div className="font-semibold text-[#0F172A]">{settings.business_hours || 'Monday–Saturday, 9:00 AM – 7:00 PM'}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Service Area</div>
            <div className="text-slate-700">{settings.address || 'Colombo, Sri Lanka (Islandwide Delivery)'}</div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">Send an Enquiry</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <input required placeholder="Your Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
          <input required placeholder="Phone / WhatsApp *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        </div>
        <input type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <input placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <textarea required rows={4} placeholder="How can we help you? *" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <TurnstileWidget onToken={setTurnstileToken} />
        <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">
          {submitting ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}

// ============================================================
// FAQ, BLOG & CMS PAGES
// ============================================================

export function FaqPage() {
  const [faqs, setFaqs] = useState<Array<{ id: number; category: string; question: string; answer: string }>>([]);
  useEffect(() => {
    apiFetch<{ items: typeof faqs }>('/api/public/faqs').then((r) => setFaqs(r.items));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Frequently Asked Questions</h1>
      <div className="space-y-3">
        {faqs.map((f) => (
          <details key={f.id} className="rounded-2xl bg-white border border-slate-200 p-5 group">
            <summary className="cursor-pointer font-bold text-sm text-[#0F172A] list-none flex justify-between">
              <span>{f.question}</span>
              <span className="text-[#2563EB]">+</span>
            </summary>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{f.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export function BlogListPage() {
  const [posts, setPosts] = useState<Array<{ id: number; title: string; slug: string; excerpt: string; cover_thumb_key: string; cover_alt: string; author_name: string; published_at: string }>>([]);
  useEffect(() => {
    apiFetch<{ items: typeof posts }>('/api/public/blog').then((r) => setPosts(r.items));
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Tech Blog &amp; Buying Guides</h1>
        <p className="text-sm text-slate-500 mt-1">Tips on fast charging, battery health, and choosing genuine smartphone accessories.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {posts.map((p) => (
          <Link key={p.id} to={`/blog/${p.slug}`} className="rounded-2xl bg-white border border-slate-200 overflow-hidden hover:shadow-md transition flex flex-col">
            {p.cover_thumb_key && (
              <img src={`/img/${p.cover_thumb_key}`} alt={p.cover_alt || p.title} width={400} height={220} loading="lazy" className="h-44 w-full object-cover" />
            )}
            <div className="p-5 space-y-2 flex-1">
              <div className="text-xs text-slate-400">{p.author_name} · {p.published_at?.slice(0, 10)}</div>
              <h2 className="font-bold text-base text-[#0F172A]">{p.title}</h2>
              <p className="text-xs text-slate-600 line-clamp-3">{p.excerpt}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function BlogDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState<{ title: string; content: string; author_name: string; published_at: string; cover_image_key: string; cover_alt: string } | null>(null);
  useEffect(() => {
    apiFetch<{ post: NonNullable<typeof post> }>(`/api/public/blog/${slug}`).then((r) => setPost(r.post)).catch(() => setPost(null));
  }, [slug]);

  if (!post) return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-slate-500">Loading article...</div>;

  return (
    <article className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link to="/blog" className="text-xs font-bold text-[#2563EB] hover:underline">← Back to Blog</Link>
      <h1 className="text-2xl sm:text-4xl font-bold text-[#0F172A]">{post.title}</h1>
      <div className="text-xs text-slate-500">By {post.author_name} · {post.published_at?.slice(0, 10)}</div>
      {post.cover_image_key && (
        <img src={`/img/${post.cover_image_key}`} alt={post.cover_alt || post.title} width={900} height={500} className="w-full rounded-2xl object-cover" />
      )}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
        {post.content}
      </div>
    </article>
  );
}

export function CmsPageView({ slug }: { slug: string }) {
  const [page, setPage] = useState<{ title: string; content: string; updated_at: string } | null>(null);
  useEffect(() => {
    apiFetch<{ page: NonNullable<typeof page> }>(`/api/public/pages/${slug}`).then((r) => setPage(r.page)).catch(() => setPage(null));
  }, [slug]);

  if (!page) return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-slate-500">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-5">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">{page.title}</h1>
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
        {page.content}
      </div>
    </div>
  );
}
