import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  Camera,
  Check,
  ChevronRight,
  Clapperboard,
  Crown,
  FilePlus2,
  Film,
  Gamepad2,
  Home,
  LayoutGrid,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Minus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Video,
  X,
  ArrowRight,
  Copy,
  Globe,
  Megaphone,
} from 'lucide-react';
import {
  CartItem,
  CreatorAppState,
  DevicePlatform,
  EditorialPost,
  QuickHubItem,
} from '../types/creator';
import { AVATAR_PRESETS, BANNER_PRESETS, GENERATED_IMAGES } from '../data/defaults';
import { processUploadedImage } from '../utils/imageUpload';
import { copyTextWithFallback } from '../utils/clipboard';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
  AdminBannerConfigRecord,
  CreatorStudioMode,
  DAILY_FREE_VIP_VIDEO_SECONDS,
  DEFAULT_ADMIN_BANNER,
  EXTRA_VIDEO_PACK_INR,
  getMeeiPublicId,
  LiveRoomRecord,
  OpeningAdRecord,
  OWN_COUNTRY_CODE,
  PremiumApplicationRecord,
  SaMarqueeConfig,
  SaModerationRecord,
  SaWalletCreditRecord,
  SharedGiftRecord,
  subscribeToPublicLiveRooms,
  SVIP_COUNTRY_OPTIONS,
  SystemNotificationRecord,
  VipMemberPerksRecord,
} from '../firebase';
import {
  FeedPostItem,
  FeedTabView,
  INITIAL_FEED_POSTS,
  INITIAL_LIVE_STREAMS,
  LiveStreamItem,
  SearchTabView,
} from './AppTabsContent';
import { MeeiGamesHub } from './MeeiGamesHub';
import {
  ImBoxTab,
  LocalProfileMessageEntry,
  LocalSystemAlert,
  MeeiMessengerHub,
} from './MeeiMessengerHub';
import { MeeiCreatorStudio, StudioScreenId } from './MeeiCreatorStudio';
import { MeeiLiveView } from './MeeiLiveView';
import { CreatorCenterView } from './CreatorCenterView';
import { BoostablePostOption, BoostPostSheet } from './BoostPostSheet';
import { ResilientImage } from './ResilientImage';

export type ProfileMediaKind = 'reel' | 'long_video' | 'post';

export interface ProfileMediaItem {
  id: string;
  kind: ProfileMediaKind;
  title: string;
  caption: string;
  mediaUrl: string;
  isVideo: boolean;
  duration?: string;
  views?: string;
  createdAtLabel: string;
}

const PROFILE_MEDIA_STORAGE_KEY = 'meei_profile_media_v1';

interface DevicePreviewFrameProps {
  state: CreatorAppState;
  platform: DevicePlatform;
  onChangePlatform: (platform: DevicePlatform) => void;
  cart: CartItem[];
  onAddToCart: (productId: string) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onCheckout: () => void;
  onShowToast: (msg: string) => void;
  user?: User | null;
  isAdmin?: boolean;
  adminBanner?: AdminBannerConfigRecord;
  onOpenAdminBanner?: () => void;
  userAdPromotions?: AdPromotionRecord[];
  approvedAdPromotions?: AdPromotionRecord[];
  onSubmitAdPromotion?: (params: {
    postId: string;
    postTitle: string;
    postMediaType: AdPostMediaType;
    postThumbnail?: string;
    scopeType: AdScopeType;
    countries: string[];
    cities: string[];
    ageMin: number;
    ageMax: number;
    genders: string[];
    startAtIso: string;
    endAtIso: string;
    budgetInr: number;
    estimatedReach: number;
  }) => Promise<AdPromotionRecord | null>;
  isSubscribed?: boolean;
  isSubscribing?: boolean;
  vipPerks?: VipMemberPerksRecord | null;
  onSubscribeVip?: (tier: 'monthly' | 'annual', priceUsd: number) => void;
  onChangeSvipId?: (countryCode: string, customSlug: string) => Promise<boolean>;
  onBuyExtraVideoPack?: () => Promise<void>;
  onConsumeVideoSeconds?: (secondsUsed: number) => void;
  existingApplications?: PremiumApplicationRecord[];
  onSubmitPremiumApplication?: (
    category: string,
    note: string
  ) => Promise<PremiumApplicationRecord | null>;
  onUpdateProfileMedia?: (updates: {
    bannerUrl?: string;
    avatarUrl?: string;
  }) => void;
  followedUids?: string[];
  onToggleFollow?: (targetUid: string, nextFollow: boolean) => void;
  systemNotifications?: SystemNotificationRecord[];
  localSystemAlerts?: LocalSystemAlert[];
  onMarkSystemRead?: (notifId: string) => void;
  localDirectMessages?: LocalProfileMessageEntry[];
  onSendProfileMessage?: (params: {
    text: string;
    isFollowingOwner: boolean;
    isVipSender: boolean;
  }) => void;
  onAcceptLocalRequest?: (entryId: string, alsoFollowBack?: boolean) => void;
  onDeclineLocalRequest?: (entryId: string) => void;
  isStandaloneMobile?: boolean;
  externalCartOpen?: boolean;
  onCloseExternalCart?: () => void;
  externalCenterOpen?: boolean;
  onCloseExternalCenter?: () => void;
  onOpenSvipPanel?: () => void;
  onOpenOpeningAds?: () => void;
  onOpenAdminPanel?: (
    tab?: 'sa_hub' | 'stealth_live' | 'gift_box' | 'ads_banners' | 'svip_queue' | 'wallet_center'
  ) => void;
  sharedGifts?: SharedGiftRecord[];
  saMarquee?: SaMarqueeConfig;
  saWalletCredits?: SaWalletCreditRecord[];
  saModerations?: SaModerationRecord[];
  userOpeningAds?: OpeningAdRecord[];
}

type AppMainTab = 'feed' | 'search' | 'live' | 'games' | 'im' | 'profile';

type SheetState =
  | { type: 'none' }
  | { type: 'share' }
  | { type: 'editMedia'; focus: 'avatar' | 'banner' }
  | { type: 'createMenu'; mode: 'menu' | 'post' | 'reel' | 'long_video' }
  | { type: 'boostPost'; post: BoostablePostOption }
  | { type: 'category'; item: QuickHubItem }
  | { type: 'video' }
  | { type: 'mediaPlayer'; item: ProfileMediaItem }
  | { type: 'profileMessages'; tab: 'compose' | ImBoxTab }
  | { type: 'post'; post: EditorialPost }
  | { type: 'allPosts' }
  | { type: 'cart' }
  | { type: 'subscription' }
  | { type: 'legal'; title: string };

export const DevicePreviewFrame: React.FC<DevicePreviewFrameProps> = ({
  state,
  platform,
  onChangePlatform,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onCheckout,
  onShowToast,
  user = null,
  isAdmin = false,
  adminBanner = DEFAULT_ADMIN_BANNER,
  onOpenAdminBanner,
  userAdPromotions = [],
  approvedAdPromotions = [],
  onSubmitAdPromotion,
  isSubscribed = false,
  isSubscribing = false,
  vipPerks = null,
  onSubscribeVip,
  onChangeSvipId,
  onBuyExtraVideoPack,
  onConsumeVideoSeconds,
  existingApplications = [],
  onSubmitPremiumApplication,
  onUpdateProfileMedia,
  followedUids = [],
  onToggleFollow,
  systemNotifications = [],
  localSystemAlerts = [],
  onMarkSystemRead,
  localDirectMessages = [],
  onSendProfileMessage,
  onAcceptLocalRequest,
  onDeclineLocalRequest,
  isStandaloneMobile = false,
  externalCartOpen = false,
  onCloseExternalCart,
  externalCenterOpen = false,
  onCloseExternalCenter,
  onOpenSvipPanel,
  onOpenOpeningAds,
  onOpenAdminPanel,
  sharedGifts = [],
  saMarquee,
  saWalletCredits = [],
  saModerations = [],
  userOpeningAds = [],
}) => {
  const [activeAppTab, setActiveAppTab] = useState<AppMainTab>('profile');
  const [sheet, setSheet] = useState<SheetState>({ type: 'none' });
  const [showCreatorCenter, setShowCreatorCenter] = useState(false);
  const [studioOverlay, setStudioOverlay] = useState<{
    open: boolean;
    initialScreen: StudioScreenId;
    watchingRoom: LiveRoomRecord | null;
  }>({ open: false, initialScreen: 'live_setup', watchingRoom: null });
  const [publicLiveRooms, setPublicLiveRooms] = useState<LiveRoomRecord[]>([]);
  const [selectedTier, setSelectedTier] = useState<'monthly' | 'annual'>('monthly');
  const [svipCountry, setSvipCountry] = useState<string>(OWN_COUNTRY_CODE);
  const [svipSlug, setSvipSlug] = useState<string>('');
  const [svipSaving, setSvipSaving] = useState(false);
  const [buyingVideoPack, setBuyingVideoPack] = useState(false);
  const [openDirectInboxTrigger, setOpenDirectInboxTrigger] = useState(false);
  const [imBoxJumpTab, setImBoxJumpTab] = useState<ImBoxTab | null>(null);

  const [feedPosts, setFeedPosts] = useState<FeedPostItem[]>(INITIAL_FEED_POSTS);
  const [liveStreams] = useState<LiveStreamItem[]>(INITIAL_LIVE_STREAMS);
  const [activeLiveStream, setActiveLiveStream] = useState<LiveStreamItem | null>(null);
  const [imUnreadCount, setImUnreadCount] = useState<number>(2);
  const [uploadedMediaItems, setUploadedMediaItems] = useState<ProfileMediaItem[]>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_MEDIA_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ProfileMediaItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore invalid local media draft
    }
    return [
      {
        id: 'reel_seed_1',
        kind: 'reel',
        title: 'Santorini Golden Hour Reel',
        caption: 'Sunset cliffside walk & aesthetic summer reel ✨',
        mediaUrl: GENERATED_IMAGES.heroBanner,
        isVideo: false,
        duration: '0:24',
        views: '18.4K',
        createdAtLabel: '2h ago',
      },
      {
        id: 'reel_seed_2',
        kind: 'reel',
        title: 'Carry-On Packing Hack',
        caption: '3 linen outfits inside a single backpack.',
        mediaUrl: GENERATED_IMAGES.outfitsLookbook,
        isVideo: false,
        duration: '0:19',
        views: '12.1K',
        createdAtLabel: '1d ago',
      },
      {
        id: 'reel_seed_3',
        kind: 'reel',
        title: 'Espresso & Camera Check',
        caption: 'Morning coffee before shooting coastal clips.',
        mediaUrl: GENERATED_IMAGES.cameraTote,
        isVideo: false,
        duration: '0:15',
        views: '9.8K',
        createdAtLabel: '2d ago',
      },
      {
        id: 'lv_seed_2',
        kind: 'long_video',
        title: 'Island Hopping Full Travel Diary',
        caption: 'Full 18-minute coastal itinerary, cafes & sunset spots.',
        mediaUrl: GENERATED_IMAGES.travelDestinations,
        isVideo: false,
        duration: '18:05',
        views: '41.2K',
        createdAtLabel: '3d ago',
      },
    ];
  });

  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostCaption, setNewPostCaption] = useState('');
  const [newPostMediaUrl, setNewPostMediaUrl] = useState<string>(GENERATED_IMAGES.heroBanner);
  const [newPostIsVideo, setNewPostIsVideo] = useState<boolean>(false);
  const [newPostDuration, setNewPostDuration] = useState<string>('0:30');
  const [profileMsgText, setProfileMsgText] = useState('');

  const {
    theme,
    profile,
    socials,
    quickHub,
    featuredVideo,
    posts,
    footer,
  } = state;

  React.useEffect(() => {
    try {
      const serializable = uploadedMediaItems.filter(
        (m) => !m.mediaUrl.startsWith('blob:')
      );
      localStorage.setItem(
        PROFILE_MEDIA_STORAGE_KEY,
        JSON.stringify(serializable)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [uploadedMediaItems]);

  React.useEffect(() => {
    if (!user?.uid) {
      setPublicLiveRooms([]);
      return;
    }
    const unsub = subscribeToPublicLiveRooms((rooms) => {
      setPublicLiveRooms(rooms);
    });
    return () => unsub();
  }, [user?.uid]);

  React.useEffect(() => {
    if (externalCartOpen) {
      setShowCreatorCenter(false);
      setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
      setSheet({ type: 'cart' });
    }
  }, [externalCartOpen]);

  React.useEffect(() => {
    if (externalCenterOpen) {
      setSheet({ type: 'none' });
      setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
      setShowCreatorCenter(true);
    }
  }, [externalCenterOpen]);

  const mapModeToStudioScreen = (mode: CreatorStudioMode): StudioScreenId => {
    switch (mode) {
      case 'pk_1v1':
        return 'pk_1v1';
      case 'multi_pk':
        return 'multi_pk';
      case 'punishment_pk':
        return 'punishment_pk';
      case 'audio_room':
        return 'audio_room';
      case 'private_room':
        return 'private_room';
      default:
        return 'creator_live';
    }
  };

  const openCreatorStudio = (
    initialScreen: StudioScreenId = 'live_setup',
    watchingRoom: LiveRoomRecord | null = null
  ) => {
    setSheet({ type: 'none' });
    onCloseExternalCart?.();
    setShowCreatorCenter(false);
    onCloseExternalCenter?.();
    setStudioOverlay({ open: true, initialScreen, watchingRoom });
  };

  const mergedLiveStreams = React.useMemo<LiveStreamItem[]>(() => {
    const liveItems: LiveStreamItem[] = publicLiveRooms
      .filter((r) => r.status === 'live')
      .map((r) => ({
        id: r.roomId,
        hostName: r.hostName,
        hostAvatar: r.hostAvatar || GENERATED_IMAGES.avatarPortrait,
        title: r.title,
        category:
          r.mode === 'pk_1v1' || r.mode === 'multi_pk' || r.mode === 'punishment_pk'
            ? 'Gaming'
            : r.mode === 'audio_room'
              ? 'Music'
              : r.category || 'Lifestyle',
        viewers: Math.max(1, r.viewerCount || 1),
        thumbnail: r.hostAvatar || profile.bannerUrl,
        isOwnStream: r.hostUid === user?.uid,
      }));
    const liveIds = new Set(liveItems.map((i) => i.id));
    return [...liveItems, ...liveStreams.filter((s) => !liveIds.has(s.id))];
  }, [publicLiveRooms, liveStreams, profile.bannerUrl, user?.uid]);

  const handleOpenLiveStreamItem = (stream: LiveStreamItem) => {
    const matchedRoom = publicLiveRooms.find((r) => r.roomId === stream.id);
    if (matchedRoom) {
      openCreatorStudio(mapModeToStudioScreen(matchedRoom.mode), matchedRoom);
      return;
    }
    setActiveLiveStream(stream);
    setActiveAppTab('live');
  };

  const closeSheet = () => {
    setSheet({ type: 'none' });
    onCloseExternalCart?.();
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const monthlyPrice = Number(profile.subscriptionMonthlyPrice) || 9.99;
  const annualPrice = Number((monthlyPrice * 12 * 0.75).toFixed(2));

  const activeCountryCode = vipPerks?.countryCode || OWN_COUNTRY_CODE;
  const activeCountryOption =
    SVIP_COUNTRY_OPTIONS.find((c) => c.code === activeCountryCode) || SVIP_COUNTRY_OPTIONS[0];
  const displayedMeeiId =
    vipPerks?.customMeeiId || (user?.uid ? getMeeiPublicId(user.uid) : 'IN-MEEI01');
  const monthlyIdChangesLeft = Math.max(0, 2 - (vipPerks?.idChangesUsedThisMonth || 0));
  const dailyVideoRemainingSec = Math.max(
    0,
    DAILY_FREE_VIP_VIDEO_SECONDS - (vipPerks?.dailyVideoSecondsUsedToday || 0)
  );
  const extraVideoRemainingSec = vipPerks?.extraVideoSecondsBalance || 0;

  const isFollowingProfile = followedUids.includes('creator_profile');
  const mainInboxCount = localDirectMessages.filter((m) => m.boxType === 'inbox').length;
  const requestBoxCount = localDirectMessages.filter((m) => m.boxType === 'request').length;
  const unreadSystemBoxCount =
    systemNotifications.filter((n) => !n.read).length +
    localSystemAlerts.filter((n) => !n.read).length;

  const formatTimerMmSs = (secs: number) => {
    const clean = Math.max(0, Math.trunc(secs));
    const m = Math.floor(clean / 60);
    const s = clean % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  React.useEffect(() => {
    setSvipCountry(vipPerks?.countryCode || OWN_COUNTRY_CODE);
  }, [vipPerks?.countryCode]);

  const handleOpenProfileMessage = (tab: 'compose' | ImBoxTab = 'compose') => {
    // Profile Message button NEVER opens the VIP subscription plan popup
    setSheet({ type: 'profileMessages', tab });
  };

  const handleJumpToImBox = (boxTab: ImBoxTab) => {
    setSheet({ type: 'none' });
    setShowCreatorCenter(false);
    setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
    setImBoxJumpTab(boxTab);
    setActiveAppTab('im');
  };

  const handleOpenDirectInbox = () => {
    setSheet({ type: 'none' });
    setShowCreatorCenter(false);
    setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
    setOpenDirectInboxTrigger(true);
    setActiveAppTab('im');
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(profile.url);
    } catch {
      // Fallback ignored in sandbox
    }
    onShowToast('Profile link copied');
    closeSheet();
  };

  const renderSocialGlyph = (id: string) => {
    switch (id) {
      case 'fb':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M13.5 22v-8.2h2.7l.4-3.2h-3.1V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.5H7.7v3.2h2.7V22h3.1z" />
          </svg>
        );
      case 'ig':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
          </svg>
        );
      case 'yt':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31.4 31.4 0 000 12a31.4 31.4 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31.4 31.4 0 0024 12a31.4 31.4 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
          </svg>
        );
      case 'tt':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z" />
          </svg>
        );
      case 'x':
        return (
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        );
      case 'tw':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M4.3 3L3 6.3v13.2h4.7V22h2.6l2.5-2.5h3.8L21 15.1V3H4.3zm14.9 11.3l-2.8 2.8h-4.4l-2.3 2.3v-2.3H5.5V4.8h13.7v9.5zM16 8.2h-1.8v4.5H16V8.2zm-4.6 0H9.6v4.5h1.8V8.2z" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path d="M12 7v10M7 12h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
    }
  };

  const unreadImCount = imUnreadCount;

  const handleToggleFeedLike = (postId: string) => {
    setFeedPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              liked: !p.liked,
              likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      )
    );
  };

  const handleAddFeedComment = (postId: string, text: string) => {
    setFeedPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `c_${Date.now()}`, user: user?.displayName || 'You', text },
              ],
            }
          : p
      )
    );
  };

  const handlePublishNewPost = (e: React.FormEvent, mode: ProfileMediaKind = 'post') => {
    e.preventDefault();
    const cleanCaption = newPostCaption.trim();
    const cleanTitle =
      newPostTitle.trim() ||
      (mode === 'reel'
        ? 'New Short / Reel'
        : mode === 'long_video'
        ? 'New Long Video'
        : 'New Creator Post');
    if (!cleanCaption && !newPostTitle.trim()) return;

    const newItem: ProfileMediaItem = {
      id: `pm_${Date.now()}`,
      kind: mode,
      title: cleanTitle,
      caption: cleanCaption || cleanTitle,
      mediaUrl: newPostMediaUrl || GENERATED_IMAGES.heroBanner,
      isVideo: newPostIsVideo,
      duration:
        mode === 'reel'
          ? newPostDuration || '0:30'
          : mode === 'long_video'
          ? newPostDuration || '06:40'
          : undefined,
      views: mode === 'post' ? undefined : '1',
      createdAtLabel: 'Just now',
    };
    setUploadedMediaItems((prev) => [newItem, ...prev]);

    const feedCreated: FeedPostItem = {
      id: `fp_${Date.now()}`,
      authorName: user?.displayName || profile.name,
      authorAvatar: user?.photoURL || profile.avatarUrl,
      handle: `@${(user?.displayName || profile.name).toLowerCase().replace(/\s+/g, '')}`,
      timeAgo: 'Just now',
      caption: `${mode === 'reel' ? '🎬 [Reel] ' : mode === 'long_video' ? '📺 [Long Video] ' : ''}${cleanTitle}${cleanCaption ? ` — ${cleanCaption}` : ''}`,
      image: newPostIsVideo ? undefined : newPostMediaUrl || undefined,
      likes: 1,
      liked: true,
      comments: [],
    };
    setFeedPosts((prev) => [feedCreated, ...prev]);
    setNewPostTitle('');
    setNewPostCaption('');
    setNewPostMediaUrl(GENERATED_IMAGES.heroBanner);
    setNewPostIsVideo(false);
    closeSheet();
    onShowToast(
      mode === 'reel'
        ? 'Reel uploaded to Profile & Feed'
        : mode === 'long_video'
        ? 'Long Video uploaded to Profile & Feed'
        : 'Post published to Profile & Feed'
    );
  };

  const boostablePostOptions = React.useMemo<BoostablePostOption[]>(() => {
    const items: BoostablePostOption[] = [
      ...uploadedMediaItems.map((m) => ({
        id: m.id,
        title: m.title,
        mediaType: m.kind,
        thumbnail: m.isVideo ? undefined : m.mediaUrl,
      })),
      {
        id: 'featured_video',
        title: featuredVideo.title,
        mediaType: 'long_video' as AdPostMediaType,
        thumbnail: featuredVideo.thumbnailUrl,
      },
      ...posts.map((p) => ({
        id: p.id,
        title: p.title,
        mediaType: 'post' as AdPostMediaType,
        thumbnail: p.image,
      })),
      ...feedPosts.map((fp) => ({
        id: fp.id,
        title: fp.caption.slice(0, 72) || `${fp.authorName} Post`,
        mediaType: 'post' as AdPostMediaType,
        thumbnail: fp.image,
      })),
    ];
    return items;
  }, [uploadedMediaItems, featuredVideo, posts, feedPosts]);

  const getPostPromoStatus = (postId: string) =>
    userAdPromotions.find((ad) => ad.postId === postId);

  const openBoostPostSheet = (option: BoostablePostOption) => {
    setSheet({ type: 'boostPost', post: option });
  };

  const innerContent = (
    <div
      className="relative w-full h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: theme.canvasBg, color: theme.textPrimary }}
    >
      {activeAppTab === 'feed' && (
        <FeedTabView
          theme={theme}
          posts={feedPosts}
          liveStreams={mergedLiveStreams}
          approvedAds={approvedAdPromotions}
          onBoostFeedPost={(fp) =>
            openBoostPostSheet({
              id: fp.id,
              title: fp.caption.slice(0, 80) || `${fp.authorName} Post`,
              mediaType: 'post',
              thumbnail: fp.image,
            })
          }
          onToggleLike={handleToggleFeedLike}
          onAddComment={handleAddFeedComment}
          onOpenLiveStream={handleOpenLiveStreamItem}
          onOpenCreatePost={() =>
            setSheet({ type: 'createMenu', mode: 'post' })
          }
          onOpenProfile={() => setActiveAppTab('profile')}
          onShowToast={onShowToast}
        />
      )}

      {activeAppTab === 'search' && (
        <SearchTabView
          state={state}
          liveStreams={mergedLiveStreams}
          onOpenProfile={() => setActiveAppTab('profile')}
          onOpenLiveStream={handleOpenLiveStreamItem}
          onAddToCart={onAddToCart}
        />
      )}

      {activeAppTab === 'live' && (
        <MeeiLiveView
          publicLiveRooms={publicLiveRooms}
          activeStream={activeLiveStream}
          onClearActiveStream={() => setActiveLiveStream(null)}
          adminBanner={adminBanner}
          isAdmin={isAdmin}
          onOpenAdminBanner={onOpenAdminBanner}
          onOpenSvipPanel={onOpenSvipPanel}
          onOpenSaAdminPanel={(tab) => onOpenAdminPanel?.(tab || 'sa_hub')}
          sharedGifts={sharedGifts}
          saMarquee={saMarquee}
          onOpenGoLive={() => openCreatorStudio('live_setup')}
          onJoinLiveRoom={(room) =>
            openCreatorStudio(mapModeToStudioScreen(room.mode), room)
          }
          onShowToast={onShowToast}
        />
      )}

      {activeAppTab === 'games' && (
        <MeeiGamesHub
          theme={theme}
          user={user}
          playerName={user?.displayName || profile.name}
          onShowToast={onShowToast}
        />
      )}

      {activeAppTab === 'im' && (
        <MeeiMessengerHub
          theme={theme}
          user={user}
          profileName={profile.name}
          profileAvatar={profile.avatarUrl}
          isVipSubscribed={isSubscribed}
          vipPerks={vipPerks}
          onOpenVipUpgrade={() => setSheet({ type: 'subscription' })}
          onBuyExtraVideoPack={onBuyExtraVideoPack}
          onConsumeVideoSeconds={onConsumeVideoSeconds}
          initialDirectCreatorOpen={openDirectInboxTrigger}
          onConsumedDirectCreatorTrigger={() => setOpenDirectInboxTrigger(false)}
          initialBoxTab={imBoxJumpTab}
          onConsumedBoxTab={() => setImBoxJumpTab(null)}
          followedUids={followedUids}
          onToggleFollow={onToggleFollow}
          systemNotifications={systemNotifications}
          localSystemAlerts={localSystemAlerts}
          onMarkSystemRead={onMarkSystemRead}
          localDirectMessages={localDirectMessages}
          onAcceptLocalRequest={onAcceptLocalRequest}
          onDeclineLocalRequest={onDeclineLocalRequest}
          onShowToast={onShowToast}
          onUnreadChange={setImUnreadCount}
        />
      )}

      {activeAppTab === 'profile' && (
        /* Scrollable User Profile (Shorts/Reels, Long Videos & Normal Posts + 3 Message Boxes) */
        <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
        {/* Hero Banner */}
        <section className="relative">
          <div className="relative h-[228px] w-full overflow-hidden">
            <ResilientImage
              src={profile.bannerUrl}
              alt={`${profile.name} travel banner`}
              fallbackLabel={profile.name}
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, rgba(12,10,9,0.28), rgba(12,10,9,0.42), ${theme.canvasBg})`,
              }}
            />

            {profile.scriptText && (
              <div className="absolute top-12 left-5 z-10 select-none pointer-events-none -rotate-3">
                <p className="font-script text-[28px] leading-[0.95] text-white/95 drop-shadow whitespace-pre-line">
                  {profile.scriptText}
                </p>
              </div>
            )}

            <div className="absolute top-11 right-4 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenProfileMessage('system')}
                aria-label="Open MEEi System Notifications"
                className="relative min-w-[44px] min-h-[44px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadSystemBoxCount > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums bg-sky-400 text-stone-950"
                  >
                    {unreadSystemBoxCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSheet({ type: 'share' })}
                aria-label="Share profile"
                className="min-w-[44px] min-h-[44px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            {onUpdateProfileMedia && (
              <button
                type="button"
                onClick={() => setSheet({ type: 'editMedia', focus: 'banner' })}
                aria-label="Edit cover photo"
                className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white hover:bg-black/80 transition-colors min-h-[32px]"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Edit Cover</span>
              </button>
            )}
          </div>

          {/* Avatar & Bio */}
          <div className="relative z-20 -mt-12 flex flex-col items-center px-5 text-center">
            <div className="relative">
              <div className="w-[92px] h-[92px] rounded-full p-[3px] bg-white shadow-xl overflow-hidden">
                <ResilientImage
                  src={profile.avatarUrl}
                  alt={`${profile.name} portrait`}
                  fallbackLabel={profile.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              {onUpdateProfileMedia && (
                <button
                  type="button"
                  onClick={() => setSheet({ type: 'editMedia', focus: 'avatar' })}
                  aria-label="Edit profile photo"
                  className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-stone-900 border-2 border-white text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <h1
                  className="font-serif text-2xl font-bold tracking-tight"
                  style={{ color: theme.textPrimary }}
                >
                  {profile.name}
                </h1>
                {profile.verified && (
                  <span
                    className="w-[18px] h-[18px] rounded-full bg-[#2B85F5] text-white flex items-center justify-center shrink-0"
                    title="Verified creator"
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
                {(profile.goldenBadgeEnabled !== false || isSubscribed) &&
                  profile.goldenBadgeEnabled !== false && (
                    <span
                      className="golden-shine-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wide shrink-0 shadow"
                      title="Admin-Controlled VIP Golden Shine Badge"
                    >
                      <Crown className="w-2.5 h-2.5 shrink-0" />
                      <span>VIP SHINE</span>
                    </span>
                  )}
              </div>

              {profile.subscriptionEnabled && (
                <button
                  type="button"
                  onClick={() => setSheet({ type: 'subscription' })}
                  className="golden-shine-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-tight whitespace-nowrap shrink-0 hover:scale-[1.03] active:scale-[0.98] transition-transform min-h-[32px]"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isSubscribed
                      ? 'VIP Active · Perks'
                      : profile.subscriptionLabel || 'Golden VIP'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFollow?.('creator_profile', !isFollowingProfile)}
                style={{
                  backgroundColor: isFollowingProfile ? 'rgba(16, 185, 129, 0.16)' : theme.cardBg,
                  borderColor: isFollowingProfile ? 'rgba(52, 211, 153, 0.5)' : theme.borderSubtle,
                  color: isFollowingProfile ? '#6EE7B7' : theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity min-h-[32px]"
              >
                {isFollowingProfile ? (
                  <UserCheck className="w-3 h-3 shrink-0" />
                ) : (
                  <UserPlus className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                )}
                <span>{isFollowingProfile ? 'Following' : 'Follow'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenProfileMessage('compose')}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity min-h-[32px]"
              >
                <MessageCircle className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                <span>Message</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCreatorCenter(true)}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity min-h-[32px]"
              >
                <LayoutGrid className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                <span>Creator Center</span>
              </button>

              <button
                type="button"
                onClick={() => openCreatorStudio('live_setup')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#24140d] border border-[#f5d680]/60 text-[#FCE9B2] text-[11px] font-bold whitespace-nowrap shrink-0 hover:bg-[#331c11] transition-colors min-h-[32px]"
              >
                <Radio className="w-3 h-3 text-[#ff3b4e] shrink-0" />
                <span>Creator Studio</span>
              </button>

              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={onOpenSvipPanel}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#f6d365] to-[#b97729] text-[#221107] text-[11px] font-extrabold whitespace-nowrap shrink-0 hover:brightness-105 transition-all min-h-[32px] shadow-sm"
                >
                  <Crown className="w-3 h-3 shrink-0" />
                  <span>SVIP</span>
                </button>
              )}

              {isAdmin && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => onOpenAdminPanel('sa_hub')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-200 text-[11px] font-extrabold whitespace-nowrap shrink-0 hover:bg-amber-500/30 transition-colors min-h-[32px]"
                >
                  <ShieldCheck className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>SA Admin</span>
                </button>
              )}
            </div>

            <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextWithFallback(displayedMeeiId);
                  onShowToast(
                    ok
                      ? `Copied Profile ID: ${displayedMeeiId}`
                      : `Profile ID: ${displayedMeeiId}`
                  );
                }}
                title="Tap to copy Profile ID"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: isSubscribed ? 'rgba(245, 214, 128, 0.55)' : theme.borderSubtle,
                  color: theme.textSecondary,
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold hover:opacity-90 active:scale-95 transition-all"
              >
                <span>{activeCountryOption.flag}</span>
                <span className="font-mono tracking-wide">ID: {displayedMeeiId}</span>
                <Copy className="w-3 h-3 opacity-80" />
                {isSubscribed && (
                  <span className="text-[9.5px] font-bold text-amber-400">
                    · SVIP ({monthlyIdChangesLeft}/2)
                  </span>
                )}
              </button>
              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={onOpenSvipPanel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#24140d] border border-[#f5d680]/45 text-[10px] font-bold text-[#f5d680] hover:bg-[#331c11] transition-colors"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>SVIP Hub</span>
                </button>
              )}
            </div>

            <p
              className="mt-1 text-[11px] font-semibold tracking-wide"
              style={{ color: theme.textSecondary }}
            >
              {profile.tagline}
            </p>

            <p
              className="mt-2 text-xs leading-relaxed max-w-[315px]"
              style={{ color: theme.textMuted }}
            >
              {profile.bio}
            </p>

            {/* Social Buttons */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              {socials
                .filter((s) => s.enabled)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onShowToast(`Opening ${s.name} (${s.handle})`)}
                    aria-label={s.name}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center hover:-translate-y-0.5 transition-transform"
                  >
                    {renderSocialGlyph(s.id)}
                  </button>
                ))}
            </div>
          </div>
        </section>

        {/* User Profile Upload Button & Media Showcase (Reels, Long Videos & Normal Posts with Boost Post) */}
        <section className="px-3.5 mt-4 space-y-4">
          <div className="flex items-center justify-end gap-2 flex-wrap">
            {onOpenOpeningAds && (
              <button
                type="button"
                onClick={onOpenOpeningAds}
                className="px-3.5 py-2 rounded-xl border border-[#f5d680]/55 bg-[#24140d] text-[#FCE9B2] text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[38px] shadow hover:bg-[#331c11] transition-colors"
              >
                <Megaphone className="w-3.5 h-3.5 text-[#f5d680]" />
                <span>App Opening Ad</span>
                {userOpeningAds.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#f5d680] text-[#221107] text-[9.5px] font-black leading-none">
                    {userOpeningAds.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setSheet({
                  type: 'createMenu',
                  mode: 'menu',
                })
              }
              className="golden-shine-btn px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[38px] shadow"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>

          {/* SHORTS / REELS GRID */}
          <div className="grid grid-cols-3 gap-2">
            {uploadedMediaItems
              .filter((m) => m.kind === 'reel')
              .map((reel) => {
                const promo = getPostPromoStatus(reel.id);
                return (
                  <div
                    key={reel.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${Math.max(10, theme.radius - 2)}px`,
                    }}
                    className="relative aspect-[9/15] border overflow-hidden text-left group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item: reel })}
                      className="w-full h-full block text-left"
                    >
                      {reel.isVideo ? (
                        <video
                          src={reel.mediaUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ResilientImage
                          src={reel.mediaUrl}
                          alt={reel.title}
                          fallbackLabel={reel.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                      <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 border border-white/40 text-white flex items-center justify-center">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </span>
                      <div className="absolute bottom-7 inset-x-1.5">
                        <p className="text-[10px] font-bold text-white leading-tight line-clamp-2">
                          {reel.title}
                        </p>
                        <p className="text-[8.5px] text-white/75 mt-0.5 tabular-nums">
                          ▶ {reel.views || 'New'} · {reel.duration || '0:30'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openBoostPostSheet({
                          id: reel.id,
                          title: reel.title,
                          mediaType: 'reel',
                          thumbnail: reel.isVideo ? undefined : reel.mediaUrl,
                        })
                      }
                      className="absolute bottom-1.5 inset-x-1.5 py-1 rounded-lg bg-amber-400/90 hover:bg-amber-300 text-stone-950 text-[9px] font-extrabold inline-flex items-center justify-center gap-1 shadow"
                    >
                      <Megaphone className="w-2.5 h-2.5" />
                      <span>
                        {promo
                          ? promo.status === 'APPROVED'
                            ? 'Promoted'
                            : promo.status === 'REJECTED'
                              ? 'Boost Again'
                              : 'Pending'
                          : 'Boost Post'}
                      </span>
                    </button>
                  </div>
                );
              })}
          </div>

          {/* FEATURED & UPLOADED LONG VIDEOS */}
          <div className="space-y-3">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius}px`,
              }}
              className="border overflow-hidden flex items-stretch"
            >
              <button
                type="button"
                onClick={() => setSheet({ type: 'video' })}
                aria-label={`Play ${featuredVideo.title}`}
                className="relative w-[42%] min-h-[128px] group overflow-hidden shrink-0"
              >
                <ResilientImage
                  src={featuredVideo.thumbnailUrl}
                  alt={featuredVideo.title}
                  fallbackLabel={featuredVideo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/25" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm border border-white/60 flex items-center justify-center text-white">
                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                  </span>
                </div>
                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white tabular-nums">
                  14:28
                </span>
              </button>

              <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                <div>
                  <p
                    className="text-[10px] font-bold tracking-wide"
                    style={{ color: theme.accentColor }}
                  >
                    {featuredVideo.badge}
                  </p>
                  <h2
                    className="mt-1 font-serif text-[14px] font-bold leading-tight"
                    style={{ color: theme.textPrimary }}
                  >
                    {featuredVideo.title}
                  </h2>
                  <p
                    className="mt-1 text-[10.5px] leading-snug line-clamp-2"
                    style={{ color: theme.textMuted }}
                  >
                    {featuredVideo.description}
                  </p>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'video' })}
                    style={{
                      backgroundColor: theme.ctaBg,
                      color: theme.ctaText,
                    }}
                    className="flex-1 min-h-[30px] font-semibold text-[10px] px-2.5 py-1 rounded-full flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span className="truncate">{featuredVideo.ctaLabel}</span>
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openBoostPostSheet({
                        id: 'featured_video',
                        title: featuredVideo.title,
                        mediaType: 'long_video',
                        thumbnail: featuredVideo.thumbnailUrl,
                      })
                    }
                    className="min-h-[30px] px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <Megaphone className="w-3 h-3" />
                    <span>Boost</span>
                  </button>
                </div>
              </div>
            </div>

            {uploadedMediaItems
              .filter((m) => m.kind === 'long_video')
              .map((vid) => {
                const promo = getPostPromoStatus(vid.id);
                return (
                  <div
                    key={vid.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${theme.radius}px`,
                    }}
                    className="w-full border overflow-hidden flex items-center gap-3 p-2.5 text-left group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                      className="relative w-28 aspect-video rounded-xl overflow-hidden shrink-0 bg-black"
                    >
                      {vid.isVideo ? (
                        <video
                          src={vid.mediaUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ResilientImage
                          src={vid.mediaUrl}
                          alt={vid.title}
                          fallbackLabel={vid.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <span className="w-7 h-7 rounded-full bg-black/70 border border-white/60 flex items-center justify-center text-white">
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        </span>
                      </span>
                      <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white tabular-nums">
                        {vid.duration || '08:15'}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                        className="text-left block w-full"
                      >
                        <p className="text-xs font-bold leading-snug line-clamp-2" style={{ color: theme.textPrimary }}>
                          {vid.title}
                        </p>
                        <p className="text-[10px] mt-0.5 line-clamp-1" style={{ color: theme.textMuted }}>
                          {vid.views || '1'} views · {vid.createdAtLabel}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openBoostPostSheet({
                            id: vid.id,
                            title: vid.title,
                            mediaType: 'long_video',
                            thumbnail: vid.isVideo ? undefined : vid.mediaUrl,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[9.5px] font-extrabold"
                      >
                        <Megaphone className="w-2.5 h-2.5" />
                        <span>
                          {promo
                            ? promo.status === 'APPROVED'
                              ? 'Promoted'
                              : promo.status === 'REJECTED'
                                ? 'Boost Again'
                                : 'Pending Admin'
                            : 'Boost Post'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* NORMAL POSTS */}
          <div className="space-y-3">
            {uploadedMediaItems
              .filter((m) => m.kind === 'post')
              .map((item) => {
                const promo = getPostPromoStatus(item.id);
                return (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${theme.radius}px`,
                    }}
                    className="w-full border overflow-hidden text-left p-2.5 flex items-center gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item })}
                      className="w-16 h-16 rounded-xl overflow-hidden shrink-0"
                    >
                      <ResilientImage
                        src={item.mediaUrl}
                        alt={item.title}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'mediaPlayer', item })}
                        className="text-left block w-full"
                      >
                        <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                          {item.title}
                        </p>
                        <p className="text-[11px] line-clamp-1 mt-0.5" style={{ color: theme.textMuted }}>
                          {item.caption}
                        </p>
                      </button>
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-semibold" style={{ color: theme.accentColor }}>
                          {item.createdAtLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openBoostPostSheet({
                              id: item.id,
                              title: item.title,
                              mediaType: 'post',
                              thumbnail: item.mediaUrl,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-[9.5px] font-extrabold"
                        >
                          <Megaphone className="w-2.5 h-2.5" />
                          <span>{promo ? promo.status : 'Boost Post'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

            <div className="grid grid-cols-2 gap-2">
              {posts.map((post) => {
                const promo = getPostPromoStatus(post.id);
                return (
                  <div
                    key={post.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${Math.max(10, theme.radius - 2)}px`,
                    }}
                    className="border overflow-hidden text-left flex flex-col justify-between group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'post', post })}
                      className="text-left block w-full"
                    >
                      <div className="h-24 w-full overflow-hidden">
                        <ResilientImage
                          src={post.image}
                          alt={post.title}
                          fallbackLabel={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2 pb-1">
                        <p
                          className="text-[11px] font-bold leading-snug line-clamp-2"
                          style={{ color: theme.textPrimary }}
                        >
                          {post.title}
                        </p>
                        <span className="text-[9.5px] block mt-1" style={{ color: theme.textMuted }}>
                          {post.date}
                        </span>
                      </div>
                    </button>
                    <div className="px-2 pb-2 pt-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          openBoostPostSheet({
                            id: post.id,
                            title: post.title,
                            mediaType: 'post',
                            thumbnail: post.image,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[9.5px] font-extrabold inline-flex items-center justify-center gap-1"
                      >
                        <Megaphone className="w-2.5 h-2.5" />
                        <span>
                          {promo
                            ? promo.status === 'APPROVED'
                              ? 'Promoted'
                              : promo.status === 'REJECTED'
                                ? 'Re-Boost'
                                : 'Pending'
                            : 'Boost Post'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'post', post })}
                        aria-label={`Open ${post.title}`}
                        style={{
                          backgroundColor: theme.elevBg,
                          color: theme.textPrimary,
                        }}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0"
                      >
                        →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-5 px-4 text-center">
          <p
            className="text-xs font-medium"
            style={{ color: theme.textSecondary }}
          >
            {footer.brandLabel}
          </p>
          <div
            className="mt-1.5 flex items-center justify-center gap-3 text-[11px]"
            style={{ color: theme.textMuted }}
          >
            <button
              type="button"
              onClick={() => setSheet({ type: 'legal', title: 'Privacy Policy' })}
              className="hover:underline"
            >
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSheet({ type: 'legal', title: 'Terms of Service' })}
              className="hover:underline"
            >
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSheet({ type: 'legal', title: 'Press & Collaborations' })}
              className="hover:underline"
            >
              Contact
            </button>
          </div>
        </footer>
        </div>
      )}

      {/* Main 7-Item App Bottom Navigation Bar (3 Left · + Center · 3 Right) */}
      <nav
        aria-label="Main app navigation"
        style={{
          backgroundColor: `${theme.cardBg}F2`,
          borderColor: theme.borderSubtle,
        }}
        className="relative z-30 shrink-0 border-t backdrop-blur-md grid grid-cols-7 items-center px-1 pt-1.5 pb-1.5"
      >
        {/* Left 1: Feed */}
        <button
          type="button"
          onClick={() => setActiveAppTab('feed')}
          style={{
            color: activeAppTab === 'feed' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Home className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Feed
          </span>
        </button>

        {/* Left 2: Search */}
        <button
          type="button"
          onClick={() => setActiveAppTab('search')}
          style={{
            color: activeAppTab === 'search' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Search className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Search
          </span>
        </button>

        {/* Left 3: Live */}
        <button
          type="button"
          onClick={() => setActiveAppTab('live')}
          style={{
            color: activeAppTab === 'live' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Radio className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Live
          </span>
        </button>

        {/* Center: + Action Button (Create Post & Go Live) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setSheet({ type: 'createMenu', mode: 'menu' })}
            aria-label="Create Post or Go Live"
            className="w-11 h-11 -mt-4 rounded-full golden-shine-btn flex items-center justify-center shadow-lg border-2 border-white/80 hover:scale-105 active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" strokeWidth={2.75} />
          </button>
        </div>

        {/* Right 1: Games */}
        <button
          type="button"
          onClick={() => setActiveAppTab('games')}
          style={{
            color: activeAppTab === 'games' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Gamepad2 className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Games
          </span>
        </button>

        {/* Right 2: IM */}
        <button
          type="button"
          onClick={() => setActiveAppTab('im')}
          style={{
            color: activeAppTab === 'im' ? theme.accentColor : theme.textMuted,
          }}
          className="relative flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <div className="relative">
            <MessageCircle className="w-[18px] h-[18px]" />
            {unreadImCount > 0 && (
              <span
                className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[8.5px] font-bold flex items-center justify-center tabular-nums"
                style={{ backgroundColor: theme.accentColor, color: '#0D0A08' }}
              >
                {unreadImCount}
              </span>
            )}
          </div>
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            IM
          </span>
        </button>

        {/* Right 3: Profile */}
        <button
          type="button"
          onClick={() => setActiveAppTab('profile')}
          style={{
            color: activeAppTab === 'profile' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <UserIcon className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Profile
          </span>
        </button>
      </nav>

      {/* Bottom Sheet Overlay inside Phone */}
      {sheet.type !== 'none' && (
        <>
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-xs z-40"
            onClick={closeSheet}
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 bg-stone-900 border-t border-white/15 p-4 max-h-[82%] overflow-y-auto text-stone-100 shadow-2xl ${
              platform === 'ios' ? 'rounded-t-3xl' : 'rounded-t-[28px]'
            }`}
          >
            <div className="w-10 h-1 bg-white/25 rounded-full mx-auto mb-3.5" />

            {sheet.type === 'createMenu' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {sheet.mode === 'menu'
                        ? 'Create & Upload on MEEi'
                        : sheet.mode === 'reel'
                        ? 'Upload Shorts / Reel'
                        : sheet.mode === 'long_video'
                        ? 'Upload Long Video'
                        : 'Create Normal Post'}
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      {sheet.mode === 'menu'
                        ? 'Upload Reels, Long Videos, Normal Posts or Go Live'
                        : 'Publishes to your Profile & MEEi Feed'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sheet.mode === 'menu' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNewPostIsVideo(false);
                          setNewPostDuration('0:30');
                          setSheet({ type: 'createMenu', mode: 'reel' });
                        }}
                        className="p-3 rounded-2xl bg-stone-950 border border-white/15 hover:border-rose-400/60 text-left space-y-2 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
                          <Clapperboard className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">Shorts / Reel</p>
                          <p className="text-[10px] text-stone-400">9:16 Video</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewPostIsVideo(false);
                          setNewPostDuration('06:40');
                          setSheet({ type: 'createMenu', mode: 'long_video' });
                        }}
                        className="p-3 rounded-2xl bg-stone-950 border border-white/15 hover:border-sky-400/60 text-left space-y-2 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center">
                          <Film className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">Long Video</p>
                          <p className="text-[10px] text-stone-400">16:9 Vlog</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNewPostIsVideo(false);
                          setSheet({ type: 'createMenu', mode: 'post' });
                        }}
                        className="p-3 rounded-2xl bg-stone-950 border border-white/15 hover:border-amber-400/60 text-left space-y-2 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-xl bg-white text-stone-950 flex items-center justify-center">
                          <FilePlus2 className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">Normal Post</p>
                          <p className="text-[10px] text-stone-400">Photo &amp; Text</p>
                        </div>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => openCreatorStudio('live_setup')}
                        className="p-3.5 rounded-2xl bg-gradient-to-br from-[#23140c] to-[#120a06] border border-[#f5d680]/55 hover:border-[#f5d680] text-left space-y-1.5 transition-colors"
                      >
                        <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/30">
                          <Video className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#FCE9B2]">Go Live</p>
                          <p className="text-[10px] text-[#e7cf9a]">Creator Studio</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => openCreatorStudio('pk_1v1')}
                        className="p-3.5 rounded-2xl bg-[#1c110b] border border-[#f5d680]/30 hover:border-[#f5d680]/65 text-left space-y-1.5 transition-colors"
                      >
                        <span className="inline-flex px-2 py-1 rounded-lg bg-gradient-to-r from-[#f5d680] to-[#cf9a2e] text-[#1d120c] text-[10px] font-black tracking-wide">
                          PK
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">1V1 / Multi PK</p>
                          <p className="text-[10px] text-stone-400">Live Battle</p>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {sheet.mode !== 'menu' && (
                  <form
                    onSubmit={(e) =>
                      handlePublishNewPost(
                        e,
                        sheet.mode === 'reel'
                          ? 'reel'
                          : sheet.mode === 'long_video'
                          ? 'long_video'
                          : 'post'
                      )
                    }
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder={
                        sheet.mode === 'reel'
                          ? 'Reel title (e.g. Sunset Dance Challenge)'
                          : sheet.mode === 'long_video'
                          ? 'Long video title (e.g. Full Trip Vlog)'
                          : 'Post headline...'
                      }
                      className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                    />
                    <textarea
                      rows={2}
                      required
                      value={newPostCaption}
                      onChange={(e) => setNewPostCaption(e.target.value)}
                      placeholder="Write a caption or description..."
                      className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                    />
                    <div className="flex items-center gap-2">
                      <label className="flex-1 min-h-[40px] rounded-xl bg-stone-950 border border-white/15 text-xs font-semibold text-stone-200 flex items-center justify-center gap-2 cursor-pointer px-3">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {sheet.mode === 'post'
                            ? 'Upload Photo'
                            : 'Upload Video / Cover'}
                        </span>
                        <input
                          type="file"
                          accept={sheet.mode === 'post' ? 'image/*' : 'video/*,image/*'}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            if (file.type.startsWith('video/')) {
                              const blobUrl = URL.createObjectURL(file);
                              setNewPostMediaUrl(blobUrl);
                              setNewPostIsVideo(true);
                              setNewPostDuration(sheet.mode === 'reel' ? '0:28' : '08:12');
                              onShowToast(`Video attached: ${file.name}`);
                              return;
                            }
                            try {
                              const dataUrl = await processUploadedImage(file, 960);
                              setNewPostMediaUrl(dataUrl);
                              setNewPostIsVideo(false);
                              onShowToast('Image attached');
                            } catch {
                              onShowToast('Unable to read media file');
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setSheet({ type: 'createMenu', mode: 'menu' })
                        }
                        className="px-3.5 min-h-[40px] rounded-xl bg-stone-800 text-xs font-semibold"
                      >
                        Back
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[44px] rounded-full golden-shine-btn font-bold text-xs"
                    >
                      {sheet.mode === 'reel'
                        ? 'Upload Shorts / Reel'
                        : sheet.mode === 'long_video'
                        ? 'Upload Long Video'
                        : 'Publish Normal Post'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {sheet.type === 'mediaPlayer' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    {sheet.item.kind === 'reel'
                      ? 'Shorts / Reel'
                      : sheet.item.kind === 'long_video'
                      ? 'Long Video'
                      : 'Normal Post'}{' '}
                    · {sheet.item.createdAtLabel}
                  </span>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div
                  className={`relative rounded-2xl overflow-hidden bg-black border border-white/10 ${
                    sheet.item.kind === 'reel'
                      ? 'aspect-[9/14] max-h-[340px] mx-auto'
                      : 'aspect-video'
                  }`}
                >
                  {sheet.item.isVideo ? (
                    <video
                      src={sheet.item.mediaUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ResilientImage
                      src={sheet.item.mediaUrl}
                      alt={sheet.item.title}
                      fallbackLabel={sheet.item.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div>
                  <h4 className="font-serif text-base font-bold text-white">
                    {sheet.item.title}
                  </h4>
                  <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                    {sheet.item.caption}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openBoostPostSheet({
                      id: sheet.item.id,
                      title: sheet.item.title,
                      mediaType: sheet.item.kind,
                      thumbnail: sheet.item.isVideo ? undefined : sheet.item.mediaUrl,
                    })
                  }
                  className="w-full min-h-[42px] rounded-full golden-shine-btn font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Boost Post (Paid Promotion)</span>
                </button>
              </div>
            )}

            {sheet.type === 'boostPost' && (
              <BoostPostSheet
                initialPost={sheet.post}
                availablePosts={boostablePostOptions}
                userAdPromotions={userAdPromotions}
                onSubmitAdPromotion={onSubmitAdPromotion}
                onClose={closeSheet}
                onShowToast={onShowToast}
              />
            )}

            {sheet.type === 'profileMessages' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {profile.name} · Messages
                    </h4>
                    <p className="text-[10.5px] text-stone-400">
                      Main Message Box · Request Box · MEEi System Notices
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-stone-950 border border-white/10">
                  {(
                    [
                      { id: 'compose', label: 'Message' },
                      { id: 'inbox', label: `Inbox (${mainInboxCount})` },
                      { id: 'request', label: `Req (${requestBoxCount})` },
                      { id: 'system', label: `Sys (${unreadSystemBoxCount})` },
                    ] as { id: 'compose' | ImBoxTab; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSheet({ type: 'profileMessages', tab: t.id })}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-colors truncate ${
                        sheet.tab === t.id
                          ? 'bg-white text-stone-950'
                          : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {sheet.tab === 'compose' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = profileMsgText.trim();
                      if (!clean) return;
                      onSendProfileMessage?.({
                        text: clean,
                        isFollowingOwner: isFollowingProfile,
                        isVipSender: isSubscribed,
                      });
                      setProfileMsgText('');
                      setSheet({
                        type: 'profileMessages',
                        tab: isFollowingProfile || isSubscribed ? 'inbox' : 'request',
                      });
                    }}
                    className="space-y-3"
                  >
                    <div
                      className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                        isFollowingProfile || isSubscribed
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                          : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                      }`}
                    >
                      <span className="font-semibold">
                        {isFollowingProfile || isSubscribed
                          ? 'Followed / VIP Active -> Delivers to Main Message Box'
                          : 'Not Followed & No VIP -> Delivers to Request Message Box'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFollow?.('creator_profile', !isFollowingProfile)}
                        className="px-2 py-1 rounded-lg bg-white/15 text-white text-[10px] font-bold shrink-0"
                      >
                        {isFollowingProfile ? 'Unfollow' : 'Follow'}
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      required
                      value={profileMsgText}
                      onChange={(e) => setProfileMsgText(e.target.value)}
                      placeholder={`Write a message to ${profile.name}...`}
                      className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleOpenDirectInbox}
                        className="min-h-[40px] rounded-xl bg-stone-800 text-xs font-semibold text-white"
                      >
                        Open Full IM Chat
                      </button>
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-xl golden-shine-btn text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Message</span>
                      </button>
                    </div>
                  </form>
                )}

                {sheet.tab === 'inbox' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {localDirectMessages
                      .filter((m) => m.boxType === 'inbox')
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-xl bg-stone-950 border border-white/10 flex items-start gap-2.5"
                        >
                          <img
                            src={entry.senderAvatar}
                            alt={entry.senderName}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {entry.senderName}
                              </span>
                              <span className="text-[9.5px] text-stone-400">
                                {entry.timeLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-300 mt-0.5">{entry.text}</p>
                          </div>
                        </div>
                      ))}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('inbox')}
                      className="w-full py-2 rounded-xl bg-white text-stone-950 text-xs font-bold"
                    >
                      Open Main Inbox in IM
                    </button>
                  </div>
                )}

                {sheet.tab === 'request' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {localDirectMessages.filter((m) => m.boxType === 'request').length === 0 ? (
                      <p className="text-xs text-stone-400 text-center py-6">
                        No pending message requests.
                      </p>
                    ) : (
                      localDirectMessages
                        .filter((m) => m.boxType === 'request')
                        .map((entry) => (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-xl bg-stone-950 border border-amber-400/30 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {entry.senderName}
                              </span>
                              <span className="text-[9.5px] text-amber-300">Request</span>
                            </div>
                            <p className="text-[11px] text-stone-300">{entry.text}</p>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => onAcceptLocalRequest?.(entry.id, false)}
                                className="py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onAcceptLocalRequest?.(entry.id, true)}
                                className="py-1.5 rounded-lg bg-[#e5f362] text-stone-950 text-[10px] font-bold"
                              >
                                Follow &amp; Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeclineLocalRequest?.(entry.id)}
                                className="py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-semibold"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('request')}
                      className="w-full py-2 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold"
                    >
                      Open Request Box in IM
                    </button>
                  </div>
                )}

                {sheet.tab === 'system' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {[
                      ...systemNotifications.map((n) => ({
                        id: n.notifId,
                        title: n.title,
                        body: n.body,
                        read: n.read,
                      })),
                      ...localSystemAlerts.map((n) => ({
                        id: n.id,
                        title: n.title,
                        body: n.body,
                        read: n.read,
                      })),
                    ].map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onMarkSystemRead?.(n.id)}
                        className="w-full text-left p-2.5 rounded-xl bg-stone-950 border border-sky-400/30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{n.title}</span>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-stone-300 mt-0.5">{n.body}</p>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('system')}
                      className="w-full py-2 rounded-xl bg-sky-400 text-stone-950 text-xs font-bold"
                    >
                      Open MEEi System Box in IM
                    </button>
                  </div>
                )}
              </div>
            )}

            {sheet.type === 'share' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-serif text-base font-bold">
                    Share {profile.name}
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="bg-stone-950 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-300 truncate">
                    {profile.url}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 bg-white text-stone-950 text-xs font-bold px-3 py-1.5 rounded-full shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}

            {sheet.type === 'editMedia' && onUpdateProfileMedia && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {sheet.focus === 'avatar'
                        ? 'Edit Profile Photo'
                        : 'Edit Cover Photo'}
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      Upload from device, pick a preset, or paste an image URL
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Switch between Avatar & Cover */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-950 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editMedia', focus: 'avatar' })}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      sheet.focus === 'avatar'
                        ? 'bg-white text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Profile Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editMedia', focus: 'banner' })}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      sheet.focus === 'banner'
                        ? 'bg-white text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Cover Banner
                  </button>
                </div>

                {sheet.focus === 'avatar' ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 bg-stone-950 border border-white/10 rounded-2xl p-3">
                      <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white shrink-0">
                        <ResilientImage
                          src={profile.avatarUrl}
                          alt="Profile preview"
                          fallbackLabel={profile.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="flex-1 min-h-[44px] rounded-xl bg-white text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity px-3">
                        <Upload className="w-4 h-4" />
                        <span>Upload Profile Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const dataUrl = await processUploadedImage(file, 512);
                              onUpdateProfileMedia({ avatarUrl: dataUrl });
                              onShowToast('Profile photo updated');
                            } catch {
                              onShowToast('Unable to read image file');
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {AVATAR_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            onUpdateProfileMedia({ avatarUrl: preset.url });
                            onShowToast(`Applied ${preset.label}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-stone-950 border border-white/15 text-[11px] font-medium text-stone-200 hover:border-white/40"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={profile.avatarUrl}
                      onChange={(e) =>
                        onUpdateProfileMedia({ avatarUrl: e.target.value })
                      }
                      placeholder="Paste profile image URL"
                      className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative h-24 rounded-2xl overflow-hidden border border-white/15">
                      <ResilientImage
                        src={profile.bannerUrl}
                        alt="Cover preview"
                        fallbackLabel={profile.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <label className="w-full min-h-[44px] rounded-xl bg-white text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity px-3">
                      <Upload className="w-4 h-4" />
                      <span>Upload Cover Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const dataUrl = await processUploadedImage(file, 1200);
                            onUpdateProfileMedia({ bannerUrl: dataUrl });
                            onShowToast('Cover photo updated');
                          } catch {
                            onShowToast('Unable to read image file');
                          }
                        }}
                      />
                    </label>

                    <div className="flex flex-wrap gap-2">
                      {BANNER_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            onUpdateProfileMedia({ bannerUrl: preset.url });
                            onShowToast(`Applied ${preset.label}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-stone-950 border border-white/15 text-[11px] font-medium text-stone-200 hover:border-white/40"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={profile.bannerUrl}
                      onChange={(e) =>
                        onUpdateProfileMedia({ bannerUrl: e.target.value })
                      }
                      placeholder="Paste cover image URL"
                      className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                )}
              </div>
            )}

            {sheet.type === 'category' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-serif text-base font-bold">
                      {sheet.item.title}
                    </h4>
                    <p className="text-xs text-stone-400">
                      {sheet.item.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  {sheet.item.items.map((entry) => (
                    <button
                      key={entry.label}
                      type="button"
                      onClick={() => {
                        onShowToast(`Opened ${entry.label}`);
                        closeSheet();
                      }}
                      className="w-full text-left bg-stone-950 hover:bg-stone-800 border border-white/10 rounded-xl p-3 flex items-center justify-between transition-colors"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {entry.label}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {entry.meta}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sheet.type === 'video' && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold text-stone-300">
                    {featuredVideo.badge} · 14:28
                  </span>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video border border-white/10">
                  <ResilientImage
                    src={featuredVideo.thumbnailUrl}
                    alt={featuredVideo.title}
                    fallbackLabel={featuredVideo.title}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30">
                    <div className="w-12 h-12 rounded-full bg-white text-stone-950 flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                    <span className="mt-2 text-[11px] font-semibold bg-black/75 px-3 py-1 rounded-full">
                      {featuredVideo.title}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-stone-300 mt-3 leading-relaxed">
                  {featuredVideo.description}
                </p>
              </div>
            )}

            {sheet.type === 'post' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-stone-400">
                    {sheet.post.date} · {sheet.post.readTime}
                  </span>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="h-36 rounded-xl overflow-hidden mb-3">
                  <ResilientImage
                    src={sheet.post.image}
                    alt={sheet.post.title}
                    fallbackLabel={sheet.post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h4 className="font-serif text-lg font-bold text-white">
                  {sheet.post.title}
                </h4>
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">
                  {sheet.post.excerpt}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openBoostPostSheet({
                      id: sheet.post.id,
                      title: sheet.post.title,
                      mediaType: 'post',
                      thumbnail: sheet.post.image,
                    })
                  }
                  className="mt-4 w-full min-h-[42px] rounded-full golden-shine-btn font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Boost Post (Paid Promotion)</span>
                </button>
              </div>
            )}

            {sheet.type === 'allPosts' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-serif text-base font-bold">
                    All Stories ({posts.length})
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2.5">
                  {posts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSheet({ type: 'post', post: p })}
                      className="w-full text-left flex items-center gap-3 bg-stone-950 p-2.5 rounded-xl border border-white/10"
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                        <ResilientImage
                          src={p.image}
                          alt={p.title}
                          fallbackLabel={p.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {p.date} · {p.readTime}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sheet.type === 'cart' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-serif text-base font-bold">
                      Curated Shopping Bag
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      Worldwide shipping available
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-xs text-stone-400">
                      Your shopping bag is empty.
                    </p>
                    <p className="text-[11px] text-stone-300 mt-1">
                      Tap + on any favorite item to add it.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between bg-stone-950 p-2.5 rounded-xl border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                              <ResilientImage
                                src={item.image}
                                alt={item.name}
                                fallbackLabel={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-stone-400 tabular-nums">
                                ${(item.price * item.qty).toFixed(2)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 bg-stone-800 px-2 py-1 rounded-full shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="w-6 h-6 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-semibold tabular-nums min-w-[16px] text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(item.id, 1)}
                              aria-label="Increase quantity"
                              className="w-6 h-6 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-stone-400">Subtotal</span>
                      <span className="text-base font-bold text-white tabular-nums">
                        ${subtotal.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onCheckout();
                        closeSheet();
                      }}
                      className="mt-3 w-full min-h-[44px] bg-white text-stone-950 font-bold text-xs rounded-full hover:opacity-90 transition-opacity"
                    >
                      Express Checkout
                    </button>
                  </>
                )}
              </div>
            )}

            {sheet.type === 'subscription' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full golden-shine-btn flex items-center justify-center">
                      <Crown className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="font-serif text-base font-bold text-white">
                        {profile.name} Golden VIP Pass
                      </h4>
                      <p className="text-[11px] text-amber-300">
                        SVIP ID · 10m/day Video Call · VIP Shine · Direct Inbox
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {isSubscribed ? (
                  <div className="space-y-3">
                    {/* Active VIP Golden Shine Status */}
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-[#2a1a0d] to-stone-950 border border-amber-400/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold">
                          <Crown className="w-3 h-3" />
                          <span>VIP GOLDEN SHINE ACTIVE</span>
                        </span>
                        <span className="text-[10.5px] font-semibold text-emerald-300">
                          All 4 VIP Benefits Unlocked
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-snug">
                        Your Golden Shine badge is live on profile &amp; Direct Inbox messaging with {profile.name} is active.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenDirectInbox}
                        className="w-full min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-amber-300/35 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Open Direct Inbox Message</span>
                      </button>
                    </div>

                    {/* 1. VIP User ID Privilege (2x per month, Own Country Only) */}
                    <div className="p-3 rounded-2xl bg-stone-950 border border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="text-xs font-bold text-white">
                            VIP User ID Privilege (2 Times / Month)
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                          {monthlyIdChangesLeft} / 2 left
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] bg-stone-900/90 border border-white/10 rounded-xl px-2.5 py-1.5">
                        <span className="text-stone-400">Active User ID:</span>
                        <span className="font-mono font-bold text-white">
                          {activeCountryOption.flag} {displayedMeeiId}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        <div className="w-full rounded-xl bg-stone-900 border border-amber-400/25 px-2.5 py-2 text-xs text-amber-200 flex items-center justify-between">
                          <span>
                            {activeCountryOption.flag} {activeCountryOption.label}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300 uppercase">
                            Own Country Locked
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={svipSlug}
                            onChange={(e) =>
                              setSvipSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14))
                            }
                            placeholder="New ID (e.g. KING007)"
                            className="flex-1 min-w-0 rounded-xl bg-stone-900 border border-white/15 px-2.5 py-2 text-xs font-mono text-white outline-none focus:border-amber-400"
                          />
                          <button
                            type="button"
                            disabled={svipSaving || monthlyIdChangesLeft <= 0 || svipSlug.trim().length < 3}
                            onClick={async () => {
                              setSvipSaving(true);
                              const ok = await onChangeSvipId?.(svipCountry, svipSlug);
                              if (ok) setSvipSlug('');
                              setSvipSaving(false);
                            }}
                            className="px-3 min-h-[36px] rounded-xl golden-shine-btn text-[11px] font-bold shrink-0 disabled:opacity-50"
                          >
                            {svipSaving ? 'Saving...' : 'Change ID'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-stone-400">
                        Change your User ID twice every month — switch between own country User IDs. Only
                      </p>
                    </div>

                    {/* 2. Daily 10 Mins Creator Video Call + ₹100 / 20 Mins Top-Up */}
                    <div className="p-3 rounded-2xl bg-stone-950 border border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="text-xs font-bold text-white">
                            Creator Video Call Minutes
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-300 tabular-nums">
                          10 mins/day VIP
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-xl bg-stone-900 border border-white/10">
                          <p className="text-[10px] text-stone-400">Daily Free Left</p>
                          <p className="font-mono font-bold text-amber-300 tabular-nums mt-0.5">
                            {formatTimerMmSs(dailyVideoRemainingSec)} / 10:00
                          </p>
                        </div>
                        <div className="p-2 rounded-xl bg-stone-900 border border-white/10">
                          <p className="text-[10px] text-stone-400">Purchased Balance</p>
                          <p className="font-mono font-bold text-emerald-300 tabular-nums mt-0.5">
                            {Math.floor(extraVideoRemainingSec / 60)}m {extraVideoRemainingSec % 60}s
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleOpenDirectInbox}
                          className="min-h-[38px] rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          <Video className="w-3.5 h-3.5 text-amber-300" />
                          <span>Video Call</span>
                        </button>
                        <button
                          type="button"
                          disabled={buyingVideoPack}
                          onClick={async () => {
                            setBuyingVideoPack(true);
                            await onBuyExtraVideoPack?.();
                            setBuyingVideoPack(false);
                          }}
                          className="min-h-[38px] rounded-xl golden-shine-btn text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-60"
                        >
                          <span>
                            {buyingVideoPack
                              ? 'Adding...'
                              : `+20 Mins · ₹${EXTRA_VIDEO_PACK_INR}`}
                          </span>
                        </button>
                      </div>
                      <p className="text-[10px] text-stone-400">
                        After daily 10 minutes finish, buy extra 20 minutes anytime for ₹100.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Paid Subscription Pricing Cards */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTier('monthly')}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selectedTier === 'monthly'
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-white/10 bg-stone-950'
                        }`}
                      >
                        <p className="text-[11px] font-semibold text-stone-300">
                          Monthly Pass
                        </p>
                        <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                          ${monthlyPrice.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400">Billed monthly</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTier('annual')}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selectedTier === 'annual'
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-white/10 bg-stone-950'
                        }`}
                      >
                        <p className="text-[11px] font-semibold text-amber-300">
                          Annual · Save 25%
                        </p>
                        <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                          ${annualPrice.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400">Billed yearly</p>
                      </button>
                    </div>

                    {/* 4 Core Paid Subscription Benefits */}
                    <div className="bg-stone-950 p-3 rounded-2xl border border-amber-400/25 space-y-2.5">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                        Included Golden VIP Benefits
                      </p>

                      <div className="space-y-2 text-xs text-stone-200">
                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Globe className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              1. VIP User ID Privilege (2 Times / Month)
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Change your User ID twice every month — switch between own country User IDs. Only
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Video className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              2. 10 Mins/Day Creator Video Call
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Video call subscribed creator 10 mins daily. After 10 mins finish, buy 20 extra mins for ₹100.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Crown className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              3. VIP Golden Shine Badge on Profile
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Glowing Golden Shine VIP badge displayed right on your profile &amp; chats.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <MessageCircle className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              4. Direct Inbox Message Access
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Send private direct inbox messages anytime with priority creator access.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubscribing}
                      onClick={() => {
                        const chosen =
                          selectedTier === 'monthly' ? monthlyPrice : annualPrice;
                        onSubscribeVip?.(selectedTier, chosen);
                      }}
                      className="w-full min-h-[46px] rounded-full golden-shine-btn font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Crown className="w-4 h-4" />
                      <span>
                        {isSubscribing
                          ? 'Activating Golden VIP...'
                          : `Activate VIP · $${(selectedTier === 'monthly'
                              ? monthlyPrice
                              : annualPrice
                            ).toFixed(2)}`}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}

            {sheet.type === 'legal' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-serif text-base font-bold">
                    {sheet.title}
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  {profile.name} Studio respects your privacy. All Reels, Long Videos, Posts, and Direct Messages stay protected under MEEi privacy controls.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const activeInnerContent = studioOverlay.open ? (
    <MeeiCreatorStudio
      user={user}
      profileName={profile.name}
      profileAvatar={profile.avatarUrl}
      initialScreen={studioOverlay.initialScreen}
      watchingRoom={studioOverlay.watchingRoom}
      sharedGifts={sharedGifts}
      saMarquee={saMarquee}
      saModerations={saModerations}
      onClose={() =>
        setStudioOverlay({
          open: false,
          initialScreen: 'live_setup',
          watchingRoom: null,
        })
      }
      onShowToast={onShowToast}
    />
  ) : showCreatorCenter ? (
    <CreatorCenterView
      state={state}
      user={user}
      isVipSubscribed={isSubscribed}
      onOpenVipUpgrade={() => {
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
        setSheet({ type: 'subscription' });
      }}
      onBackToProfile={() => {
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
      }}
      existingApplications={existingApplications}
      onSubmitPremiumApplication={
        onSubmitPremiumApplication || (async () => null)
      }
      onOpenCreatorStudio={() => openCreatorStudio('live_setup')}
      onShowToast={onShowToast}
      saWalletCredits={saWalletCredits}
      userModeration={
        saModerations.find(
          (m) =>
            m.targetId === displayedMeeiId ||
            (user?.uid && m.targetId === user.uid)
        ) || null
      }
      meeiPublicId={displayedMeeiId}
      isAdmin={isAdmin}
      onOpenAdminPanel={() => {
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
        onOpenAdminPanel?.('wallet_center');
      }}
      onOpenSvipPanel={onOpenSvipPanel}
    />
  ) : (
    innerContent
  );

  if (isStandaloneMobile) {
    return (
      <div className="w-full h-full flex flex-col">{activeInnerContent}</div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full">
      {/* iOS vs Android Device Segmented Switch */}
      <div className="mb-4 flex items-center gap-1 p-1 rounded-xl bg-stone-200/80 dark:bg-stone-800 border border-stone-300/60 dark:border-stone-700">
        <button
          type="button"
          onClick={() => onChangePlatform('ios')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
            platform === 'ios'
              ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>iOS · iPhone 16 Pro</span>
        </button>
        <button
          type="button"
          onClick={() => onChangePlatform('android')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
            platform === 'android'
              ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Android · Pixel 9 Pro</span>
        </button>
      </div>

      {/* Realistic iOS / Android Hardware Shell */}
      <div
        className={`relative w-full max-w-[396px] h-[740px] shadow-[0_24px_70px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col border-[9px] transition-all duration-200 ${
          platform === 'ios'
            ? 'rounded-[48px] border-stone-800 dark:border-stone-700'
            : 'rounded-[34px] border-neutral-800 dark:border-neutral-700'
        }`}
        style={{
          backgroundColor: studioOverlay.open
            ? '#090503'
            : showCreatorCenter
              ? '#171311'
              : theme.canvasBg,
        }}
      >
        {/* Top OS Hardware Status Bar */}
        <div className="flex items-center justify-between px-7 pt-3 pb-1 text-[11px] font-semibold text-white/95 absolute top-0 inset-x-0 z-30 pointer-events-none">
          <span>9:41</span>
          {platform === 'ios' ? (
            <div className="w-24 h-6 bg-black rounded-full border border-white/10" />
          ) : (
            <div className="w-4 h-4 bg-black rounded-full border border-white/15" />
          )}
          <div className="flex items-center gap-1.5">
            <span>{platform === 'android' ? '5G' : 'LTE'}</span>
            <div className="w-5 h-2.5 border border-white/80 rounded-[3px] p-[1px] flex items-center">
              <div className="w-full h-full bg-white rounded-[1px]" />
            </div>
          </div>
        </div>

        {/* Viewport Body */}
        <div className="flex-1 min-h-0 relative">{activeInnerContent}</div>

        {/* Bottom System Gesture Indicator */}
        <div
          className="h-5 flex items-center justify-center shrink-0 pointer-events-none"
          style={{
            backgroundColor: studioOverlay.open
              ? '#090503'
              : showCreatorCenter
                ? '#171311'
                : theme.canvasBg,
          }}
        >
          <div
            className={`rounded-full opacity-45 ${
              platform === 'ios' ? 'w-28 h-1 bg-white' : 'w-20 h-1 bg-white'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
