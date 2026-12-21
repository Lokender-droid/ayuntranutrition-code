import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Mail, MapPin, Pause, Phone, Play, Square, Volume2 } from 'lucide-react';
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
          className="prose prose-sm sm:prose-base max-w-none text-[#111D18] space-y-4 leading-relaxed [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2"
          dangerouslySetInnerHTML={{ __html: page.body || '' }}
        />
      </article>
    </div>
  );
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
              Questions about ingredient COAs, stacking protocols, or bulk clinic orders? Reach our Bengaluru team directly.
            </p>
          </div>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Email</div>
                <div className="text-[#BFD4CB]">care@ayuntranutrition.com</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Phone (Mon–Sat, 9 AM – 7 PM IST)</div>
                <div className="text-[#BFD4CB]">+91 80 4568 9210</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#E5BA68] shrink-0" />
              <div>
                <div className="font-semibold">Headquarters</div>
                <div className="text-[#BFD4CB]">Indiranagar 100ft Road, Bengaluru 560038, Karnataka</div>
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
  const { data: posts = [] } = useQuery({
    queryKey: ['blog-posts'],
    queryFn: async () => (await apiRequest<BlogPost[]>('/blog')).data,
  });

  return (
    <div className="container-page py-8 sm:py-12">
      <SeoHead title="Clinical Journal | Ayuntra Nutrition" description="Evidence-based guides on Ayurvedic adaptogens, nutrition, and lab transparency." canonicalPath="/blog" />
      <Breadcrumbs items={[{ label: 'Journal' }]} />
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F241D] mb-8">The Ayuntra Journal</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {posts.map((post) => (
          <article key={post.id} className="rounded-2xl border border-[#E2D8C4] bg-white overflow-hidden flex flex-col justify-between">
            <div>
              <Link to={`/blog/${post.slug}`} className="block aspect-[16/10] bg-[#F4EFE6] overflow-hidden">
                <OptimizedImage src={post.image_url || '/images/prod-ashwagandha.svg'} alt={post.title} className="h-full w-full object-cover" />
              </Link>
              <div className="p-5 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A]">{post.category} • {post.read_time}</span>
                <Link to={`/blog/${post.slug}`} className="block">
                  <h2 className="font-display text-xl font-bold text-[#0F241D] hover:text-[#9F5B2A]">{post.title}</h2>
                </Link>
                <p className="text-sm text-[#4D5E57] line-clamp-3">{post.excerpt}</p>
              </div>
            </div>
            <div className="px-5 pb-5">
              <Link to={`/blog/${post.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-[#0F241D] hover:text-[#9F5B2A]">
                Read Article <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { data: post, isLoading } = useQuery({
    queryKey: ['blog-post', slug],
    queryFn: async () => (await apiRequest<BlogPost>(`/blog/${slug}`)).data,
  });

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [rate, setRate] = useState<number>(1);
  const [speechState, setSpeechState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [chunkProgress, setChunkProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const cancelledRef = useRef(false);

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSupported) return;
    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const n = v.name.toLowerCase();
      let score = 0;
      if (v.lang.toLowerCase().startsWith('en-in')) score += 40;
      else if (v.lang.toLowerCase().startsWith('en')) score += 25;
      if (n.includes('natural')) score += 60;
      if (n.includes('online')) score += 45;
      if (n.includes('google') || n.includes('aria') || n.includes('jenny') || n.includes('neerja') || n.includes('prabhat') || n.includes('samantha') || n.includes('rishi')) {
        score += 30;
      }
      if (!v.localService) score += 10;
      return score;
    };

    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
      const ranked = [...all].sort((a, b) => scoreVoice(b) - scoreVoice(a));
      setVoices(ranked);
      if (ranked.length > 0 && !selectedVoiceURI) {
        setSelectedVoiceURI(ranked[0].voiceURI);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      cancelledRef.current = true;
      window.speechSynthesis.cancel();
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [speechSupported, slug]);

  const plainArticleChunks = useMemo(() => {
    if (!post) return [];
    const container = typeof document !== 'undefined' ? document.createElement('div') : null;
    let plain = '';
    if (container) {
      container.innerHTML = organizeDescriptionHtml(post.content || '');
      plain = (container.textContent || container.innerText || '').replace(/\s+/g, ' ').trim();
    }
    const fullText = `${post.title}. ${post.excerpt ? `${post.excerpt}. ` : ''}${plain}`.trim();
    if (!fullText) return [];
    const sentences = fullText.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [fullText];
    const chunks: string[] = [];
    let buf = '';
    for (const s of sentences) {
      if ((buf + ' ' + s).length > 220 && buf) {
        chunks.push(buf.trim());
        buf = s;
      } else {
        buf = `${buf} ${s}`;
      }
    }
    if (buf.trim()) chunks.push(buf.trim());
    return chunks;
  }, [post]);

  const stopSpeech = () => {
    if (!speechSupported) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setSpeechState('idle');
    setChunkProgress({ current: 0, total: plainArticleChunks.length });
  };

  const playFromChunk = (startIdx: number, voiceURI = selectedVoiceURI, playbackRate = rate) => {
    if (!speechSupported || plainArticleChunks.length === 0) return;
    cancelledRef.current = false;
    window.speechSynthesis.cancel();

    const voiceObj = voices.find((v) => v.voiceURI === voiceURI) || voices[0] || null;
    const speakNext = (idx: number) => {
      if (cancelledRef.current || idx >= plainArticleChunks.length) {
        setSpeechState('idle');
        setChunkProgress({ current: 0, total: plainArticleChunks.length });
        return;
      }
      setChunkProgress({ current: idx + 1, total: plainArticleChunks.length });
      const utter = new SpeechSynthesisUtterance(plainArticleChunks[idx]);
      if (voiceObj) {
        utter.voice = voiceObj;
        utter.lang = voiceObj.lang;
      }
      utter.rate = playbackRate;
      utter.pitch = 1.0;
      utter.onend = () => {
        if (!cancelledRef.current) speakNext(idx + 1);
      };
      utter.onerror = () => {
        setSpeechState('idle');
      };
      window.speechSynthesis.speak(utter);
    };

    setSpeechState('playing');
    speakNext(startIdx);
  };

  const togglePlayPause = () => {
    if (!speechSupported) return;
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
    } else if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
    } else {
      playFromChunk(0);
    }
  };

  if (isLoading) return <div className="container-page py-16">Loading article...</div>;
  if (!post) return <div className="container-page py-16">Article not found.</div>;

  return (
    <div className="container-page py-8 sm:py-12 max-w-4xl">
      <SeoHead title={`${post.title} | Ayuntra Journal`} description={post.excerpt} canonicalPath={`/blog/${post.slug}`} />
      <Breadcrumbs items={[{ label: 'Journal', to: '/blog' }, { label: post.title }]} />
      <article className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-10 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-[#9F5B2A]">{post.category} • {post.read_time}</span>
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0F241D]">{post.title}</h1>
        <p className="text-xs text-[#4D5E57]">By {post.author_name || 'Ayuntra Clinical Editorial'} • {new Date(post.published_at).toLocaleDateString('en-IN')}</p>

        {/* Natural Human Voice Article Audio Reader */}
        {speechSupported && plainArticleChunks.length > 0 && (
          <div className="rounded-2xl border border-[#E2D8C4] bg-[#FBF9F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlayPause}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#0F241D] px-4 text-xs font-bold text-white hover:bg-[#18352B] cursor-pointer shrink-0"
              >
                {speechState === 'playing' ? <Pause className="h-4 w-4 text-[#E5BA68]" /> : <Play className="h-4 w-4 text-[#E5BA68]" />}
                <span>
                  {speechState === 'playing' ? 'Pause Reading' : speechState === 'paused' ? 'Resume Voice' : 'Listen (Human Voice)'}
                </span>
              </button>
              {speechState !== 'idle' && (
                <button
                  type="button"
                  onClick={stopSpeech}
                  aria-label="Stop reading"
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full border border-[#D4CBB8] bg-white text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              )}
              <div className="text-xs text-[#4D5E57] flex items-center gap-1.5">
                <Volume2 className="h-4 w-4 text-[#9F5B2A]" />
                <span>
                  {speechState === 'idle'
                    ? 'Natural Voice Audio Reader'
                    : `Reading part ${chunkProgress.current} of ${chunkProgress.total}`}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {voices.length > 0 && (
                <select
                  aria-label="Select voice"
                  value={selectedVoiceURI}
                  onChange={(e) => {
                    const nextV = e.target.value;
                    setSelectedVoiceURI(nextV);
                    if (speechState !== 'idle') playFromChunk(0, nextV, rate);
                  }}
                  className="min-h-[34px] max-w-[200px] rounded-full border border-[#D4CBB8] bg-white px-3 text-[11px] font-medium text-[#0F241D]"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name.replace(/Microsoft |Google /i, '')}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Playback speed"
                value={rate}
                onChange={(e) => {
                  const nextR = Number(e.target.value);
                  setRate(nextR);
                  if (speechState !== 'idle') playFromChunk(Math.max(0, chunkProgress.current - 1), selectedVoiceURI, nextR);
                }}
                className="min-h-[34px] rounded-full border border-[#D4CBB8] bg-white px-2.5 text-[11px] font-bold text-[#0F241D]"
              >
                <option value={0.85}>0.85x</option>
                <option value={1}>1.0x</option>
                <option value={1.15}>1.15x</option>
                <option value={1.25}>1.25x</option>
              </select>
            </div>
          </div>
        )}

        <OptimizedImage src={post.image_url || '/images/prod-ashwagandha.svg'} alt={post.title} className="w-full max-h-96 object-cover rounded-2xl bg-[#F4EFE6]" />
        <div
          className="prose prose-sm sm:prose-base max-w-none text-[#111D18] leading-relaxed space-y-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0F241D] [&_h2]:pt-2 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-[#0F241D] [&_strong]:font-bold [&_strong]:text-[#0F241D] [&_em]:italic [&_u]:underline [&_a]:text-[#9F5B2A] [&_a]:font-semibold [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_img]:rounded-2xl [&_img]:my-4 [&_img]:w-full [&_img]:max-h-[460px] [&_img]:object-cover [&_figure]:my-5 [&_figcaption]:text-xs [&_figcaption]:text-[#4D5E57] [&_figcaption]:text-center [&_figcaption]:mt-2"
          dangerouslySetInnerHTML={{ __html: organizeDescriptionHtml(post.content || '') }}
        />
      </article>
    </div>
  );
};
