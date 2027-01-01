export interface FooterQuickLink {
  id: string;
  label: string;
  url: string;
  is_active?: boolean;
}

export type SocialPlatform = 'youtube' | 'facebook' | 'instagram' | 'threads' | 'whatsapp' | 'twitter' | 'linkedin';

export interface SocialLinkItem {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  is_active?: boolean;
}

export interface StoreSettings {
  brand_name: string;
  tagline: string;
  logo_url?: string;
  footer_logo_url?: string;
  favicon_url?: string;
  brand_icon?: string;
  currency: string;
  currency_symbol: string;
  announcement_text: string;
  support_email: string;
  support_phone: string;
  office_address?: string;
  footer_promise_title?: string;
  footer_description?: string;
  footer_closing_line?: string;
  footer_quick_links_heading?: string;
  footer_policies_heading?: string;
  copyright_text?: string;
  footer_quick_links?: FooterQuickLink[];
  social_links?: SocialLinkItem[];
  gst_default_percent: number;
  cod_enabled: boolean;
  razorpay_enabled: boolean;
  razorpay_key_id: string;
  seo_default_title: string;
  seo_default_description: string;
  razorpay_key_secret_configured?: boolean;
  razorpay_webhook_secret_configured?: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  icon?: string;
  show_in_menu?: boolean | number;
  count: number;
  sort_order?: number;
}

export interface ProductVariant {
  id: number;
  sku: string;
  label: string;
  price: number;
  regular_price: number;
  image_url?: string;
  in_stock: boolean;
  stock_qty: number;
}

export interface ProductAddon {
  id: string;
  title: string;
  description?: string;
  price: number;
  image_url?: string;
  icon?: string;
  is_active?: boolean;
}

export interface SupplementFact {
  nutrient: string;
  amount: string;
  dv: string;
}

export interface ProductFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ProductScienceStat {
  value: string;
  label: string;
  highlight?: boolean;
}

export interface ProductScienceTab {
  id: string;
  label: string;
  chart_image_url?: string;
  stats: ProductScienceStat[];
}

export interface ProductDetailSection {
  id: string;
  layout: 'split_media' | 'science_stats' | 'ingredient_spotlight';
  title: string;
  subtitle?: string;
  pill_text?: string;
  body?: string;
  media_type?: 'image' | 'video';
  media_url?: string;
  media_position?: 'right' | 'left';
  tabs?: ProductScienceTab[];
}

export interface ProductReview {
  id: number;
  author_name: string;
  rating: number;
  title?: string;
  comment: string;
  verified_purchase?: boolean | number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  short_description: string;
  description?: string;
  price: number;
  regular_price: number;
  sale_price: number | null;
  stock_quantity: number;
  in_stock: boolean;
  featured: boolean;
  status: 'publish' | 'draft' | 'trash';
  rating: number;
  review_count: number;
  images: string[];
  categories: Array<{ id: number; name: string; slug: string }>;
  variants: ProductVariant[];
  addons?: ProductAddon[];
  tax_rate_percent: number;
  ingredients?: string;
  dosage?: string;
  lab_report_url?: string;
  hsn_code?: string;
  seo_title?: string;
  seo_description?: string;
  supplement_facts?: SupplementFact[];
  faqs?: ProductFaqItem[];
  detail_sections?: ProductDetailSection[];
  related?: Product[];
  reviews?: ProductReview[];
  deleted_at?: string | null;
}

export interface CartItem {
  item_key: string;
  product_id: number;
  variant_id: number | null;
  variant_label?: string | null;
  addons?: ProductAddon[];
  name: string;
  slug: string;
  price: number;
  addons_total?: number;
  quantity: number;
  line_total: number;
  image_url: string;
}

export interface CartState {
  cart_token: string;
  items: CartItem[];
  coupon_code: string | null;
  coupon_error?: string | null;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  shipping_total: number;
  cod_fee: number;
  cod_available?: boolean;
  grand_total: number;
  free_shipping_threshold?: number;
  estimated_days?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: string;
  role_name?: string;
  created_at?: string;
  address?: Record<string, string>;
  capabilities: string[];
}

export interface CapabilityItem {
  key: string;
  label: string;
  group: string;
}

export interface RoleRecord {
  slug: string;
  name: string;
  description: string;
  capabilities: string[];
  is_system: boolean;
  user_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface SectionAddonBlock {
  id: string;
  title: string;
  description?: string;
  badge?: string;
  icon?: string;
  media_type?: 'none' | 'image' | 'video';
  media_url?: string;
  cta_label?: string;
  cta_url?: string;
}

export interface HeroStatItem {
  value: string;
  label: string;
}

export interface ClinicalMetricItem {
  icon?: string;
  stat: string;
  suffix?: string;
  title: string;
  description: string;
  image_url?: string;
}

export interface BrandStorySlide {
  id: string;
  kicker: string;
  title: string;
  caption: string;
  stat: string;
  stat_label: string;
  image_url: string;
  image_alt?: string;
  cta_url?: string;
  image_fit?: 'cover' | 'contain';
}

export interface HomepageSectionContent {
  badge?: string;
  icon?: string;
  heading?: string;
  description?: string;
  cta_primary_label?: string;
  cta_primary_url?: string;
  cta_secondary_label?: string;
  cta_secondary_url?: string;
  media_type?: 'none' | 'image' | 'video';
  image_url?: string;
  video_url?: string;
  video_poster?: string;
  video_autoplay?: boolean;
  video_muted?: boolean;
  video_loop?: boolean;
  media_fit?: 'cover' | 'contain';
  media_position?: 'left' | 'right';
  media_caption?: string;
  background_color?: string;
  layout_variant?: string;
  hero_stats?: HeroStatItem[];
  marquee_items?: string[];
  metrics?: ClinicalMetricItem[];
  addons?: SectionAddonBlock[];
  story_badge?: string;
  story_heading?: string;
  story_highlight?: string;
  story_description?: string;
  story_image_url?: string;
  story_image_alt?: string;
  story_watermark?: string;
  story_cta_primary_label?: string;
  story_cta_primary_url?: string;
  story_cta_secondary_label?: string;
  story_cta_secondary_url?: string;
  story_film_kicker?: string;
  story_film_heading?: string;
  story_slides?: BrandStorySlide[];
}

export interface HomepageResponsiveConfig {
  mobile?: { paddingY?: string; columns?: number; visible?: boolean };
  tablet?: { paddingY?: string; columns?: number; visible?: boolean };
  desktop?: { paddingY?: string; columns?: number; visible?: boolean };
}

export interface HomepageSection {
  id: number;
  section_key: string;
  title: string;
  sort_order: number;
  status?: 'draft' | 'published' | 'archived';
  is_enabled: boolean;
  content: HomepageSectionContent;
  responsive: HomepageResponsiveConfig;
}

export interface CmsItem {
  id: number;
  item_type: 'banner' | 'testimonial' | 'faq' | 'nav_item' | 'page_content';
  slug?: string;
  title: string;
  subtitle?: string;
  body?: string;
  url?: string;
  media_url?: string;
  meta?: Record<string, unknown>;
  sort_order?: number;
  is_active?: number | boolean;
  deleted_at?: string | null;
}

export interface BlogPost {
  id: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content?: string;
  image_url: string;
  video_url?: string;
  author_name?: string;
  read_time?: string;
  status?: 'publish' | 'draft';
  published_at: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  status: string;
  payment_method: string;
  payment_status?: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  shipping_total: number;
  cod_fee: number;
  cod_available?: boolean;
  grand_total: number;
  coupon_code?: string | null;
  tracking_number?: string;
  courier_name?: string;
  billing: Record<string, string>;
  items: Array<{
    name: string;
    quantity: number;
    total?: number;
    line_total?: number;
    price?: number;
    variant_label?: string | null;
    addons?: ProductAddon[];
  }>;
  history: Array<{ id: number; from_status: string; to_status: string; note: string; actor_name: string; created_at: string }>;
  created_at: string;
}

export interface OrderNotificationItem {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  payment_method: string;
  payment_status: string;
  grand_total: number;
  item_count: number;
  items_summary: string;
  created_at: string;
  is_new: boolean;
}

export interface OrderNotificationsPayload {
  unseen_count: number;
  last_seen_order_id: number;
  latest_order_id: number;
  recent_orders: OrderNotificationItem[];
}

export interface BootstrapPayload {
  settings: StoreSettings;
  sections: HomepageSection[];
  nav_items: CmsItem[];
  banners?: CmsItem[];
  policy_pages?: CmsItem[];
}
