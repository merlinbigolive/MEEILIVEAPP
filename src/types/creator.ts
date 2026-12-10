export type DevicePlatform = 'ios' | 'android';

export type WorkspaceView = 'studio' | 'code';

export type MobileTab = 'preview' | 'customize' | 'bag' | 'export';

export type EditorSection =
  | 'theme'
  | 'profile'
  | 'socials'
  | 'hub'
  | 'video'
  | 'content'
  | 'footer';

export type CodeTab = 'reactNative' | 'swiftui' | 'compose' | 'tokens';

export interface CreatorTheme {
  name: string;
  canvasBg: string;
  cardBg: string;
  elevBg: string;
  accentColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  ctaBg: string;
  ctaText: string;
  radius: number;
}

export interface CreatorProfile {
  name: string;
  verified: boolean;
  goldenBadgeEnabled?: boolean;
  subscriptionEnabled: boolean;
  subscriptionLabel: string;
  subscriptionMonthlyPrice: number;
  tagline: string;
  bio: string;
  scriptText: string;
  bannerUrl: string;
  avatarUrl: string;
  url: string;
}

export interface SocialLink {
  id: string;
  name: string;
  enabled: boolean;
  handle: string;
  url: string;
}

export interface QuickHubCollectionItem {
  label: string;
  meta: string;
}

export interface QuickHubItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  items: QuickHubCollectionItem[];
}

export interface FeaturedVideo {
  badge: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  ctaLabel: string;
}

export interface EditorialPost {
  id: string;
  title: string;
  readTime: string;
  date: string;
  image: string;
  excerpt: string;
}

export interface ShopProduct {
  id: string;
  name: string;
  price: number;
  subtitle: string;
  image: string;
}

export interface FooterConfig {
  brandLabel: string;
}

export interface CreatorAppState {
  themeKey: string;
  theme: CreatorTheme;
  profile: CreatorProfile;
  socials: SocialLink[];
  quickHub: QuickHubItem[];
  featuredVideo: FeaturedVideo;
  posts: EditorialPost[];
  products: ShopProduct[];
  footer: FooterConfig;
}

export interface CartItem extends ShopProduct {
  qty: number;
}
