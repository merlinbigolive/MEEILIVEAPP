import { CreatorAppState, CreatorTheme } from '../types/creator';

export const GENERATED_IMAGES = {
  heroBanner: '/src/assets/images/creator_hero_banner_1796811089979.jpg',
  avatarPortrait: '/src/assets/images/creator_avatar_portrait_1796811091984.jpg',
  outfitsLookbook: '/src/assets/images/hub_outfits_lookbook_1796811091167.jpg',
  travelDestinations: '/src/assets/images/hub_travel_destinations_1796811091346.jpg',
  sunglassesHat: '/src/assets/images/shop_sunglasses_hat_1796811090322.jpg',
  cameraTote: '/src/assets/images/shop_camera_tote_1796811091472.jpg',
} as const;

export const THEME_PRESETS: Record<string, CreatorTheme> = {
  espresso: {
    name: 'Dark Espresso',
    canvasBg: '#120F0D',
    cardBg: '#1C1714',
    elevBg: '#26201C',
    accentColor: '#D6B999',
    textPrimary: '#F7F3EE',
    textSecondary: '#C8BEB4',
    textMuted: '#968B80',
    borderSubtle: 'rgba(255, 255, 255, 0.10)',
    ctaBg: '#FFFFFF',
    ctaText: '#0D0A08',
    radius: 16,
  },
  slate: {
    name: 'Obsidian Slate',
    canvasBg: '#0B1120',
    cardBg: '#131C31',
    elevBg: '#1E293B',
    accentColor: '#7DD3FC',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    borderSubtle: 'rgba(255, 255, 255, 0.12)',
    ctaBg: '#38BDF8',
    ctaText: '#090D16',
    radius: 18,
  },
  linen: {
    name: 'Warm Linen',
    canvasBg: '#F6F1EA',
    cardBg: '#FFFFFF',
    elevBg: '#EDE5DA',
    accentColor: '#8B5E34',
    textPrimary: '#1C1714',
    textSecondary: '#4A4038',
    textMuted: '#6E6155',
    borderSubtle: 'rgba(28, 23, 20, 0.12)',
    ctaBg: '#1C1714',
    ctaText: '#F7F3EE',
    radius: 16,
  },
  forest: {
    name: 'Emerald Luxe',
    canvasBg: '#091512',
    cardBg: '#11241F',
    elevBg: '#18332C',
    accentColor: '#E2C08D',
    textPrimary: '#F3F7F5',
    textSecondary: '#C1D1CB',
    textMuted: '#8FA89F',
    borderSubtle: 'rgba(255, 255, 255, 0.12)',
    ctaBg: '#E2C08D',
    ctaText: '#091512',
    radius: 14,
  },
};

export const BANNER_PRESETS = [
  { label: 'Santorini Coast', url: GENERATED_IMAGES.heroBanner },
  { label: 'Turquoise Cove', url: GENERATED_IMAGES.travelDestinations },
  { label: 'Resort Lookbook', url: GENERATED_IMAGES.outfitsLookbook },
];

export const AVATAR_PRESETS = [
  { label: 'Golden Hour Portrait', url: GENERATED_IMAGES.avatarPortrait },
  { label: 'Resort Capsule', url: GENERATED_IMAGES.outfitsLookbook },
];

export const INTRO_VIDEO_URL =
  '/assets/aistudio/From_Klickpin.com-_From_beginner_to_obsessed_Bookmark_these_dreamy_mountain_escape_ideas_youll_want_to_recreate_this_weekend_for_a_polished_look_t_2_52cec1a2.mp4';

export const DEFAULT_CREATOR_STATE: CreatorAppState = {
  themeKey: 'espresso',
  theme: { ...THEME_PRESETS.espresso },
  profile: {
    name: 'Maya Johnson',
    verified: true,
    goldenBadgeEnabled: true,
    subscriptionEnabled: true,
    subscriptionLabel: 'Golden VIP',
    subscriptionMonthlyPrice: 9.99,
    tagline: 'Travel · Lifestyle · Content Creator',
    bio: 'Exploring coastal villages, sharing practical packing guides, and curating timeless pieces around the world.',
    scriptText: 'Travel\nExplore\nCreate',
    bannerUrl: GENERATED_IMAGES.heroBanner,
    avatarUrl: GENERATED_IMAGES.avatarPortrait,
    url: 'https://bio.link/mayajohnson',
  },
  socials: [
    { id: 'fb', name: 'Facebook', enabled: true, handle: 'Maya Johnson', url: 'https://facebook.com/mayajohnson' },
    { id: 'ig', name: 'Instagram', enabled: true, handle: '@mayajohnson', url: 'https://instagram.com/mayajohnson' },
    { id: 'yt', name: 'YouTube', enabled: true, handle: 'Maya Johnson Vlogs', url: 'https://youtube.com' },
    { id: 'tt', name: 'TikTok', enabled: true, handle: '@mayatravels', url: 'https://tiktok.com/@mayatravels' },
    { id: 'x', name: 'X', enabled: true, handle: '@mayajohnson', url: 'https://x.com' },
    { id: 'tw', name: 'Twitch', enabled: true, handle: 'mayajohnsonlive', url: 'https://twitch.tv/mayajohnsonlive' },
  ],
  quickHub: [
    {
      id: 'outfits',
      title: 'My Outfits',
      subtitle: 'Shop my looks',
      image: GENERATED_IMAGES.outfitsLookbook,
      items: [
        { label: 'Linen Resort Co-ord Set', meta: 'Santorini Sunset Look · $118' },
        { label: 'Silk Botanical Scarf', meta: 'Amalfi Terrace Look · $68' },
        { label: 'Minimalist Leather Sandals', meta: 'Carry-on Capsule · $94' },
      ],
    },
    {
      id: 'blog',
      title: 'Travel Blog',
      subtitle: 'Tips & Guides',
      image: GENERATED_IMAGES.heroBanner,
      items: [
        { label: '7-Day Cyclades Island Hopping', meta: 'Ferry Routes & Boutique Stay Map' },
        { label: 'Packing Carry-On Only for 2 Weeks', meta: 'Printable Capsule Checklist' },
        { label: 'Golden Hour Camera Settings', meta: '35mm Documentary Profile' },
      ],
    },
    {
      id: 'destinations',
      title: 'Destinations',
      subtitle: 'Favorite places',
      image: GENERATED_IMAGES.travelDestinations,
      items: [
        { label: 'Oia & Imerovigli, Greece', meta: 'Cliffside stays & quiet tavernas' },
        { label: 'Positano & Ravello, Italy', meta: 'Lemon groves & coastal coves' },
        { label: 'Milos & Paros, Cyclades', meta: 'Hidden beaches & boat charters' },
      ],
    },
    {
      id: 'essentials',
      title: 'Essentials',
      subtitle: 'Travel gear',
      image: GENERATED_IMAGES.cameraTote,
      items: [
        { label: 'Retro 4K Travel Compact', meta: 'Everyday street & sunset camera' },
        { label: 'Natural Raffia Tote', meta: 'Structured overhead cabin bag' },
        { label: 'Tortoise Polarized Frames', meta: 'UV400 Mediterranean sunwear' },
      ],
    },
  ],
  featuredVideo: {
    badge: 'Featured Video',
    title: 'A Day in Santorini',
    description: 'Exploring quiet caldera paths, local tavernas, and golden hour views across Oia.',
    thumbnailUrl: GENERATED_IMAGES.heroBanner,
    ctaLabel: 'Watch on YouTube',
  },
  posts: [
    {
      id: 'p1',
      title: '5 Travel Tips for Greece',
      readTime: '4 min read',
      date: 'Nov 28',
      image: GENERATED_IMAGES.heroBanner,
      excerpt:
        'Skip midday crowds in Oia by walking the marble paths at 6:30 AM, dine at family-run tavernas two streets back from the caldera, and book inter-island ferries early.',
    },
    {
      id: 'p2',
      title: 'Carry-On Capsule Guide',
      readTime: '5 min read',
      date: 'Nov 19',
      image: GENERATED_IMAGES.outfitsLookbook,
      excerpt:
        'From breathable ivory linen shirts and silk scarves to a compact 35mm camera—everything that fits inside one overhead cabin bag for two weeks.',
    },
    {
      id: 'p3',
      title: 'Hidden Coves in Europe',
      readTime: '6 min read',
      date: 'Nov 08',
      image: GENERATED_IMAGES.travelDestinations,
      excerpt:
        'Turquoise limestone coves accessible by morning wooden boat charters, ranked by water clarity, shade, and sunset light.',
    },
    {
      id: 'p4',
      title: 'Analog Gear I Pack',
      readTime: '4 min read',
      date: 'Oct 26',
      image: GENERATED_IMAGES.cameraTote,
      excerpt:
        'Why a single fixed-lens compact camera and neutral travertine strap replace heavy multi-lens kits when traveling light.',
    },
  ],
  products: [
    {
      id: 'prod1',
      name: 'Tortoise Sunglasses',
      price: 49.0,
      subtitle: 'Acetate UV400 Frame',
      image: GENERATED_IMAGES.sunglassesHat,
    },
    {
      id: 'prod2',
      name: 'Woven Straw Hat',
      price: 39.0,
      subtitle: 'Packable Sun Brim',
      image: GENERATED_IMAGES.sunglassesHat,
    },
    {
      id: 'prod3',
      name: 'Raffia Beach Tote',
      price: 59.0,
      subtitle: 'Structured Handwoven Bag',
      image: GENERATED_IMAGES.cameraTote,
    },
    {
      id: 'prod4',
      name: 'Compact Travel Camera',
      price: 599.0,
      subtitle: 'Retro 4K Digital Body',
      image: GENERATED_IMAGES.cameraTote,
    },
  ],
  footer: {
    brandLabel: 'Maya Johnson',
  },
};
