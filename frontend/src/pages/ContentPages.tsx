import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Headphones,
  Languages,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
  Search,
  Sparkles,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import { apiRequest, organizeDescriptionHtml } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { SeoHead } from '../components/ui/SeoHead';
import { Accordion } from '../components/ui/Accordion';
import { OptimizedImage } from '../components/ui/OptimizedImage';
import type { BlogPost, CmsItem } from '../types/commerce';

export const PolicyPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { data: page, isLoading } = useQuery({
    queryKey: ['cms-page', slug],
    queryFn: async () => (await apiRequest<CmsItem>(`/cms/pages/${slug}`)).data,
  });

  if (isLoading) return <div className="container-page py-16">Loading page...</div>;
  if (!page) return <div className="container-page py-16">Page not found.</div>;

  return (
    <div className="container-page py-8 sm:py-12 max-w-4xl">
      <SeoHead title={`${page.title} | Ayuntra Nutrition`} description={page.subtitle || page.title} canonicalPath={`/${slug}`} />
      <Breadcrumbs items={[{ label: page.title }]} />
      <article className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-10 space-y-5">
        <div>
          {page.subtitle && <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{page.subtitle}</span>}
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D] mt-1">{page.title}</h1>
        </div>
        <div
          className="prose prose-sm sm:prose-base max-w-none text-[#111D18] space-y-4 leading-relaxed [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_a]:text-[#9F5B2A] [&_a]:underline [&_strong]:font-bold [&_img]:rounded-2xl [&_img]:my-4"
          dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(page.body || '') }}
        />
      </article>
    </div>
  );
};

export const DynamicPolicyPage: React.FC = () => {
  const { slug = '' } = useParams();
  return <PolicyPage slug={slug} />;
};

export const AboutPage: React.FC = () => <PolicyPage slug="about" />;

export const ContactPage: React.FC = () => {
  const { pushToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/contact', { method: 'POST', body: JSON.stringify(form) });
      pushToast('Inquiry received! Our clinical care team will reply within 24 hours.');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Unable to send message', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Contact Us | Ayuntra Nutrition" description="Reach our clinical nutrition and order support team." canonicalPath="/contact" />
      <Breadcrumbs items={[{ label: 'Contact Us' }]} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 rounded-3xl bg-[#0F241D] text-[#FBF9F5] p-6 sm:p-8 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E5BA68]">Care & Clinical Desk</span>
            <h1 className="font-display text-3xl font-bold mt-1">We’re Here to Help</h1>
            <p className="text-sm text-[#BFD4CB] mt-2 leading-relaxed">
              Questions about ingredient COAs, stacking protocols, or bulk clinic orders? Reach our team directly.
            </p>
          </div>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Email</div>
                <div className="text-[#BFD4CB]">ayuntranutrition2025@gmail.com</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Phone (Mon–Sat, 9 AM – 7 PM IST)</div>
                <div className="text-[#BFD4CB]">+91 93110 47121</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Headquarters</div>
                <div className="text-[#BFD4CB]">Office No. BH-817-818, 8th Floor, Puri Business Hub, Sector 81, Faridabad, Haryana - 121004, India</div>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="lg:col-span-7 rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0F241D]">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your Full Name"
              className="min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            />
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email Address"
              className="min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            />
          </div>
          <input
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Subject (Order Support, Dosing, Wholesale...)"
            className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
          />
          <textarea
            required
            rows={5}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="How can our team assist you?"
            className="w-full rounded-xl border border-[#D4CBB8] p-3.5 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] rounded-full bg-[#0F241D] px-8 text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer"
          >
            {busy ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { data: faqs = [] } = useQuery({
    queryKey: ['cms', 'faqs'],
    queryFn: async () => (await apiRequest<CmsItem[]>('/cms/faqs')).data,
  });

  return (
    <div className="container-page py-8 sm:py-12 max-w-4xl">
      <SeoHead title="Frequently Asked Questions | Ayuntra Nutrition" description="Answers on lab testing, clinical dosing, shipping, and COD." canonicalPath="/faqs" />
      <Breadcrumbs items={[{ label: 'FAQs' }]} />
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D] mb-6">Clinical & Delivery FAQs</h1>
      <Accordion items={faqs.map((f) => ({ id: f.id, title: f.title, subtitle: f.subtitle, body: f.body || '' }))} />
    </div>
  );
};

export const BlogPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ['blog-posts'],
    queryFn: async () => (await apiRequest<BlogPost[]>('/blog')).data,
  });

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean)))],
    [posts],
  );

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const catOk = selectedCategory === 'All' || p.category === selectedCategory;
      const searchOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.excerpt || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [posts, search, selectedCategory]);

  const showLead = selectedCategory === 'All' && !search.trim() && filteredPosts.length > 0;
  const leadPost = showLead ? filteredPosts[0] : null;
  const gridPosts = showLead ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div className="bg-[#FBF9F5] min-h-[70vh]">
      <SeoHead
        title="Clinical Journal | Ayuntra Nutrition"
        description="Evidence-based guides on Ayurvedic adaptogens, nutrition, and lab transparency."
        canonicalPath="/blog"
      />

      {/* Editorial Journal Header */}
      <section className="relative overflow-hidden bg-[#0F241D] text-[#FBF9F5]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 h-72 w-72 rounded-full bg-[#C9933B]/15 blur-3xl"
        />
        <div className="container-page relative pt-6 pb-12 sm:pb-14">
          <div className="[&_nav]:text-[#BFD4CB] [&_a]:text-[#BFD4CB] [&_a:hover]:text-white">
            <Breadcrumbs items={[{ label: 'Journal' }]} />
          </div>

          <div className="mt-4 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5BA68]/40 bg-white/8 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5BA68]">
                <BookOpen className="h-3.5 w-3.5" /> THE AYUNTRA JOURNAL
              </span>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
                Clinical Research &amp; Wellness Guides
              </h1>
              <p className="text-sm sm:text-base text-[#D6E4DD] leading-relaxed">
                Thoughtful articles combining modern nutritional science and Ayurvedic wisdom — read or listen with our
                conversational natural-voice narration.
              </p>
            </div>

            <div className="w-full lg:w-80 shrink-0">
              <div className="relative">
                <Search className="h-4 w-4 text-[#A9C2B7] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search articles, topics..."
                  className="w-full min-h-[46px] rounded-full border border-white/20 bg-white/10 pl-11 pr-4 text-sm text-white placeholder:text-[#A9C2B7] focus:border-[#E5BA68] focus:outline-none backdrop-blur-xs"
                />
              </div>
            </div>
          </div>

          {categories.length > 1 && (
            <div className="mt-7 flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[36px] rounded-full px-4 text-xs font-bold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#C9933B] text-[#0F241D]'
                      : 'border border-white/20 bg-white/5 text-[#DCE8E2] hover:bg-white/12'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="container-page py-10 sm:py-14 space-y-10">
        {isLoading ? (
          <div className="rounded-3xl border border-[#E2D8C4] bg-white p-12 text-center text-sm text-[#4D5E57]">
            Loading clinical articles...
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-3xl border border-[#E2D8C4] bg-white p-12 text-center space-y-3">
            <BookOpen className="h-10 w-10 mx-auto text-[#9F5B2A]/60" />
            <p className="text-sm sm:text-base text-[#4D5E57]">No articles match your filter.</p>
          </div>
        ) : (
          <>
            {/* Featured Lead Article */}
            {leadPost && (
              <article className="group rounded-[2rem] border border-[#E6DEC8] bg-white overflow-hidden shadow-sm hover:shadow-xl transition-all grid grid-cols-1 lg:grid-cols-12">
                <Link to={`/blog/${leadPost.slug}`} className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[360px] bg-[#F4EFE6] overflow-hidden relative">
                  <OptimizedImage
                    src={leadPost.image_url || '/images/prod-ashwagandha.svg'}
                    alt={leadPost.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#0F241D]/90 backdrop-blur-xs px-3 py-1 text-[11px] font-bold text-[#E5BA68]">
                    <Sparkles className="h-3 w-3" /> Featured Guide
                  </span>
                </Link>

                <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="rounded-full bg-[#EFE7D8] px-3 py-1 font-bold uppercase tracking-wider text-[10px] text-[#9F5B2A]">
                        {leadPost.category}
                      </span>
                      {leadPost.read_time && (
                        <span className="inline-flex items-center gap-1 text-[#4D5E57]">
                          <Clock className="h-3.5 w-3.5" /> {leadPost.read_time}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[#0F241D] font-semibold">
                        <Headphones className="h-3.5 w-3.5 text-[#9F5B2A]" /> Listen Mode
                      </span>
                    </div>

                    <Link to={`/blog/${leadPost.slug}`} className="block">
                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F241D] group-hover:text-[#9F5B2A] transition-colors leading-snug">
                        {leadPost.title}
                      </h2>
                    </Link>
                    <p className="text-sm sm:text-base text-[#4D5E57] leading-relaxed line-clamp-3">
                      {leadPost.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#EFE7D8] flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#4D5E57]">
                      <div className="font-bold text-[#0F241D]">{leadPost.author_name || 'Ayuntra Clinical Editorial'}</div>
                      <div>{new Date(leadPost.published_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                    </div>
                    <Link
                      to={`/blog/${leadPost.slug}`}
                      className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-6 text-xs sm:text-sm font-bold text-white hover:bg-[#193A2F] transition-colors"
                    >
                      <span>Read &amp; Listen</span>
                      <ArrowRight className="h-4 w-4 text-[#E5BA68]" />
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {/* Remaining Articles Grid */}
            {gridPosts.length > 0 && (
              <div
                className={`grid grid-cols-1 ${
                  gridPosts.length === 1
                    ? 'max-w-lg'
                    : gridPosts.length === 2
                      ? 'md:grid-cols-2'
                      : 'md:grid-cols-2 lg:grid-cols-3'
                } gap-6`}
              >
                {gridPosts.map((post) => (
                  <article
                    key={post.id}
                    className="group rounded-3xl border border-[#E6DEC8] bg-white overflow-hidden flex flex-col justify-between shadow-xs hover:-translate-y-1 hover:shadow-xl hover:border-[#C9933B]/60 transition-all duration-300"
                  >
                    <div>
                      <Link to={`/blog/${post.slug}`} className="block aspect-[16/10] bg-[#F4EFE6] overflow-hidden relative">
                        <OptimizedImage
                          src={post.image_url || '/images/prod-ashwagandha.svg'}
                          alt={post.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-xs px-2.5 py-1 text-[10px] font-bold text-[#0F241D]">
                          <Headphones className="h-3 w-3 text-[#9F5B2A]" /> Audio Ready
                        </span>
                      </Link>
                      <div className="p-5 sm:p-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-[#9F5B2A]">{post.category}</span>
                          {post.read_time && <span className="text-[#4D5E57]">{post.read_time}</span>}
                        </div>
                        <Link to={`/blog/${post.slug}`} className="block">
                          <h2 className="font-display text-xl font-bold text-[#0F241D] group-hover:text-[#9F5B2A] transition-colors leading-snug line-clamp-2">
                            {post.title}
                          </h2>
                        </Link>
                        <p className="text-sm text-[#4D5E57] line-clamp-3 leading-relaxed">{post.excerpt}</p>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-[#EFE7D8] flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#4D5E57] truncate">
                        {post.author_name || 'Ayuntra Editorial'}
                      </span>
                      <Link
                        to={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F241D] group-hover:text-[#9F5B2A] shrink-0"
                      >
                        <span>Read Article</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

type VoicePersona = 'male' | 'female';

interface SpokenClause {
  text: string;
  lang: 'en-IN' | 'hi-IN';
  pauseAfterMs: number;
  words: number;
}

function detectTextLanguage(text: string): 'en-IN' | 'hi-IN' {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g);
  if (devanagariMatches && devanagariMatches.length >= 2) return 'hi-IN';
  return 'en-IN';
}

function normalizeTextForHumanSpeech(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s*–\s*/g, ', ')
    .replace(/&/g, ' and ')
    .replace(/(\d+)\s*%/g, '$1 percent')
    .replace(/\be\.g\./gi, 'for example')
    .replace(/\bi\.e\./gi, 'that is')
    .replace(/\bvs\.?/gi, 'versus')
    .replace(/\bmg\b/gi, ' milligrams')
    .replace(/\bmcg\b/gi, ' micrograms')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDurationSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.max(0, Math.round(totalSeconds % 60));
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function selectConversationalVoice(
  allVoices: SpeechSynthesisVoice[],
  persona: VoicePersona,
  lang: 'en-IN' | 'hi-IN',
): { voice: SpeechSynthesisVoice | null; pitch: number } {
  if (!allVoices.length) return { voice: null, pitch: persona === 'male' ? 0.94 : 1.02 };

  const femaleHints = ['neerja', 'heera', 'swara', 'lekha', 'veena', 'aria', 'jenny', 'samantha', 'sonia', 'female', 'woman', 'kavya', 'ananya', 'aditi', 'raveena'];
  const maleHints = ['prabhat', 'madhur', 'rishi', 'ravi', 'guy', 'ryan', 'daniel', 'christopher', 'male', 'man', 'alex', 'mark', 'david'];

  const isTargetLang = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase();
    return lang === 'hi-IN' ? l.startsWith('hi') : l.startsWith('en-in') || l.startsWith('en');
  };

  const candidates = allVoices.filter(isTargetLang);
  const pool = candidates.length > 0 ? candidates : allVoices;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const n = v.name.toLowerCase();
    const l = v.lang.toLowerCase();
    let score = 0;

    // Language & Indian accent priority
    if (lang === 'hi-IN') {
      if (l === 'hi-in' || l.startsWith('hi')) score += 120;
    } else {
      if (l === 'en-in' || l.startsWith('en-in')) score += 110;
      else if (l.startsWith('en-gb')) score += 55;
      else if (l.startsWith('en')) score += 40;
    }

    // Neural / human quality voice priority
    if (n.includes('natural') || n.includes('neural')) score += 90;
    if (n.includes('online')) score += 60;
    if (!v.localService) score += 25;
    if (n.includes('google')) score += 35;

    // Gender persona match
    const matchesFemale = femaleHints.some((h) => n.includes(h));
    const matchesMale = maleHints.some((h) => h && n.includes(h));
    if (persona === 'female') {
      if (matchesFemale) score += 80;
      if (matchesMale) score -= 50;
    } else {
      if (matchesMale) score += 80;
      if (matchesFemale) score -= 50;
    }
    return score;
  };

  const best = [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
  const bestName = (best?.name || '').toLowerCase();
  const hasNativeMale = maleHints.some((h) => h && bestName.includes(h));
  const hasNativeFemale = femaleHints.some((h) => bestName.includes(h));

  // Keep pitch strictly in a natural human conversational range (never robotic)
  let pitch = 1.0;
  if (persona === 'male') {
    pitch = hasNativeMale ? 0.97 : 0.92;
  } else {
    pitch = hasNativeFemale ? 1.01 : 1.05;
  }

  return { voice: best, pitch };
}

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { data: post, isLoading } = useQuery({
    queryKey: ['blog-post', slug],
    queryFn: async () => (await apiRequest<BlogPost>(`/blog/${slug}`)).data,
  });

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [persona, setPersona] = useState<VoicePersona>('male');
  const [rate, setRate] = useState<number>(0.98);
  const [speechState, setSpeechState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeClauseIdx, setActiveClauseIdx] = useState<number>(0);
  const [readScrollPct, setReadScrollPct] = useState<number>(0);
  const cancelledRef = useRef(false);
  const pauseTimerRef = useRef<number | null>(null);

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY;
      const max = doc.scrollHeight - window.innerHeight;
      setReadScrollPct(max > 0 ? Math.min(100, Math.round((scrollTop / max) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!speechSupported) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      cancelledRef.current = true;
      if (pauseTimerRef.current) window.clearTimeout(pauseTimerRef.current);
      window.speechSynthesis.cancel();
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [speechSupported, slug]);

  const { clauses, totalWords, detectedLanguageLabel } = useMemo(() => {
    if (!post) return { clauses: [] as SpokenClause[], totalWords: 0, detectedLanguageLabel: 'Indian English' };

    const result: SpokenClause[] = [];
    const addSegment = (rawText: string, pauseAfterMs: number) => {
      const cleaned = normalizeTextForHumanSpeech(rawText);
      if (!cleaned) return;
      const sentences = cleaned.match(/[^.!?।]+[.!?।]?/g) || [cleaned];
      let buf = '';
      for (const s of sentences) {
        if ((buf + ' ' + s).length > 175 && buf) {
          const text = buf.trim();
          result.push({
            text,
            lang: detectTextLanguage(text),
            pauseAfterMs: 180,
            words: text.split(/\s+/).filter(Boolean).length,
          });
          buf = s;
        } else {
          buf = `${buf} ${s}`.trim();
        }
      }
      if (buf.trim()) {
        const text = buf.trim();
        result.push({
          text,
          lang: detectTextLanguage(text),
          pauseAfterMs,
          words: text.split(/\s+/).filter(Boolean).length,
        });
      }
    };

    addSegment(post.title, 420);
    if (post.excerpt) addSegment(post.excerpt, 340);

    if (typeof document !== 'undefined') {
      const container = document.createElement('div');
      container.innerHTML = organizeDescriptionHtml(post.content || '');
      const blocks = container.querySelectorAll('h1, h2, h3, h4, p, li, blockquote');
      if (blocks.length > 0) {
        blocks.forEach((el) => {
          const tag = el.tagName.toLowerCase();
          const txt = el.textContent || '';
          const pauseMs = tag.startsWith('h') ? 380 : tag === 'li' ? 240 : 280;
          addSegment(txt, pauseMs);
        });
      } else {
        addSegment(container.textContent || '', 260);
      }
    }

    const words = result.reduce((acc, c) => acc + c.words, 0);
    const hasHi = result.some((c) => c.lang === 'hi-IN');
    const hasEn = result.some((c) => c.lang === 'en-IN');
    const langLbl = hasHi && hasEn ? 'Auto: Hindi & Indian English' : hasHi ? 'Auto: Hindi (हिन्दी)' : 'Auto: Indian English';

    return { clauses: result, totalWords: words, detectedLanguageLabel: langLbl };
  }, [post]);

  const estimatedTotalSec = useMemo(
    () => Math.max(15, Math.round((totalWords / (152 * rate)) * 60)),
    [totalWords, rate],
  );

  const spokenWordsRatio = useMemo(() => {
    if (clauses.length === 0 || speechState === 'idle') return 0;
    const doneWords = clauses.slice(0, activeClauseIdx).reduce((acc, c) => acc + c.words, 0);
    return totalWords > 0 ? Math.min(1, doneWords / totalWords) : 0;
  }, [clauses, activeClauseIdx, totalWords, speechState]);

  const clearScheduledPause = () => {
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  const stopSpeech = () => {
    if (!speechSupported) return;
    cancelledRef.current = true;
    clearScheduledPause();
    window.speechSynthesis.cancel();
    setSpeechState('idle');
    setActiveClauseIdx(0);
  };

  const speakFromClause = (
    startIdx: number,
    activePersona: VoicePersona = persona,
    playbackRate: number = rate,
  ) => {
    if (!speechSupported || clauses.length === 0) return;
    cancelledRef.current = false;
    clearScheduledPause();
    window.speechSynthesis.cancel();

    const speakIdx = (idx: number) => {
      if (cancelledRef.current || idx >= clauses.length) {
        setSpeechState('idle');
        setActiveClauseIdx(0);
        return;
      }

      setActiveClauseIdx(idx);
      const clause = clauses[idx];
      const utter = new SpeechSynthesisUtterance(clause.text);
      const { voice, pitch } = selectConversationalVoice(voices, activePersona, clause.lang);

      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = clause.lang;
      }

      // Micro-prosody variation keeps conversational warmth without sounding mechanical
      utter.rate = Math.min(1.05, Math.max(0.95, playbackRate));
      utter.pitch = pitch;

      utter.onend = () => {
        if (cancelledRef.current) return;
        pauseTimerRef.current = window.setTimeout(() => {
          if (!cancelledRef.current) speakIdx(idx + 1);
        }, clause.pauseAfterMs);
      };
      utter.onerror = (ev) => {
        if (ev.error === 'interrupted' || ev.error === 'canceled') return;
        setSpeechState('idle');
      };

      window.speechSynthesis.speak(utter);
    };

    setSpeechState('playing');
    speakIdx(startIdx);
  };

  const handlePlay = () => {
    if (speechState === 'paused') {
      handleResume();
      return;
    }
    speakFromClause(0);
  };

  const handlePause = () => {
    if (!speechSupported || speechState !== 'playing') return;
    clearScheduledPause();
    window.speechSynthesis.pause();
    setSpeechState('paused');
  };

  const handleResume = () => {
    if (!speechSupported || speechState !== 'paused') return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setSpeechState('playing');
    } else {
      // Fallback if browser speech queue dropped during pause
      speakFromClause(activeClauseIdx);
    }
  };

  if (isLoading) return <div className="container-page py-16">Loading article...</div>;
  if (!post) return <div className="container-page py-16">Article not found.</div>;

  const audioProgressPct =
    speechState === 'idle'
      ? 0
      : Math.max(2, Math.round(((activeClauseIdx + 1) / Math.max(1, clauses.length)) * 100));
  const elapsedSec = Math.round(spokenWordsRatio * estimatedTotalSec);
  const displayReadTime = post.read_time || `${Math.max(1, Math.ceil(totalWords / 190))} min read`;

  return (
    <div className="bg-[#FBF9F5] min-h-[75vh] relative">
      {/* Top Article Scroll Progress Indicator */}
      <div className="fixed top-0 inset-x-0 z-50 h-1 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#0F241D] via-[#C9933B] to-[#E5BA68] transition-all duration-150"
          style={{ width: `${readScrollPct}%` }}
        />
      </div>

      <SeoHead title={`${post.title} | Ayuntra Journal`} description={post.excerpt} canonicalPath={`/blog/${post.slug}`} />

      <div className="container-page py-8 sm:py-12 max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs items={[{ label: 'Journal', to: '/blog' }, { label: post.title }]} />
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F241D] hover:text-[#9F5B2A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Journal
          </Link>
        </div>

        <article className="rounded-[2rem] border border-[#E6DEC8] bg-white p-6 sm:p-10 lg:p-12 shadow-xs space-y-7">
          {/* Editorial Header */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-[#EFE7D8] px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#9F5B2A]">
                {post.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4D5E57]">
                <Clock className="h-3.5 w-3.5 text-[#9F5B2A]" /> {displayReadTime}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4D5E57]">
                <Calendar className="h-3.5 w-3.5 text-[#9F5B2A]" />{' '}
                {new Date(post.published_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#0F241D] leading-[1.12]">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="text-base sm:text-lg text-[#4D5E57] leading-relaxed">{post.excerpt}</p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <span className="h-9 w-9 rounded-full bg-[#0F241D] text-[#E5BA68] inline-flex items-center justify-center shrink-0">
                <User className="h-4 w-4" />
              </span>
              <div className="text-xs">
                <div className="font-bold text-[#0F241D]">{post.author_name || 'Ayuntra Clinical Editorial'}</div>
                <div className="text-[#4D5E57]">Clinical Wellness &amp; Nutrition Team</div>
              </div>
            </div>
          </header>

          {/* Conversational Indian English / Hindi Human Voice Studio Player */}
          {speechSupported && clauses.length > 0 && (
            <section
              aria-label="Article Audio Player"
              className="rounded-3xl border border-[#D4E2D9] bg-gradient-to-br from-[#0F241D] to-[#17362B] p-5 sm:p-6 text-[#FBF9F5] shadow-md space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 rounded-2xl bg-[#C9933B] text-[#0F241D] inline-flex items-center justify-center shrink-0">
                    <Volume2 className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Listen to Article</span>
                      {speechState === 'playing' && (
                        <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                          <span className="w-0.5 h-2 bg-[#E5BA68] animate-pulse rounded-full" />
                          <span className="w-0.5 h-3 bg-[#E5BA68] animate-pulse rounded-full" />
                          <span className="w-0.5 h-1.5 bg-[#E5BA68] animate-pulse rounded-full" />
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#CBE0D6] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Languages className="h-3 w-3 text-[#E5BA68]" /> {detectedLanguageLabel}
                      </span>
                      <span>•</span>
                      <span>Conversational Indian Accent</span>
                      <span>•</span>
                      <span>Est. Listen: {formatDurationSeconds(estimatedTotalSec)}</span>
                    </div>
                  </div>
                </div>

                {/* Natural Voice Persona Switcher */}
                <div className="inline-flex rounded-full bg-black/25 p-1 border border-white/15 self-start sm:self-auto">
                  {([
                    ['male', 'Deep Male'],
                    ['female', 'Warm Female'],
                  ] as const).map(([key, lbl]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPersona(key);
                        if (speechState !== 'idle') speakFromClause(activeClauseIdx, key, rate);
                      }}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        persona === key ? 'bg-[#C9933B] text-[#0F241D]' : 'text-[#DCE8E2] hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Playback Controls + 0.95x - 1.05x Speed */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {speechState === 'idle' && (
                    <button
                      type="button"
                      onClick={handlePlay}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-5 text-xs font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Play Audio</span>
                    </button>
                  )}
                  {speechState === 'playing' && (
                    <button
                      type="button"
                      onClick={handlePause}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-5 text-xs font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </button>
                  )}
                  {speechState === 'paused' && (
                    <button
                      type="button"
                      onClick={handleResume}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#C9933B] px-5 text-xs font-bold text-[#0F241D] hover:bg-[#E5BA68] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Resume</span>
                    </button>
                  )}
                  {speechState !== 'idle' && (
                    <button
                      type="button"
                      onClick={stopSpeech}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>

                {/* Natural Pace Control (0.95x - 1.05x) */}
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="text-[#CBE0D6] font-medium">Pace:</span>
                  <div className="flex items-center gap-1 rounded-full bg-black/25 p-1 border border-white/15">
                    {[0.95, 1.0, 1.05].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setRate(preset);
                          if (speechState !== 'idle') speakFromClause(activeClauseIdx, persona, preset);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          Math.abs(rate - preset) < 0.015 ? 'bg-white text-[#0F241D]' : 'text-[#DCE8E2] hover:text-white'
                        }`}
                      >
                        {preset.toFixed(2)}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Article Reading Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C9933B] to-[#E5BA68] transition-all duration-300"
                    style={{ width: `${audioProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#CBE0D6]">
                  <span>
                    {speechState === 'idle'
                      ? 'Ready — click Play to hear a warm, natural explanation'
                      : speechState === 'paused'
                        ? `Paused (${audioProgressPct}% read)`
                        : `Narrating section ${activeClauseIdx + 1} of ${clauses.length}`}
                  </span>
                  <span className="font-mono">
                    {formatDurationSeconds(elapsedSec)} / {formatDurationSeconds(estimatedTotalSec)}
                  </span>
                </div>
              </div>
            </section>
          )}

          <OptimizedImage
            src={post.image_url || '/images/prod-ashwagandha.svg'}
            alt={post.title}
            className="w-full max-h-[460px] object-cover rounded-3xl bg-[#F4EFE6] shadow-xs"
          />

          <div
            className="prose prose-sm sm:prose-base max-w-none text-[#111D18] leading-[1.8] space-y-4 [&_h2]:font-display [&_h2]:text-2xl sm:[&_h2]:text-3xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h2]:pt-4 [&_h3]:font-display [&_h3]:text-xl sm:[&_h3]:text-2xl [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_strong]:font-bold [&_strong]:text-[#0F241D] [&_em]:italic [&_u]:underline [&_a]:text-[#9F5B2A] [&_a]:font-semibold [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-2 [&_blockquote]:border-l-4 [&_blockquote]:border-[#C9933B] [&_blockquote]:bg-[#FBF9F5] [&_blockquote]:py-3 [&_blockquote]:px-5 [&_blockquote]:rounded-r-2xl [&_blockquote]:italic [&_img]:rounded-2xl [&_img]:my-5 [&_img]:w-full [&_img]:max-h-[460px] [&_img]:object-cover [&_figure]:my-6 [&_figcaption]:text-xs [&_figcaption]:text-[#4D5E57] [&_figcaption]:text-center [&_figcaption]:mt-2"
            dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(post.content || '') }}
          />
        </article>
      </div>
    </div>
  );
};
