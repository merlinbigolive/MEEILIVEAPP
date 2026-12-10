import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Coins,
  Crown,
  EyeOff,
  Gift,
  Globe,
  Megaphone,
  Power,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  VolumeX,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  AdPromotionRecord,
  AdminBannerConfigRecord,
  applySaModerationByAdmin,
  assignSaRoleByAdmin,
  DEFAULT_ADMIN_BANNER,
  DEFAULT_PROFILE_PRIVILEGE_ID,
  deleteSharedGiftByAdmin,
  issueSaWalletCreditByAdmin,
  LiveRoomRecord,
  moderateLiveRoomByAdmin,
  OpeningAdRecord,
  PremiumApplicationRecord,
  reviewAdPromotionByAdmin,
  reviewOpeningAdByAdmin,
  reviewPremiumApplicationByAdmin,
  reviewSvipActionRequestByAdmin,
  SaMarqueeConfig,
  SaModerationRecord,
  SaRoleAssignmentRecord,
  SaWalletCreditRecord,
  saveAdminBannerByAdmin,
  saveProfilePrivilegesByAdmin,
  saveSaMarqueeByAdmin,
  saveSharedGiftByAdmin,
  SharedGiftRecord,
  SvipActionRequestRecord,
  toggleCountryPowerByAdmin,
} from '../firebase';
import { WORLD_COUNTRIES } from '../data/countries';
import { CreatorProfile } from '../types/creator';

export type AdminPanelTab =
  | 'sa_hub'
  | 'stealth_live'
  | 'gift_box'
  | 'ads_banners'
  | 'svip_queue'
  | 'wallet_center'
  | 'privileges'
  | 'ads'
  | 'banner';

type NormalizedAdminTab =
  | 'sa_hub'
  | 'stealth_live'
  | 'gift_box'
  | 'ads_banners'
  | 'svip_queue'
  | 'wallet_center';

function normalizeTab(tab: AdminPanelTab): NormalizedAdminTab {
  if (tab === 'privileges') return 'sa_hub';
  if (tab === 'ads' || tab === 'banner') return 'ads_banners';
  return tab;
}

interface AdminPanelModalProps {
  open: boolean;
  initialTab?: AdminPanelTab;
  authUser: User | null;
  profile: CreatorProfile;
  adminBanner: AdminBannerConfigRecord;
  allAdPromotions: AdPromotionRecord[];
  allOpeningAds?: OpeningAdRecord[];
  sharedGifts?: SharedGiftRecord[];
  allSvipRequests?: SvipActionRequestRecord[];
  saMarquee?: SaMarqueeConfig;
  disabledCountries?: string[];
  saRoles?: SaRoleAssignmentRecord[];
  saWalletCredits?: SaWalletCreditRecord[];
  saModerations?: SaModerationRecord[];
  allPremiumApplications?: PremiumApplicationRecord[];
  publicLiveRooms?: LiveRoomRecord[];
  onClose: () => void;
  onApplyPrivilegesLocally: (patch: {
    verified: boolean;
    goldenBadgeEnabled: boolean;
    subscriptionEnabled: boolean;
    subscriptionLabel: string;
    subscriptionMonthlyPrice: number;
  }) => void;
  onShowToast: (msg: string) => void;
}

const BANNER_ADMIN_PRESETS: Array<{
  key: string;
  label: string;
  tag: string;
  title: string;
  scheduleText: string;
  imageUrl: string;
}> = [
  {
    key: 'star_creator',
    label: 'Star Creator Gala',
    tag: 'GLOBAL GALA',
    title: 'Golden Star Creator Awards',
    scheduleText: 'TONIGHT · 20:00 UTC · 500K COINS',
    imageUrl: '/src/assets/images/creator_hero_banner_1796811089979.jpg',
  },
  {
    key: 'luxury_pk',
    label: 'Royal PK Showdown',
    tag: 'ROYAL PK',
    title: 'Royal PK Clash Championship',
    scheduleText: 'FRIDAY · 21:00 IST · 2X MULTIPLIER',
    imageUrl: '/src/assets/images/hub_travel_destinations_1796811091346.jpg',
  },
  {
    key: 'music_fest',
    label: 'Acoustic Music Fest',
    tag: 'LIVE MUSIC',
    title: 'Acoustic Gold Sessions',
    scheduleText: 'SAT · 19:30 IST · GLOBAL STAGE',
    imageUrl: '/src/assets/images/hub_outfits_lookbook_1796811091167.jpg',
  },
];

const QUICK_GIFT_EMOJIS = ['👑', '💎', '🦁', '🏎️', '🌹', '🚀', '🏆', '🎁', '🐉', '🦚', '✨', '💰'];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  open,
  initialTab = 'sa_hub',
  authUser,
  profile,
  adminBanner,
  allAdPromotions,
  allOpeningAds = [],
  sharedGifts = [],
  allSvipRequests = [],
  saMarquee,
  disabledCountries = [],
  saRoles = [],
  saWalletCredits = [],
  saModerations = [],
  allPremiumApplications = [],
  publicLiveRooms = [],
  onClose,
  onApplyPrivilegesLocally,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<NormalizedAdminTab>(normalizeTab(initialTab));
  const [isIndiaSaMaster, setIsIndiaSaMaster] = useState(true);
  const [selectedCountryCode, setSelectedCountryCode] = useState('IN');
  const [countrySearch, setCountrySearch] = useState('');

  // SA Hub: Country Power & Role Assignment & Marquee
  const [powerTargetCode, setPowerTargetCode] = useState('AE');
  const [roleUserIdInput, setRoleUserIdInput] = useState('');
  const [roleTypeInput, setRoleTypeInput] = useState<SaRoleAssignmentRecord['role']>('COUNTRY_ADMIN');
  const [roleCountryCode, setRoleCountryCode] = useState('AE');
  const [marqueeText, setMarqueeText] = useState(
    saMarquee?.text || 'MEEi Official · SVIP Gala & Country Spotlight Live Now!'
  );
  const [marqueeScope, setMarqueeScope] = useState(saMarquee?.scopeCountry || 'GLOBAL');
  const [marqueeActive, setMarqueeActive] = useState(saMarquee?.active !== false);

  // Profile Privileges state
  const [verified, setVerified] = useState<boolean>(profile.verified);
  const [goldenBadgeEnabled, setGoldenBadgeEnabled] = useState<boolean>(
    profile.goldenBadgeEnabled !== false
  );
  const [subscriptionEnabled, setSubscriptionEnabled] = useState<boolean>(
    profile.subscriptionEnabled
  );
  const [subscriptionLabel, setSubscriptionLabel] = useState<string>(
    profile.subscriptionLabel || 'Golden VIP'
  );
  const [subscriptionMonthlyPrice, setSubscriptionMonthlyPrice] = useState<number>(
    profile.subscriptionMonthlyPrice || 9.99
  );
  const [savingPrivileges, setSavingPrivileges] = useState(false);

  // Stealth Live state
  const [stealthCountryCode, setStealthCountryCode] = useState('IN');
  const [stealthHostId, setStealthHostId] = useState('IN-MEEI01');
  const [stealthRoomId, setStealthRoomId] = useState('');
  const [stealthReason, setStealthReason] = useState('Silent live room policy compliance watch');
  const [stealthWarningText, setStealthWarningText] = useState(
    'SA Admin Warning: Please keep your live broadcast compliant with MEEi community guidelines.'
  );
  const [stealthWatchOpen, setStealthWatchOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; actor: string; scope: string; event: string; time: string }>
  >([
    {
      id: 'AUD-1',
      actor: 'SA_INDIA',
      scope: 'GLOBAL',
      event: 'MASTER_CONSOLE_READY',
      time: 'Now',
    },
  ]);

  // Shared Gift Box state
  const [giftName, setGiftName] = useState('');
  const [giftEmoji, setGiftEmoji] = useState('👑');
  const [giftCategory, setGiftCategory] = useState<SharedGiftRecord['category']>('Event');
  const [giftPrice, setGiftPrice] = useState<number>(100);
  const [giftXp, setGiftXp] = useState<string>('1000XP');
  const [savingGift, setSavingGift] = useState(false);

  // Banner & Ads state
  const [bannerPresetKey, setBannerPresetKey] = useState<string>(
    adminBanner.presetKey || 'star_creator'
  );
  const [bannerTag, setBannerTag] = useState<string>(adminBanner.tag);
  const [bannerTitle, setBannerTitle] = useState<string>(adminBanner.title);
  const [bannerSchedule, setBannerSchedule] = useState<string>(adminBanner.scheduleText);
  const [bannerImageUrl, setBannerImageUrl] = useState<string>(
    adminBanner.imageUrl || DEFAULT_ADMIN_BANNER.imageUrl || ''
  );
  const [bannerActive, setBannerActive] = useState<boolean>(adminBanner.active);
  const [savingBanner, setSavingBanner] = useState(false);

  const [adminNotesById, setAdminNotesById] = useState<Record<string, string>>({});
  const [reviewingPromoId, setReviewingPromoId] = useState<string | null>(null);
  const [adFilter, setAdFilter] = useState<'ALL' | 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED'>(
    'PENDING_ADMIN_APPROVAL'
  );
  const [openingAdFilter, setOpeningAdFilter] = useState<'ALL' | 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED'>(
    'PENDING_ADMIN_APPROVAL'
  );
  const [reviewingOpeningId, setReviewingOpeningId] = useState<string | null>(null);

  // SVIP queue review
  const [reviewingSvipId, setReviewingSvipId] = useState<string | null>(null);

  // Wallet & Ban & Creator Center state
  const [walletCountryCode, setWalletCountryCode] = useState('IN');
  const [walletTargetId, setWalletTargetId] = useState('IN-MEEI01');
  const [walletAmount, setWalletAmount] = useState<number>(5000);
  const [walletNote, setWalletNote] = useState('SA Master monthly credit');
  const [banCountryCode, setBanCountryCode] = useState('IN');
  const [banTargetId, setBanTargetId] = useState('');
  const [banReason, setBanReason] = useState('Community policy enforcement');
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveTab(normalizeTab(initialTab));
  }, [open, initialTab]);

  useEffect(() => {
    setVerified(profile.verified);
    setGoldenBadgeEnabled(profile.goldenBadgeEnabled !== false);
    setSubscriptionEnabled(profile.subscriptionEnabled);
    setSubscriptionLabel(profile.subscriptionLabel || 'Golden VIP');
    setSubscriptionMonthlyPrice(profile.subscriptionMonthlyPrice || 9.99);
  }, [profile]);

  useEffect(() => {
    setBannerPresetKey(adminBanner.presetKey || 'star_creator');
    setBannerTag(adminBanner.tag);
    setBannerTitle(adminBanner.title);
    setBannerSchedule(adminBanner.scheduleText);
    setBannerImageUrl(adminBanner.imageUrl || DEFAULT_ADMIN_BANNER.imageUrl || '');
    setBannerActive(adminBanner.active);
  }, [adminBanner]);

  useEffect(() => {
    if (saMarquee) {
      setMarqueeText(saMarquee.text);
      setMarqueeScope(saMarquee.scopeCountry);
      setMarqueeActive(saMarquee.active);
    }
  }, [saMarquee]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return WORLD_COUNTRIES.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    ).slice(0, 60);
  }, [countrySearch]);

  if (!open) return null;

  const isCountryPowerOn = (code: string) =>
    code === 'GLOBAL' || code === 'IN' || !disabledCountries.includes(code);

  const canActInScope = (scopeCode: string) => {
    if (isIndiaSaMaster) return true;
    return isCountryPowerOn(scopeCode);
  };

  const pushAudit = (event: string, scope = selectedCountryCode) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Math.floor(100 + Math.random() * 899)}`,
        actor: isIndiaSaMaster ? 'SA_INDIA' : `ADMIN_${selectedCountryCode}`,
        scope,
        event,
        time: 'Just now',
      },
      ...prev.slice(0, 29),
    ]);
  };

  const handleSelectCountry = (code: string) => {
    setSelectedCountryCode(code);
    if (code !== 'IN' && code !== 'GLOBAL') setPowerTargetCode(code);
    setRoleCountryCode(code);
    setStealthCountryCode(code);
    setWalletCountryCode(code);
    setBanCountryCode(code);
  };

  const requireAdminUser = (): User | null => {
    if (!authUser) {
      onShowToast(`Sign in with verified SA Gmail (${ADMIN_EMAIL}) first`);
      return null;
    }
    return authUser;
  };

  const pendingBoostCount = allAdPromotions.filter(
    (ad) => ad.status === 'PENDING_ADMIN_APPROVAL'
  ).length;
  const pendingOpeningCount = allOpeningAds.filter(
    (ad) => ad.status === 'PENDING_ADMIN_APPROVAL'
  ).length;
  const pendingSvipCount = allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length;
  const pendingPremiumCount = allPremiumApplications.filter(
    (p) => p.status === 'PENDING_ADMIN_APPROVAL'
  ).length;

  const filteredBoostAds =
    adFilter === 'ALL' ? allAdPromotions : allAdPromotions.filter((a) => a.status === adFilter);
  const filteredOpeningAds =
    openingAdFilter === 'ALL'
      ? allOpeningAds
      : allOpeningAds.filter((a) => a.status === openingAdFilter);

  const handleToggleCountryPower = async () => {
    if (!isIndiaSaMaster) {
      onShowToast('Only SA (India Master) can toggle Country Admin power');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const nextEnabled = !isCountryPowerOn(powerTargetCode);
    setBusyAction(true);
    try {
      await toggleCountryPowerByAdmin(admin, powerTargetCode, nextEnabled);
      pushAudit(`COUNTRY_POWER_${nextEnabled ? 'ON' : 'OFF'}_${powerTargetCode}`, powerTargetCode);
      onShowToast(`${powerTargetCode} Admin power turned ${nextEnabled ? 'ON' : 'OFF'}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to toggle country power');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignRole = async () => {
    if (!isIndiaSaMaster) {
      onShowToast('Only SA (India Master) can assign roles');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanUid = roleUserIdInput.trim();
    if (!cleanUid) {
      onShowToast('Enter target User ID first');
      return;
    }
    setBusyAction(true);
    try {
      await assignSaRoleByAdmin(admin, {
        userId: cleanUid,
        role: roleTypeInput,
        country: roleCountryCode,
      });
      pushAudit(`ASSIGNED_${roleTypeInput}_${cleanUid}`, roleCountryCode);
      setRoleUserIdInput('');
      onShowToast(`Assigned ${roleTypeInput} (${roleCountryCode}) to ${cleanUid}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Role assignment failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePublishMarquee = async () => {
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await saveSaMarqueeByAdmin(admin, {
        text: marqueeText.trim() || 'MEEi Official Live Broadcast',
        scopeCountry: marqueeScope,
        active: marqueeActive,
      });
      pushAudit(`MARQUEE_${marqueeActive ? 'LIVE' : 'PAUSED'}`, marqueeScope);
      onShowToast(`Medium-speed pop-up marquee updated (${marqueeScope})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update marquee');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSavePrivileges = async () => {
    const admin = requireAdminUser();
    if (!admin) return;
    setSavingPrivileges(true);
    try {
      const next = {
        verified,
        goldenBadgeEnabled,
        subscriptionEnabled,
        subscriptionLabel: subscriptionLabel.trim() || 'Golden VIP',
        subscriptionMonthlyPrice: Math.max(1, Math.min(999, Number(subscriptionMonthlyPrice) || 9.99)),
      };
      await saveProfilePrivilegesByAdmin(admin, DEFAULT_PROFILE_PRIVILEGE_ID, next);
      onApplyPrivilegesLocally(next);
      pushAudit('UPDATED_PROFILE_PRIVILEGES', selectedCountryCode);
      onShowToast('Verify tick, Golden Shine badge & VIP pricing synced across MEEi');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save privileges');
    } finally {
      setSavingPrivileges(false);
    }
  };

  const handleSendStealthWarning = async () => {
    if (!canActInScope(stealthCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${stealthCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanHost = stealthHostId.trim();
    const cleanWarning = stealthWarningText.trim();
    if (!cleanHost || !cleanWarning) {
      onShowToast('Enter Host ID and Warning message');
      return;
    }
    setBusyAction(true);
    try {
      await applySaModerationByAdmin(admin, {
        targetId: cleanHost,
        countryCode: stealthCountryCode,
        banStatus: 'ACTIVE',
        warningText: cleanWarning,
      });
      pushAudit(`HOST_WARNING_POPUP_${cleanHost}`, stealthCountryCode);
      onShowToast(`Host-only Warning Pop-Up sent to ${cleanHost}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to dispatch warning');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRoomPunishment = async (action: 'mute' | 'cut_live' | 'b_class_ban') => {
    if (!canActInScope(stealthCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${stealthCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      if (action === 'b_class_ban') {
        await applySaModerationByAdmin(admin, {
          targetId: stealthHostId.trim() || 'IN-MEEI01',
          countryCode: stealthCountryCode,
          banStatus: 'B_CLASS_BAN',
          warningText: stealthReason || 'Live compliance violation',
        });
        pushAudit(`B_CLASS_BAN_${stealthHostId}`, stealthCountryCode);
        onShowToast(`B-Class ID Ban issued to ${stealthHostId}`);
      } else {
        const matchedRoom =
          publicLiveRooms.find((r) => r.roomId === stealthRoomId) ||
          publicLiveRooms.find((r) => r.status === 'live');
        if (matchedRoom) {
          await moderateLiveRoomByAdmin({
            adminUser: admin,
            roomId: matchedRoom.roomId,
            action,
          });
        }
        pushAudit(
          action === 'mute' ? `ROOM_MUTED_${stealthHostId}` : `LIVE_CUT_${stealthHostId}`,
          stealthCountryCode
        );
        onShowToast(
          action === 'mute'
            ? `Room muted silently for ${stealthHostId}`
            : `Live stream cut immediately for ${stealthHostId}`
        );
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Live moderation failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddSharedGift = async (e: React.FormEvent) => {
    e.preventDefault();
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanName = giftName.trim();
    if (!cleanName) {
      onShowToast('Enter a gift name');
      return;
    }
    setSavingGift(true);
    try {
      await saveSharedGiftByAdmin(admin, {
        name: cleanName,
        emoji: giftEmoji.trim() || '🎁',
        artType: 'crown',
        category: giftCategory,
        price: giftCategory === 'Free' ? 0 : Math.max(0, Number(giftPrice) || 0),
        xp: giftXp.trim() || `${Math.max(50, (Number(giftPrice) || 10) * 10)}XP`,
        enabled: true,
      });
      pushAudit(`GIFT_ADDED_${cleanName}`, 'GLOBAL');
      setGiftName('');
      onShowToast(`"${cleanName}" added to Live House & Creator Studio Gift Box!`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save gift');
    } finally {
      setSavingGift(false);
    }
  };

  const handleToggleGiftEnabled = async (gift: SharedGiftRecord) => {
    const admin = requireAdminUser();
    if (!admin) return;
    try {
      await saveSharedGiftByAdmin(admin, {
        giftId: gift.giftId,
        name: gift.name,
        emoji: gift.emoji,
        artType: gift.artType || 'crown',
        category: gift.category,
        price: gift.price,
        xp: gift.xp,
        enabled: !gift.enabled,
      });
      onShowToast(`${gift.name} ${gift.enabled ? 'hidden' : 'enabled'} in both gift boxes`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeleteGift = async (gift: SharedGiftRecord) => {
    const admin = requireAdminUser();
    if (!admin) return;
    try {
      await deleteSharedGiftByAdmin(admin, gift.giftId);
      onShowToast(`Removed ${gift.name} from shared gift catalog`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleReviewOpeningAd = async (
    ad: OpeningAdRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingOpeningId(ad.adId);
    try {
      await reviewOpeningAdByAdmin({
        adminUser: admin,
        ad,
        decision,
        adminNote: adminNotesById[ad.adId] || '',
      });
      pushAudit(`OPENING_AD_${decision}_${ad.adId}`, ad.scopeType === 'global' ? 'GLOBAL' : 'IN');
      onShowToast(
        decision === 'APPROVED'
          ? `Approved App Opening Ad "${ad.title}"`
          : `Rejected App Opening Ad "${ad.title}"`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Opening ad review failed');
    } finally {
      setReviewingOpeningId(null);
    }
  };

  const handleReviewAd = async (
    promo: AdPromotionRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingPromoId(promo.promoId);
    try {
      await reviewAdPromotionByAdmin({
        adminUser: admin,
        promo,
        decision,
        adminNote: adminNotesById[promo.promoId] || '',
      });
      onShowToast(
        decision === 'APPROVED'
          ? `Approved ad "${promo.postTitle}"`
          : `Rejected ad "${promo.postTitle}"`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Review update failed');
    } finally {
      setReviewingPromoId(null);
    }
  };

  const handleSaveBanner = async () => {
    const admin = requireAdminUser();
    if (!admin) return;
    setSavingBanner(true);
    try {
      await saveAdminBannerByAdmin(admin, {
        presetKey: bannerPresetKey,
        tag: bannerTag,
        title: bannerTitle,
        scheduleText: bannerSchedule,
        imageUrl: bannerImageUrl,
        active: bannerActive,
      });
      onShowToast('MEEi Live Golden Event Banner updated');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update banner');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleReviewSvip = async (
    req: SvipActionRequestRecord,
    decision: 'APPROVED' | 'REJECTED_REFUNDED'
  ) => {
    if (!canActInScope(req.countryCode)) {
      onShowToast(`Country Admin power is OFF for ${req.countryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingSvipId(req.reqId);
    try {
      await reviewSvipActionRequestByAdmin({
        adminUser: admin,
        req,
        decision,
        adminNote: adminNotesById[req.reqId] || '',
      });
      pushAudit(`SVIP_${decision}_${req.reqId}`, req.countryCode);
      onShowToast(
        decision === 'APPROVED'
          ? `Approved SVIP request (${req.actionTitle})`
          : `Rejected & refunded +${req.pointsSpent.toLocaleString()} PTS`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'SVIP review failed');
    } finally {
      setReviewingSvipId(null);
    }
  };

  const handleIssueCredit = async (kind: SaWalletCreditRecord['creditKind']) => {
    if (!canActInScope(walletCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${walletCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanTarget = walletTargetId.trim();
    if (!cleanTarget || walletAmount <= 0) {
      onShowToast('Enter valid User ID and positive credit amount');
      return;
    }
    setBusyAction(true);
    try {
      await issueSaWalletCreditByAdmin(admin, {
        targetUserId: cleanTarget,
        countryCode: walletCountryCode,
        creditKind: kind,
        amount: walletAmount,
        note: walletNote,
      });
      pushAudit(`CREDIT_${kind}_${walletAmount}_${cleanTarget}`, walletCountryCode);
      onShowToast(`Credited ${walletAmount.toLocaleString()} ${kind} → ${cleanTarget}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Credit failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplyBan = async (
    banStatus: 'ACTIVE' | 'A_CLASS_BAN' | 'B_CLASS_BAN' | 'GLOBAL_BAN',
    label: string
  ) => {
    if (!canActInScope(banCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${banCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanId = banTargetId.trim();
    if (!cleanId) {
      onShowToast('Enter Target User ID first');
      return;
    }
    setBusyAction(true);
    try {
      await applySaModerationByAdmin(admin, {
        targetId: cleanId,
        countryCode: banCountryCode,
        banStatus,
        warningText: banReason,
      });
      pushAudit(`${label}_${cleanId}`, banCountryCode);
      onShowToast(`${label} applied to ${cleanId} (${banCountryCode})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Moderation failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReviewPremiumApp = async (
    app: PremiumApplicationRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await reviewPremiumApplicationByAdmin({
        adminUser: admin,
        appId: app.id,
        status: decision,
      });
      pushAudit(`PREMIUM_APP_${decision}_${app.applicantUid}`, 'IN');
      onShowToast(`Premium Creator application ${decision.toLowerCase()} for ${app.creatorName}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Application review failed');
    } finally {
      setBusyAction(false);
    }
  };

  const totalPendingAds = pendingBoostCount + pendingOpeningCount;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-amber-400/40 bg-[#120d0a] text-[#fff6eb] shadow-2xl overflow-hidden">
        {/* Master SA Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-amber-400/20 bg-gradient-to-r from-[#26180d] via-[#170f0a] to-[#120d0a] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-stone-950 flex items-center justify-center shadow-lg shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                    {isIndiaSaMaster
                      ? 'MEEi SA Control · India Master'
                      : `Country Admin · ${selectedCountryCode}`}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full golden-shine-btn text-[9.5px] font-extrabold whitespace-nowrap">
                    {isIndiaSaMaster ? 'INDIA SA (MASTER)' : `COUNTRY (${selectedCountryCode})`}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/65 truncate">
                  {authUser?.email || ADMIN_EMAIL} · Profile, Live House, Creator Center &amp; 196 Countries
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsIndiaSaMaster((v) => {
                    const next = !v;
                    if (!next && selectedCountryCode === 'IN') {
                      handleSelectCountry('AE');
                    }
                    return next;
                  });
                }}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-400/35 text-[10.5px] font-bold text-amber-200 hover:bg-black/70 cursor-pointer"
              >
                <Globe className="w-3 h-3" />
                <span>{isIndiaSaMaster ? 'Preview Country Mode' : 'Switch to SA Master'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Admin Panel"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Searchable 196 Countries + GLOBAL Strip */}
          <div className="space-y-1.5">
            <input
              type="text"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder="Search all 196 countries or GLOBAL..."
              className="w-full rounded-xl bg-black/45 border border-white/15 px-3 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
            />
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filteredCountries.map((c) => {
                const active = c.code === selectedCountryCode;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleSelectCountry(c.code)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 cursor-pointer transition ${
                      active
                        ? 'golden-shine-btn'
                        : 'bg-black/45 border border-white/10 text-amber-100/80 hover:border-amber-400/40'
                    }`}
                  >
                    {c.code} · {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 py-2 border-b border-white/10 bg-black/35 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'sa_hub', label: 'SA Hub & Profile', icon: ShieldCheck, badge: 0 },
              { id: 'stealth_live', label: 'Stealth Live', icon: EyeOff, badge: publicLiveRooms.filter((r) => r.status === 'live').length },
              { id: 'gift_box', label: 'Gift Box Sync', icon: Gift, badge: sharedGifts.length },
              { id: 'ads_banners', label: 'Ads & Banner', icon: Megaphone, badge: totalPendingAds },
              { id: 'svip_queue', label: 'SVIP Queue', icon: Crown, badge: pendingSvipCount },
              { id: 'wallet_center', label: 'Wallet, Ban & Center', icon: Wallet, badge: pendingPremiumCount },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors min-h-[36px] cursor-pointer ${
                  active
                    ? 'golden-shine-btn shadow'
                    : 'bg-white/5 text-amber-100/80 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold tabular-nums ${
                      active ? 'bg-stone-950 text-amber-200' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'sa_hub' && (
            <div className="space-y-4">
              {/* Country Power ON/OFF + Role Assignment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                      Country Admin Power ON / OFF
                    </h3>
                    <Power className="w-4 h-4 text-amber-300" />
                  </div>
                  <p className="text-[11px] text-white/60">
                    SA (India Master) can enable or disable regional admin authority for any of the 196 countries.
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={powerTargetCode}
                      onChange={(e) => setPowerTargetCode(e.target.value)}
                      className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      {WORLD_COUNTRIES.filter((c) => c.code !== 'IN' && c.code !== 'GLOBAL').map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} · {c.name} ({isCountryPowerOn(c.code) ? 'ON' : 'OFF'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleToggleCountryPower}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                        isCountryPowerOn(powerTargetCode)
                          ? 'golden-shine-btn'
                          : 'bg-rose-950/70 border border-rose-400/50 text-rose-200'
                      }`}
                    >
                      {isCountryPowerOn(powerTargetCode) ? 'Turn OFF' : 'Turn ON'}
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                      Assign Admin / Operator Role by User ID
                    </h3>
                    <UserPlus className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={roleUserIdInput}
                      onChange={(e) => setRoleUserIdInput(e.target.value)}
                      placeholder="User ID (e.g. IN-901122)"
                      className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                    />
                    <select
                      value={roleTypeInput}
                      onChange={(e) =>
                        setRoleTypeInput(e.target.value as SaRoleAssignmentRecord['role'])
                      }
                      className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="COUNTRY_ADMIN">Country Admin</option>
                      <option value="SALARY_ADMIN">Salary Approver</option>
                      <option value="BAN_MODERATOR">ID Ban Moderator</option>
                      <option value="BANNER_REVIEWER">Banner Reviewer</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={roleCountryCode}
                      onChange={(e) => setRoleCountryCode(e.target.value)}
                      className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                    >
                      {WORLD_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleAssignRole}
                      className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                    >
                      Assign
                    </button>
                  </div>
                  {saRoles.length > 0 && (
                    <div className="space-y-1 max-h-24 overflow-y-auto no-scrollbar">
                      {saRoles.slice(0, 5).map((r) => (
                        <div
                          key={r.roleId}
                          className="flex items-center justify-between text-[10.5px] bg-black/40 px-2.5 py-1 rounded-lg border border-white/10"
                        >
                          <span className="font-bold truncate">
                            {r.userId} · {r.role}
                          </span>
                          <span className="text-amber-300 font-extrabold shrink-0">
                            {r.country}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Live Room Medium-Speed Pop-Up Marquee */}
              <div className="p-4 rounded-2xl border border-amber-400/30 bg-[#1b130d] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                      <Radio className="w-4 h-4 text-amber-300" />
                      <span>Live House &amp; Stream Pop-Up Marquee (Medium Speed)</span>
                    </h3>
                    <p className="text-[11px] text-white/60 mt-0.5">
                      Broadcasts scrolling across MEEi Live House and active Creator Live Streams.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marqueeActive}
                      onChange={(e) => setMarqueeActive(e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <div className="rounded-xl bg-black/60 border border-amber-400/35 px-3 py-2 overflow-hidden whitespace-nowrap">
                  <span className="meei-marquee-medium text-xs font-extrabold text-amber-200">
                    📣 {marqueeText || 'MEEi Official Announcement'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={marqueeText}
                    onChange={(e) => setMarqueeText(e.target.value)}
                    placeholder="Marquee announcement..."
                    className="sm:col-span-2 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <select
                    value={marqueeScope}
                    onChange={(e) => setMarqueeScope(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handlePublishMarquee}
                    className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                  >
                    Display Pop-Up Marquee Live
                  </button>
                </div>
              </div>

              {/* Profile Privileges (Verify Tick, Golden Shine Badge, Paid VIP Price) */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-amber-200">
                    User Profile Verify Tick, Golden Badge &amp; VIP Pricing (SA Exclusive)
                  </h3>
                  <p className="text-xs text-white/60 mt-0.5">
                    Connected directly to User Profile &amp; Subscription Paywall.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-black/35 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0" />
                      <div>
                        <span className="text-xs font-bold block">Verified Blue Tick</span>
                        <span className="text-[11px] text-white/55">
                          Official creator check on profile &amp; chats
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                      className="w-4 h-4 accent-sky-500"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-amber-400/30 bg-amber-950/20 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                      <div>
                        <span className="text-xs font-bold block text-amber-100">
                          VIP Golden Shine Badge
                        </span>
                        <span className="text-[11px] text-amber-200/65">
                          Glowing Golden badge displayed on profile
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={goldenBadgeEnabled}
                      onChange={(e) => setGoldenBadgeEnabled(e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                  </label>
                </div>

                <div className="p-3.5 rounded-xl border border-white/10 bg-black/35 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold text-amber-200">
                      Enable Paid VIP Subscription Tier on Profile
                    </span>
                    <input
                      type="checkbox"
                      checked={subscriptionEnabled}
                      onChange={(e) => setSubscriptionEnabled(e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-white/70 mb-1">
                        Subscription Label
                      </label>
                      <input
                        type="text"
                        value={subscriptionLabel}
                        onChange={(e) => setSubscriptionLabel(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-white/70 mb-1">
                        Monthly Price (USD)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={1}
                        max={999}
                        value={subscriptionMonthlyPrice}
                        onChange={(e) =>
                          setSubscriptionMonthlyPrice(parseFloat(e.target.value) || 9.99)
                        }
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white tabular-nums outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingPrivileges}
                    onClick={handleSavePrivileges}
                    className="px-5 py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold shadow-lg disabled:opacity-60 cursor-pointer"
                  >
                    {savingPrivileges ? 'Syncing...' : 'Save Profile Privileges'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'stealth_live' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <EyeOff className="w-4 h-4 text-amber-300" />
                      <span>Stealth Full-Screen Live Watch (Hidden From Host &amp; Viewers)</span>
                    </h3>
                    <p className="text-[11px] text-white/60">
                      Zero viewer ping. Send Host-Only Warning Pop-Up or Mute/Cut Live remotely.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-black/50 border border-amber-400/40 text-[10px] font-extrabold text-amber-200">
                    STEALTH ON
                  </span>
                </div>

                {/* Live Rooms Quick Picker */}
                {publicLiveRooms.filter((r) => r.status === 'live').length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {publicLiveRooms
                      .filter((r) => r.status === 'live')
                      .map((room) => (
                        <button
                          key={room.roomId}
                          type="button"
                          onClick={() => {
                            setStealthRoomId(room.roomId);
                            setStealthHostId(room.hostUid);
                            setStealthCountryCode(room.countryCode || 'IN');
                            setStealthWatchOpen(true);
                          }}
                          className="shrink-0 px-3 py-2 rounded-xl bg-black/50 border border-amber-400/35 text-left hover:border-amber-300 cursor-pointer"
                        >
                          <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                            <span>{room.hostName}</span>
                          </div>
                          <div className="text-[9.5px] text-amber-200/75 font-mono">
                            {room.countryCode || 'IN'} · {room.title}
                          </div>
                        </button>
                      ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={stealthCountryCode}
                    onChange={(e) => setStealthCountryCode(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={stealthHostId}
                    onChange={(e) => setStealthHostId(e.target.value)}
                    placeholder="Live Host UID / MEEi ID"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={stealthReason}
                    onChange={(e) => setStealthReason(e.target.value)}
                    placeholder="Monitoring reason"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStealthWatchOpen(true);
                    pushAudit(`STEALTH_OPEN_${stealthHostId}`, stealthCountryCode);
                    onShowToast(
                      `Watching Host ${stealthHostId} (${stealthCountryCode}) silently — 0 viewer ping`
                    );
                  }}
                  className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                >
                  Open Stealth Full-Screen Monitor ({stealthHostId} · {stealthCountryCode})
                </button>

                {stealthWatchOpen && (
                  <div className="p-3.5 rounded-2xl bg-black/65 border border-amber-400/40 space-y-2.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-extrabold text-amber-200">
                        STEALTH FEED · {stealthHostId} ({stealthCountryCode})
                      </span>
                      <span className="text-emerald-300 font-bold">0 Viewer Ping · Hidden</span>
                    </div>
                    <div className="h-28 rounded-xl bg-[#160e0a] border border-white/10 flex flex-col items-center justify-center text-center p-3">
                      <EyeOff className="w-6 h-6 text-amber-300 mb-1" />
                      <div className="text-xs font-extrabold text-white">
                        Silent Stream Monitor Active
                      </div>
                      <div className="text-[10.5px] text-white/60">{stealthReason}</div>
                    </div>
                  </div>
                )}

                {/* Send Host Screen Warning Pop-Up */}
                <div className="p-3.5 rounded-2xl bg-black/45 border border-amber-400/25 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-amber-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                      <span>SEND WARNING POP-UP TO HOST SCREEN (Host Only)</span>
                    </span>
                  </div>
                  <input
                    type="text"
                    value={stealthWarningText}
                    onChange={(e) => setStealthWarningText(e.target.value)}
                    placeholder="Warning message displayed on host live screen..."
                    className="w-full rounded-xl bg-black/55 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setStealthWarningText(
                          'Audio/Video Guideline Warning: Fix stream audio or framing within 60 seconds.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[10.5px] font-bold cursor-pointer"
                    >
                      Preset: Guideline
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStealthWarningText(
                          'Final Warning from MEEi SA: Next violation will cut your live room immediately.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[10.5px] font-bold cursor-pointer"
                    >
                      Preset: Final Warning
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleSendStealthWarning}
                      className="ml-auto px-4 py-1.5 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer"
                    >
                      Send Warning Pop-Up
                    </button>
                  </div>
                </div>

                {/* Live Room Enforcement Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('mute')}
                    className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                    <span>Mute Room</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('cut_live')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Cut Live</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('b_class_ban')}
                    className="py-2 rounded-xl golden-shine-btn text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>B-Class Ban</span>
                  </button>
                </div>
              </div>

              {/* Stealth & Security Audit Trail */}
              <div className="p-3.5 rounded-2xl border border-white/10 bg-black/35 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-amber-200">STEALTH &amp; SECURITY AUDIT LOG</span>
                  <span className="text-white/55">{auditLogs.length} events</span>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto no-scrollbar">
                  {auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between text-[10.5px] bg-black/45 px-2.5 py-1.5 rounded-lg border border-white/10"
                    >
                      <span className="truncate font-semibold">
                        {a.actor} · {a.event}
                      </span>
                      <span className="text-amber-300 font-bold shrink-0">{a.scope}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'gift_box' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddSharedGift}
                className="p-4 rounded-2xl border border-amber-400/30 bg-[#1b130d] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-amber-300" />
                      <span>Unified Shared Gift Box (Live House + Creator Studio)</span>
                    </h3>
                    <p className="text-xs text-white/65 mt-0.5">
                      Add one gift here and it appears automatically in BOTH MEEi Live House &amp; Creator Live Gift Drawers.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {QUICK_GIFT_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setGiftEmoji(em)}
                      className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center shrink-0 cursor-pointer ${
                        giftEmoji === em
                          ? 'border-amber-400 bg-amber-500/25'
                          : 'border-white/10 bg-black/40'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={giftName}
                    onChange={(e) => setGiftName(e.target.value)}
                    placeholder="Gift Name (e.g. Royal Peacock)"
                    className="sm:col-span-2 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={giftEmoji}
                    onChange={(e) => setGiftEmoji(e.target.value)}
                    placeholder="Emoji"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white text-center outline-none"
                  />
                  <select
                    value={giftCategory}
                    onChange={(e) =>
                      setGiftCategory(e.target.value as SharedGiftRecord['category'])
                    }
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    <option value="Event">Event</option>
                    <option value="Hot">Hot</option>
                    <option value="Lucky">Lucky</option>
                    <option value="SVIP">SVIP</option>
                    <option value="Customized">Customized</option>
                    <option value="Free">Free (0 Coins)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] text-white/65 mb-1">
                      Coin Price (0 = Free Gift)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={giftCategory === 'Free' ? 0 : giftPrice}
                      disabled={giftCategory === 'Free'}
                      onChange={(e) => setGiftPrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-white/65 mb-1">XP Reward Label</label>
                    <input
                      type="text"
                      value={giftXp}
                      onChange={(e) => setGiftXp(e.target.value)}
                      placeholder="1000XP"
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={savingGift}
                      className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {savingGift ? 'Publishing Gift...' : '+ Add to Both Gift Boxes'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-200">
                  <span>Live Synced Admin Gift Catalog ({sharedGifts.length})</span>
                  <span className="text-[10.5px] text-white/55">
                    Baseline built-in gifts remain active automatically
                  </span>
                </div>
                {sharedGifts.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-white/10 bg-black/35 text-center text-xs text-white/60">
                    No custom SA Admin gifts added yet. Use the form above to add a gift — it syncs live into both Live House and Creator Studio!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sharedGifts.map((g) => (
                      <div
                        key={g.giftId}
                        className="p-3 rounded-2xl border border-amber-400/20 bg-[#1b130d] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-10 h-10 rounded-xl bg-black/50 border border-amber-400/30 flex items-center justify-center text-xl shrink-0">
                            {g.emoji}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{g.name}</p>
                            <p className="text-[10.5px] text-amber-200/80">
                              {g.category} · {g.price === 0 ? 'FREE' : `${g.price} Coins`} · {g.xp}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleGiftEnabled(g)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                              g.enabled
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-white/10 text-white/60'
                            }`}
                          >
                            {g.enabled ? 'Active' : 'Hidden'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGift(g)}
                            aria-label={`Delete ${g.name}`}
                            className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'ads_banners' && (
            <div className="space-y-5">
              {/* 1. App Opening Ads Review Queue */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200">
                      App Opening Ads Approval Queue (≤5 MB · ≤10s Video / Full Banner)
                    </h3>
                    <p className="text-xs text-white/60">
                      Approved Opening Ads play on app launch with a 3-second Skip button.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {(
                      [
                        ['PENDING_ADMIN_APPROVAL', 'Pending'],
                        ['APPROVED', 'Approved'],
                        ['REJECTED', 'Rejected'],
                        ['ALL', 'All'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setOpeningAdFilter(key)}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          openingAdFilter === key ? 'bg-amber-400 text-stone-950' : 'text-white/70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredOpeningAds.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                    No App Opening Ads in this filter right now.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredOpeningAds.map((ad) => (
                      <div
                        key={ad.adId}
                        className="p-3.5 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2.5"
                      >
                        <div className="flex items-start gap-3">
                          {ad.previewDataUrl ? (
                            <img
                              src={ad.previewDataUrl}
                              alt={ad.title}
                              className="w-16 h-20 rounded-xl object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-20 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0 text-xl">
                              {ad.mediaKind === 'video' ? '🎬' : '🖼️'}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                                {ad.title}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                                  ad.status === 'APPROVED'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : ad.status === 'REJECTED'
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : 'bg-amber-500/20 text-amber-200'
                                }`}
                              >
                                {ad.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/65">
                              By <strong>{ad.ownerName}</strong> ·{' '}
                              {ad.mediaKind.toUpperCase()} ·{' '}
                              {(ad.mediaSizeBytes / (1024 * 1024)).toFixed(2)} MB
                              {ad.mediaDurationSec ? ` · ${ad.mediaDurationSec.toFixed(1)}s` : ''} · Paid{' '}
                              <strong className="text-amber-300">₹{ad.budgetInr}</strong>
                            </p>
                            <p className="text-[10.5px] text-amber-200">
                              Target ({ad.scopeType}): {ad.countries.join(', ')}
                            </p>
                          </div>
                        </div>

                        {ad.status === 'PENDING_ADMIN_APPROVAL' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Optional note..."
                              value={adminNotesById[ad.adId] || ''}
                              onChange={(e) =>
                                setAdminNotesById((p) => ({ ...p, [ad.adId]: e.target.value }))
                              }
                              className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              disabled={reviewingOpeningId === ad.adId}
                              onClick={() => handleReviewOpeningAd(ad, 'APPROVED')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingOpeningId === ad.adId}
                              onClick={() => handleReviewOpeningAd(ad, 'REJECTED')}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Paid Post Boost Campaigns */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200">
                      Paid Post Boost Campaigns ({allAdPromotions.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {(
                      [
                        ['PENDING_ADMIN_APPROVAL', 'Pending'],
                        ['APPROVED', 'Approved'],
                        ['REJECTED', 'Rejected'],
                        ['ALL', 'All'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAdFilter(key)}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          adFilter === key ? 'bg-amber-400 text-stone-950' : 'text-white/70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredBoostAds.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                    No post boost campaigns in this filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredBoostAds.map((promo) => (
                      <div
                        key={promo.promoId}
                        className="p-3.5 rounded-2xl border border-amber-400/20 bg-[#1b130d] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-white truncate">
                              {promo.postTitle}
                            </h4>
                            <p className="text-[10.5px] text-white/65">
                              {promo.ownerName} · {promo.countries.join(', ')} · Ages{' '}
                              {promo.ageMin}–{promo.ageMax} · ₹{promo.budgetInr}
                            </p>
                          </div>
                          <span className="text-[10px] font-bold text-amber-300 shrink-0">
                            {promo.status}
                          </span>
                        </div>
                        {promo.status === 'PENDING_ADMIN_APPROVAL' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Review note..."
                              value={adminNotesById[promo.promoId] || ''}
                              onChange={(e) =>
                                setAdminNotesById((p) => ({
                                  ...p,
                                  [promo.promoId]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              disabled={reviewingPromoId === promo.promoId}
                              onClick={() => handleReviewAd(promo, 'APPROVED')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingPromoId === promo.promoId}
                              onClick={() => handleReviewAd(promo, 'REJECTED')}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. MEEi Live Golden Event Banner Control */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>MEEi Live ~202px Golden Event Banner</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {BANNER_ADMIN_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        setBannerPresetKey(preset.key);
                        setBannerTag(preset.tag);
                        setBannerTitle(preset.title);
                        setBannerSchedule(preset.scheduleText);
                        setBannerImageUrl(preset.imageUrl);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                        bannerPresetKey === preset.key
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-black/35'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-amber-300">{preset.tag}</div>
                      <div className="text-xs font-bold text-white truncate">{preset.label}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={bannerTag}
                    onChange={(e) => {
                      setBannerPresetKey('custom');
                      setBannerTag(e.target.value);
                    }}
                    placeholder="Banner Tag"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={bannerSchedule}
                    onChange={(e) => {
                      setBannerPresetKey('custom');
                      setBannerSchedule(e.target.value);
                    }}
                    placeholder="Schedule Text"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={bannerTitle}
                    onChange={(e) => {
                      setBannerPresetKey('custom');
                      setBannerTitle(e.target.value);
                    }}
                    placeholder="Headline"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={bannerImageUrl}
                    onChange={(e) => {
                      setBannerPresetKey('custom');
                      setBannerImageUrl(e.target.value);
                    }}
                    placeholder="Background Image URL"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bannerActive}
                      onChange={(e) => setBannerActive(e.target.checked)}
                      className="w-4 h-4 accent-amber-400"
                    />
                    <span>Show Golden Event Banner on MEEi Live</span>
                  </label>
                  <button
                    type="button"
                    disabled={savingBanner}
                    onClick={handleSaveBanner}
                    className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                  >
                    {savingBanner ? 'Publishing...' : 'Publish Banner Live'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'svip_queue' && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>SVIP Point-Spend Requests &amp; Refund-on-Reject Queue</span>
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Users submit SVIP privilege activations, Bans, or Unbans with SVIP points. Rejecting automatically refunds their points.
                </p>
              </div>

              {allSvipRequests.length === 0 ? (
                <div className="p-8 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                  No SVIP privilege requests queued yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {allSvipRequests.map((req) => (
                    <div
                      key={req.reqId}
                      className="p-3.5 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                            {req.actionTitle} · Target {req.targetUserId} ({req.countryCode})
                          </h4>
                          <p className="text-[11px] text-white/65">
                            By {req.requesterName} ({req.requesterPublicId}) · Action:{' '}
                            <strong className="text-amber-300">{req.kind}</strong> ·{' '}
                            <strong className="text-amber-200">
                              {req.pointsSpent.toLocaleString()} PTS
                            </strong>
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : req.status === 'REJECTED_REFUNDED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      {req.status === 'PENDING_ADMIN' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Admin review note..."
                            value={adminNotesById[req.reqId] || ''}
                            onChange={(e) =>
                              setAdminNotesById((p) => ({
                                ...p,
                                [req.reqId]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                          />
                          <button
                            type="button"
                            disabled={reviewingSvipId === req.reqId}
                            onClick={() => handleReviewSvip(req, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={reviewingSvipId === req.reqId}
                            onClick={() => handleReviewSvip(req, 'REJECTED_REFUNDED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reject &amp; Refund</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'wallet_center' && (
            <div className="space-y-4">
              {/* Creator Center Premium Applications */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                  Creator Center Premium Creator Applications ({allPremiumApplications.length})
                </h3>
                {allPremiumApplications.length === 0 ? (
                  <p className="text-xs text-white/55">No pending Premium Creator applications.</p>
                ) : (
                  <div className="space-y-2">
                    {allPremiumApplications.map((app) => (
                      <div
                        key={app.id}
                        className="p-3 rounded-xl bg-black/45 border border-white/10 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {app.creatorName} · {app.category}
                          </div>
                          <div className="text-[10.5px] text-white/60 truncate">
                            UID: {app.applicantUid} · Status: {app.status}
                          </div>
                        </div>
                        {app.status === 'PENDING_ADMIN_APPROVAL' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleReviewPremiumApp(app, 'APPROVED')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-stone-950 text-[11px] font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleReviewPremiumApp(app, 'REJECTED')}
                              className="px-3 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Wallet Credits: Beans / Salary / Diamonds / Referral Commission */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-300" />
                    <span>Credit Beans · Salary Approval · Diamonds · Referral (Creator Center)</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={walletCountryCode}
                    onChange={(e) => setWalletCountryCode(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={walletTargetId}
                    onChange={(e) => setWalletTargetId(e.target.value)}
                    placeholder="Target User ID (e.g. IN-MEEI01)"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(Math.max(1, Number(e.target.value) || 0))}
                    placeholder="Amount"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={walletNote}
                  onChange={(e) => setWalletNote(e.target.value)}
                  placeholder="Credit memo (displayed in Creator Center)"
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleIssueCredit('BEANS_SALARY')}
                    className="py-2 rounded-xl bg-black/55 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    + Beans
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleIssueCredit('SALARY_APPROVAL')}
                    className="py-2 rounded-xl bg-black/55 border border-emerald-400/40 text-[11px] font-bold text-emerald-300 cursor-pointer"
                  >
                    Approve Salary
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleIssueCredit('DIAMONDS')}
                    className="py-2 rounded-xl bg-black/55 border border-sky-400/40 text-[11px] font-bold text-sky-300 cursor-pointer"
                  >
                    + Diamonds
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleIssueCredit('REFERRAL_COMMISSION')}
                    className="py-2 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer"
                  >
                    + Referral Bonus
                  </button>
                </div>

                {saWalletCredits.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar pt-1">
                    {saWalletCredits.slice(0, 6).map((c) => (
                      <div
                        key={c.creditId}
                        className="flex items-center justify-between text-[10.5px] bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/10"
                      >
                        <span className="truncate font-semibold">
                          {c.creditKind} → {c.targetUserId} ({c.countryCode})
                        </span>
                        <span className="text-amber-300 font-extrabold shrink-0">
                          +{c.amount.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* A-Class, B-Class, Global ID Ban / Unban */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-rose-400" />
                  <span>A-Class · B-Class · Global ID Ban / Unban</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={banCountryCode}
                    onChange={(e) => setBanCountryCode(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={banTargetId}
                    onChange={(e) => setBanTargetId(e.target.value)}
                    placeholder="Target User ID (e.g. IN-MEEI01)"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Moderation reason"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('A_CLASS_BAN', 'A-Class Ban')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    A-Class Ban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('B_CLASS_BAN', 'B-Class Ban')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    B-Class Ban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('GLOBAL_BAN', 'Global Ban')}
                    className="py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                  >
                    Global Ban
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('ACTIVE', 'A-Class Unban')}
                    className="py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-white/85 cursor-pointer"
                  >
                    A-Class Unban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('ACTIVE', 'B-Class Unban')}
                    className="py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-white/85 cursor-pointer"
                  >
                    B-Class Unban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('ACTIVE', 'Global Unban')}
                    className="py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-300 cursor-pointer"
                  >
                    Global Unban
                  </button>
                </div>

                {saModerations.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar pt-1">
                    {saModerations.slice(0, 6).map((m) => (
                      <div
                        key={m.targetId}
                        className="flex items-center justify-between text-[10.5px] bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/10"
                      >
                        <span className="truncate">
                          <strong>{m.targetId}</strong> · {m.banStatus}
                          {m.warningText ? ` · Warning: ${m.warningText}` : ''}
                        </span>
                        <span className="text-amber-300 font-bold shrink-0">{m.countryCode}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
