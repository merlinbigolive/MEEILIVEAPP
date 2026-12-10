import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Code2,
  Download,
  Eye,
  LogOut,
  Moon,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import { DEFAULT_CREATOR_STATE, GENERATED_IMAGES } from './data/defaults';
import {
  CartItem,
  CreatorAppState,
  DevicePlatform,
  EditorSection,
  MobileTab,
  WorkspaceView,
} from './types/creator';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
  AdminBannerConfigRecord,
  auth,
  buyExtraVideoMinutesPack,
  changeSvipUserId,
  consumeVipVideoCallSeconds,
  createSystemNotification,
  createVipSubscription,
  DEFAULT_ADMIN_BANNER,
  DEFAULT_PROFILE_PRIVILEGE_ID,
  DEFAULT_SA_MARQUEE,
  ensureVipPerksDoc,
  fetchPremiumApplications,
  fetchUserSubscriptions,
  getMeeiPublicId,
  googleProvider,
  isMeeiAdminUser,
  LiveRoomRecord,
  markSystemNotificationRead,
  OpeningAdRecord,
  OpeningAdScopeType,
  PremiumApplicationRecord,
  SaMarqueeConfig,
  SaModerationRecord,
  SaRoleAssignmentRecord,
  SaWalletCreditRecord,
  saveCreatorStorefront,
  SharedGiftRecord,
  submitAdPromotion,
  submitOpeningAd,
  submitPremiumApplication,
  submitSvipActionRequest,
  subscribeToAdminBanner,
  subscribeToAllAdPromotionsForAdmin,
  subscribeToAllOpeningAdsForAdmin,
  subscribeToAllPremiumApplicationsForAdmin,
  subscribeToAllSvipRequestsForAdmin,
  subscribeToApprovedAdPromotions,
  subscribeToApprovedOpeningAds,
  subscribeToCountryPower,
  subscribeToProfilePrivileges,
  subscribeToPublicLiveRooms,
  subscribeToSaMarquee,
  subscribeToSaModerations,
  subscribeToSaRoles,
  subscribeToSaWalletCredits,
  subscribeToSharedGiftCatalog,
  subscribeToSystemNotifications,
  subscribeToUserAdPromotions,
  subscribeToUserFollows,
  subscribeToUserOpeningAds,
  subscribeToUserSvipRequests,
  subscribeToVipPerks,
  SvipActionKind,
  SvipActionRequestRecord,
  syncChatDirectoryUser,
  syncUserProfile,
  SystemNotificationRecord,
  toggleFollowTarget,
  updateVipPerksSvipState,
  VipMemberPerksRecord,
} from './firebase';
import { EditorPanel } from './components/EditorPanel';
import { DevicePreviewFrame } from './components/DevicePreviewFrame';
import {
  LocalProfileMessageEntry,
  LocalSystemAlert,
} from './components/MeeiMessengerHub';
import { AdminPanelModal, AdminPanelTab } from './components/AdminPanelModal';
import { CodeExportPanel } from './components/CodeExportPanel';
import { OpeningSplashLogin } from './components/OpeningSplashLogin';
import { MeeiSvipPanel } from './components/MeeiSvipPanel';
import { AppOpeningAdSheet } from './components/AppOpeningAdSheet';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallControl';
import { buildStandaloneHtml } from './utils/codeGenerators';

const STORAGE_KEY = 'creatorkit_mobile_studio_v1';

function mergeWithDefaults(parsed: Partial<CreatorAppState>): CreatorAppState {
  const savedSocials = Array.isArray(parsed.socials) ? parsed.socials : [];
  const normalizedSocials = DEFAULT_CREATOR_STATE.socials.map((def) => {
    const match = savedSocials.find((s) => s.id === def.id);
    return match ? { ...def, ...match } : def;
  });

  return {
    themeKey: parsed.themeKey || DEFAULT_CREATOR_STATE.themeKey,
    theme: {
      ...DEFAULT_CREATOR_STATE.theme,
      ...(parsed.theme || {}),
    },
    profile: {
      ...DEFAULT_CREATOR_STATE.profile,
      ...(parsed.profile || {}),
    },
    socials: normalizedSocials,
    quickHub: Array.isArray(parsed.quickHub) && parsed.quickHub.length > 0
      ? parsed.quickHub
      : DEFAULT_CREATOR_STATE.quickHub,
    featuredVideo: {
      ...DEFAULT_CREATOR_STATE.featuredVideo,
      ...(parsed.featuredVideo || {}),
    },
    posts: Array.isArray(parsed.posts) && parsed.posts.length > 0
      ? parsed.posts
      : DEFAULT_CREATOR_STATE.posts,
    products: Array.isArray(parsed.products) && parsed.products.length > 0
      ? parsed.products
      : DEFAULT_CREATOR_STATE.products,
    footer: {
      ...DEFAULT_CREATOR_STATE.footer,
      ...(parsed.footer || {}),
    },
  };
}

export default function App() {
  const [state, setState] = useState<CreatorAppState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return mergeWithDefaults(JSON.parse(saved) as Partial<CreatorAppState>);
      }
    } catch {
      // Ignore invalid local draft
    }
    return DEFAULT_CREATOR_STATE;
  });

  const [showOpeningIntro, setShowOpeningIntro] = useState(true);
  const [introInitialStage, setIntroInitialStage] = useState<'video' | 'login'>('video');
  const [user, setUser] = useState<User | null>(null);
  const [isVipSubscribed, setIsVipSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [vipPerks, setVipPerks] = useState<VipMemberPerksRecord | null>(null);
  const [premiumApplications, setPremiumApplications] = useState<
    PremiumApplicationRecord[]
  >([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [platform, setPlatform] = useState<DevicePlatform>('ios');
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('studio');
  const [mobileTab, setMobileTab] = useState<MobileTab>('preview');
  const [editorSection, setEditorSection] = useState<EditorSection>('theme');
  const [studioDark, setStudioDark] = useState<boolean>(true);
  const [cartOpenTrigger, setCartOpenTrigger] = useState<boolean>(false);
  const [centerOpenTrigger, setCenterOpenTrigger] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminPanelTab>('sa_hub');
  const [svipModalOpen, setSvipModalOpen] = useState<boolean>(false);
  const [openingAdModalOpen, setOpeningAdModalOpen] = useState<boolean>(false);
  const [adminBanner, setAdminBanner] = useState<AdminBannerConfigRecord>(DEFAULT_ADMIN_BANNER);
  const [userAdPromotions, setUserAdPromotions] = useState<AdPromotionRecord[]>([]);
  const [approvedAdPromotions, setApprovedAdPromotions] = useState<AdPromotionRecord[]>([]);
  const [allAdPromotions, setAllAdPromotions] = useState<AdPromotionRecord[]>([]);

  const [userOpeningAds, setUserOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [approvedOpeningAds, setApprovedOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [allOpeningAds, setAllOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [sharedGifts, setSharedGifts] = useState<SharedGiftRecord[]>([]);
  const [svipRequests, setSvipRequests] = useState<SvipActionRequestRecord[]>([]);
  const [allSvipRequests, setAllSvipRequests] = useState<SvipActionRequestRecord[]>([]);
  const [saMarquee, setSaMarquee] = useState<SaMarqueeConfig>(DEFAULT_SA_MARQUEE);
  const [disabledCountries, setDisabledCountries] = useState<string[]>([]);
  const [saRoles, setSaRoles] = useState<SaRoleAssignmentRecord[]>([]);
  const [saWalletCredits, setSaWalletCredits] = useState<SaWalletCreditRecord[]>([]);
  const [saModerations, setSaModerations] = useState<SaModerationRecord[]>([]);
  const [allPremiumAppsForAdmin, setAllPremiumAppsForAdmin] = useState<
    Array<PremiumApplicationRecord & { appId: string }>
  >([]);
  const [publicLiveRooms, setPublicLiveRooms] = useState<LiveRoomRecord[]>([]);

  const isAdmin = isMeeiAdminUser(user);

  const [followedUids, setFollowedUids] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('meei_followed_uids_v1');
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // Ignore
    }
    return [];
  });

  const [systemNotifications, setSystemNotifications] = useState<
    SystemNotificationRecord[]
  >([]);

  const [localSystemAlerts, setLocalSystemAlerts] = useState<LocalSystemAlert[]>(() => [
    {
      id: 'sys_welcome_1',
      category: 'service',
      title: 'MEEi Message Routing Active',
      body: 'Followers & Golden VIP members land in Main Inbox. Unfollowed free users go to Request Message Box.',
      timeLabel: 'Now',
      read: false,
    },
    {
      id: 'sys_vip_info_2',
      category: 'vip',
      title: 'Own Country VIP User ID Policy',
      body: 'Golden VIP members can update their User ID 2 times/month within their own country only.',
      timeLabel: 'Today',
      read: true,
    },
  ]);

  const [localDirectMessages, setLocalDirectMessages] = useState<
    LocalProfileMessageEntry[]
  >(() => [
    {
      id: 'lmsg_inbox_1',
      senderId: 'aarav_mehta',
      senderName: 'Aarav Mehta',
      senderAvatar: GENERATED_IMAGES.outfitsLookbook,
      text: 'Followed you on MEEi! Let’s co-host a live PK tonight at 9 PM.',
      boxType: 'inbox',
      isFollowingSender: true,
      isVipSender: true,
      timeLabel: '12m ago',
    },
    {
      id: 'lmsg_req_1',
      senderId: 'riya_sharma',
      senderName: 'Riya Sharma',
      senderAvatar: GENERATED_IMAGES.sunglassesHat,
      text: 'Hi! Loved your Santorini reel — would love to collaborate!',
      boxType: 'request',
      isFollowingSender: false,
      isVipSender: false,
      timeLabel: '25m ago',
    },
  ]);

  useEffect(() => {
    try {
      localStorage.setItem('meei_followed_uids_v1', JSON.stringify(followedUids));
    } catch {
      // Ignore
    }
  }, [followedUids]);

  useEffect(() => {
    const unsubApprovedOpening = subscribeToApprovedOpeningAds(
      (ads) => setApprovedOpeningAds(ads),
      () => {}
    );
    const unsubSharedGifts = subscribeToSharedGiftCatalog(
      (gifts) => setSharedGifts(gifts),
      () => {}
    );
    const unsubMarquee = subscribeToSaMarquee(
      (m) => setSaMarquee(m),
      () => {}
    );
    const unsubCountryPower = subscribeToCountryPower(
      (countries) => setDisabledCountries(countries),
      () => {}
    );
    const unsubSaRoles = subscribeToSaRoles(
      (roles) => setSaRoles(roles),
      () => {}
    );
    const unsubWalletCredits = subscribeToSaWalletCredits(
      (credits) => setSaWalletCredits(credits),
      () => {}
    );
    const unsubMods = subscribeToSaModerations(
      (mods) => setSaModerations(mods),
      () => {}
    );
    const unsubPublicRooms = subscribeToPublicLiveRooms(
      (rooms) => setPublicLiveRooms(rooms),
      () => {}
    );

    return () => {
      unsubApprovedOpening();
      unsubSharedGifts();
      unsubMarquee();
      unsubCountryPower();
      unsubSaRoles();
      unsubWalletCredits();
      unsubMods();
      unsubPublicRooms();
    };
  }, []);

  useEffect(() => {
    let unsubPerks: (() => void) | undefined;
    let unsubFollows: (() => void) | undefined;
    let unsubSysNotifs: (() => void) | undefined;
    let unsubBanner: (() => void) | undefined;
    let unsubPrivileges: (() => void) | undefined;
    let unsubUserAds: (() => void) | undefined;
    let unsubApprovedAds: (() => void) | undefined;
    let unsubAdminAds: (() => void) | undefined;
    let unsubUserOpeningAds: (() => void) | undefined;
    let unsubUserSvipReqs: (() => void) | undefined;
    let unsubAdminOpeningAds: (() => void) | undefined;
    let unsubAdminSvipReqs: (() => void) | undefined;
    let unsubAdminPremiumApps: (() => void) | undefined;

    const cleanupSubs = () => {
      if (unsubPerks) {
        unsubPerks();
        unsubPerks = undefined;
      }
      if (unsubFollows) {
        unsubFollows();
        unsubFollows = undefined;
      }
      if (unsubSysNotifs) {
        unsubSysNotifs();
        unsubSysNotifs = undefined;
      }
      if (unsubBanner) {
        unsubBanner();
        unsubBanner = undefined;
      }
      if (unsubPrivileges) {
        unsubPrivileges();
        unsubPrivileges = undefined;
      }
      if (unsubUserAds) {
        unsubUserAds();
        unsubUserAds = undefined;
      }
      if (unsubApprovedAds) {
        unsubApprovedAds();
        unsubApprovedAds = undefined;
      }
      if (unsubAdminAds) {
        unsubAdminAds();
        unsubAdminAds = undefined;
      }
      if (unsubUserOpeningAds) {
        unsubUserOpeningAds();
        unsubUserOpeningAds = undefined;
      }
      if (unsubUserSvipReqs) {
        unsubUserSvipReqs();
        unsubUserSvipReqs = undefined;
      }
      if (unsubAdminOpeningAds) {
        unsubAdminOpeningAds();
        unsubAdminOpeningAds = undefined;
      }
      if (unsubAdminSvipReqs) {
        unsubAdminSvipReqs();
        unsubAdminSvipReqs = undefined;
      }
      if (unsubAdminPremiumApps) {
        unsubAdminPremiumApps();
        unsubAdminPremiumApps = undefined;
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupSubs();
      setUser(firebaseUser);
      if (firebaseUser) {
        unsubPerks = subscribeToVipPerks(
          firebaseUser.uid,
          (perks) => setVipPerks(perks),
          () => {}
        );
        unsubFollows = subscribeToUserFollows(
          firebaseUser.uid,
          (uids) =>
            setFollowedUids((prev) => Array.from(new Set([...prev, ...uids]))),
          () => {}
        );
        unsubSysNotifs = subscribeToSystemNotifications(
          firebaseUser.uid,
          (notifs) => setSystemNotifications(notifs),
          () => {}
        );
        unsubBanner = subscribeToAdminBanner(
          (banner) => setAdminBanner(banner),
          () => {}
        );
        unsubPrivileges = subscribeToProfilePrivileges(
          DEFAULT_PROFILE_PRIVILEGE_ID,
          (priv) => {
            if (!priv) return;
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                verified: priv.verified,
                goldenBadgeEnabled: priv.goldenBadgeEnabled,
                subscriptionEnabled: priv.subscriptionEnabled,
                subscriptionLabel: priv.subscriptionLabel,
                subscriptionMonthlyPrice: priv.subscriptionMonthlyPrice,
              },
            }));
          },
          () => {}
        );
        unsubUserAds = subscribeToUserAdPromotions(
          firebaseUser.uid,
          (ads) => setUserAdPromotions(ads),
          () => {}
        );
        unsubApprovedAds = subscribeToApprovedAdPromotions(
          (ads) => setApprovedAdPromotions(ads),
          () => {}
        );
        unsubUserOpeningAds = subscribeToUserOpeningAds(
          firebaseUser.uid,
          (ads) => setUserOpeningAds(ads),
          () => {}
        );
        unsubUserSvipReqs = subscribeToUserSvipRequests(
          firebaseUser.uid,
          (reqs) => setSvipRequests(reqs),
          () => {}
        );
        if (isMeeiAdminUser(firebaseUser)) {
          unsubAdminAds = subscribeToAllAdPromotionsForAdmin(
            firebaseUser,
            (ads) => setAllAdPromotions(ads),
            () => {}
          );
          unsubAdminOpeningAds = subscribeToAllOpeningAdsForAdmin(
            firebaseUser,
            (ads) => setAllOpeningAds(ads),
            () => {}
          );
          unsubAdminSvipReqs = subscribeToAllSvipRequestsForAdmin(
            firebaseUser,
            (reqs) => setAllSvipRequests(reqs),
            () => {}
          );
          unsubAdminPremiumApps = subscribeToAllPremiumApplicationsForAdmin(
            firebaseUser,
            (apps) => setAllPremiumAppsForAdmin(apps),
            () => {}
          );
        } else {
          setAllAdPromotions([]);
          setAllOpeningAds([]);
          setAllSvipRequests([]);
          setAllPremiumAppsForAdmin([]);
        }
        syncChatDirectoryUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          isOnline: true,
        }).catch(() => {});
        try {
          const [subs, apps] = await Promise.all([
            fetchUserSubscriptions(firebaseUser.uid),
            fetchPremiumApplications(firebaseUser.uid),
          ]);
          setIsVipSubscribed(subs.some((s) => s.status === 'active'));
          setPremiumApplications(apps);
        } catch {
          // Non-fatal if rules/network delay
        }
      } else {
        setIsVipSubscribed(false);
        setVipPerks(null);
        setSystemNotifications([]);
        setPremiumApplications([]);
        setUserAdPromotions([]);
        setApprovedAdPromotions([]);
        setAllAdPromotions([]);
        setUserOpeningAds([]);
        setSvipRequests([]);
        setAllOpeningAds([]);
        setAllSvipRequests([]);
        setAllPremiumAppsForAdmin([]);
        setAdminBanner(DEFAULT_ADMIN_BANNER);
      }
    });
    return () => {
      cleanupSubs();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      saveCreatorStorefront(user.uid, state).catch(() => {
        // Handled cleanly in firebase helper
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [state, user]);

  useEffect(() => {
    const root = document.documentElement;
    if (studioDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [studioDark]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2400);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleSubscribeVip = async (tier: 'monthly' | 'annual', priceUsd: number) => {
    setIsSubscribing(true);
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }

      if (activeUser) {
        await createVipSubscription({
          subscriberUid: activeUser.uid,
          creatorName: state.profile.name,
          tier,
          priceUsd,
        });
        const perks = await ensureVipPerksDoc(activeUser.uid).catch(() => null);
        if (perks) setVipPerks(perks);
        setIsVipSubscribed(true);
        createSystemNotification({
          recipientUid: activeUser.uid,
          category: 'vip',
          title: 'Golden VIP Activated',
          body: `Golden Shine badge, own-country User ID (2x/mo), 10m/day Video Call & Main Inbox access are active.`,
        }).catch(() => {});
        showToast(`Golden VIP ${tier} active · SVIP ID, 10m/day Video & Main Inbox unlocked!`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Subscription could not be completed';
      if (message.includes('popup-closed-by-user')) {
        showToast('Sign in with Gmail to activate Golden VIP');
      } else {
        showToast('Unable to complete subscription right now');
      }
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleChangeSvipId = async (countryCode: string, customSlug: string): Promise<boolean> => {
    if (!auth.currentUser) {
      showToast('Sign in with Gmail to save SVIP User ID');
      return false;
    }
    try {
      const updated = await changeSvipUserId({
        uid: auth.currentUser.uid,
        countryCode,
        customSlug,
      });
      setVipPerks(updated);
      createSystemNotification({
        recipientUid: auth.currentUser.uid,
        category: 'id_change',
        title: 'VIP User ID Updated',
        body: `Your User ID changed to ${updated.customMeeiId} (${2 - updated.idChangesUsedThisMonth} changes left this month).`,
      }).catch(() => {});
      showToast(
        `VIP User ID updated to ${updated.customMeeiId} (${2 - updated.idChangesUsedThisMonth} changes left this month)`
      );
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to update VIP User ID');
      return false;
    }
  };

  const handleBuyExtraVideoPack = async (): Promise<void> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return;
      const updated = await buyExtraVideoMinutesPack({ uid: activeUser.uid, packs: 1 });
      setVipPerks(updated);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'video_pack',
        title: '+20 Mins Video Call Credited',
        body: '₹100 top-up pack added +20 minutes for Creator Video Calls.',
      }).catch(() => {});
      showToast('Added +20 mins Creator Video Call (₹100 pack activated)');
    } catch {
      showToast('Unable to add extra video minutes right now');
    }
  };

  const handleConsumeVideoSeconds = (secondsUsed: number) => {
    if (!auth.currentUser || secondsUsed <= 0) return;
    const uid = auth.currentUser.uid;
    consumeVipVideoCallSeconds({ uid, secondsUsed })
      .then((updated) => setVipPerks(updated))
      .catch(() => {});
  };

  const handleToggleFollow = (targetUid: string, nextFollow: boolean) => {
    setFollowedUids((prev) =>
      nextFollow
        ? Array.from(new Set([...prev, targetUid]))
        : prev.filter((id) => id !== targetUid)
    );
    if (auth.currentUser) {
      toggleFollowTarget({
        uid: auth.currentUser.uid,
        targetUid,
        follow: nextFollow,
      }).catch(() => {});
    }
    showToast(nextFollow ? 'Following creator · Messages go to Main Inbox' : 'Unfollowed creator');
  };

  const handleMarkSystemRead = (notifId: string) => {
    setLocalSystemAlerts((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (auth.currentUser && !notifId.startsWith('sys_welcome') && !notifId.startsWith('sys_vip') && !notifId.startsWith('sys_local_')) {
      markSystemNotificationRead(notifId).catch(() => {});
    }
  };

  const handleSendProfileMessage = (params: {
    text: string;
    isFollowingOwner: boolean;
    isVipSender: boolean;
  }) => {
    const deliversToInbox = params.isFollowingOwner || params.isVipSender;
    const boxType: 'inbox' | 'request' = deliversToInbox ? 'inbox' : 'request';
    const senderName = user?.displayName || 'Guest Visitor';
    const senderAvatar = user?.photoURL || state.profile.avatarUrl;
    const newEntry: LocalProfileMessageEntry = {
      id: `pmsg_${Date.now()}`,
      senderId: user?.uid || 'guest_visitor',
      senderName,
      senderAvatar,
      text: params.text,
      boxType,
      isFollowingSender: params.isFollowingOwner,
      isVipSender: params.isVipSender,
      timeLabel: 'Just now',
    };
    setLocalDirectMessages((prev) => [newEntry, ...prev]);

    setLocalSystemAlerts((prev) => [
      {
        id: `sys_local_${Date.now()}`,
        category: 'message_route',
        title: deliversToInbox ? 'Delivered to Main Message Box' : 'New Message Request',
        body: deliversToInbox
          ? `${senderName}'s message delivered to Main Inbox (Followed / VIP).`
          : `${senderName} is not followed & has no VIP — routed to Request Message Box.`,
        timeLabel: 'Just now',
        read: false,
      },
      ...prev,
    ]);

    if (auth.currentUser) {
      createSystemNotification({
        recipientUid: auth.currentUser.uid,
        category: 'message_route',
        title: deliversToInbox ? 'Message in Main Inbox' : 'New Request Message',
        body: deliversToInbox
          ? `Message from ${senderName} arrived in Main Inbox.`
          : `${senderName} sent a message to Request Message Box.`,
      }).catch(() => {});
    }

    showToast(
      deliversToInbox
        ? 'Message sent to Main Message Box'
        : 'Sent to Request Message Box (not followed / no VIP)'
    );
  };

  const handleAcceptLocalRequest = (entryId: string, alsoFollowBack = false) => {
    const target = localDirectMessages.find((m) => m.id === entryId);
    setLocalDirectMessages((prev) =>
      prev.map((m) =>
        m.id === entryId
          ? {
              ...m,
              boxType: 'inbox',
              isFollowingSender: alsoFollowBack ? true : m.isFollowingSender,
            }
          : m
      )
    );
    if (alsoFollowBack && target) {
      handleToggleFollow(target.senderId, true);
    } else {
      showToast('Moved to Main Message Box');
    }
  };

  const handleDeclineLocalRequest = (entryId: string) => {
    setLocalDirectMessages((prev) => prev.filter((m) => m.id !== entryId));
    showToast('Request declined');
  };

  const handleSubmitPremiumApplication = async (
    category: string,
    note: string
  ): Promise<PremiumApplicationRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitPremiumApplication({
        applicantUid: activeUser.uid,
        creatorName: state.profile.name,
        category,
        note,
      });
      setPremiumApplications((prev) => [record, ...prev]);
      return record;
    } catch {
      showToast('Sign in with Gmail to submit Premium application');
      return null;
    }
  };

  const handleSubmitAdPromotion = async (params: {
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
  }): Promise<AdPromotionRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitAdPromotion({
        ownerUid: activeUser.uid,
        ownerName: state.profile.name || activeUser.displayName || 'MEEi Creator',
        ...params,
      });
      setUserAdPromotions((prev) => [record, ...prev]);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'ad_promotion',
        title: 'Ad Payment Received · Pending Admin Approval',
        body: `Campaign "${record.postTitle}" (₹${record.budgetInr}) sent to MEEi Admin for approval.`,
      }).catch(() => {});
      showToast('Paid Ad submitted! Waiting for MEEi Admin approval.');
      return record;
    } catch {
      showToast('Sign in with verified Gmail to submit paid post promotion');
      return null;
    }
  };

  const handleSubmitOpeningAd = async (params: {
    title: string;
    mediaKind: 'photo' | 'video';
    mediaFileName: string;
    mediaSizeBytes: number;
    mediaDurationSec: number;
    mediaKey: string;
    previewDataUrl?: string;
    scopeType: OpeningAdScopeType;
    countries: string[];
    budgetInr: number;
  }): Promise<OpeningAdRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitOpeningAd({
        ownerUid: activeUser.uid,
        ownerName: state.profile.name || activeUser.displayName || 'MEEi Advertiser',
        ...params,
      });
      setUserOpeningAds((prev) => [record, ...prev]);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'opening_ad',
        title: 'App Opening Ad Submitted · Pending SA Approval',
        body: `Campaign "${record.title}" (₹${record.budgetInr.toLocaleString()}) sent to MEEi SA Admin.`,
      }).catch(() => {});
      showToast('App Opening Ad paid & submitted for MEEi SA Admin approval.');
      return record;
    } catch {
      showToast('Sign in with Gmail to submit App Opening Ad');
      return null;
    }
  };

  const handleUpdateSvipPrefs = async (patch: {
    svipTier?: number;
    mysteryAlias?: string;
    activePrivileges?: string[];
  }): Promise<void> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return;
      const updated = await updateVipPerksSvipState({
        uid: activeUser.uid,
        ...patch,
      });
      setVipPerks(updated);
      showToast('SVIP privileges updated');
    } catch {
      showToast('Sign in with Gmail to save SVIP privileges');
    }
  };

  const handleSubmitSvipPointAction = async (params: {
    targetUserId: string;
    actionId: string;
    actionTitle: string;
    kind: SvipActionKind;
    pointsSpent: number;
    countryCode: string;
    reason: string;
  }): Promise<boolean> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return false;
      const requesterPublicId =
        vipPerks?.customMeeiId || getMeeiPublicId(activeUser.uid);
      const record = await submitSvipActionRequest({
        requesterUid: activeUser.uid,
        requesterName: state.profile.name || activeUser.displayName || 'SVIP Member',
        requesterPublicId,
        ...params,
      });
      setSvipRequests((prev) => [record, ...prev]);
      const refreshed = await ensureVipPerksDoc(activeUser.uid).catch(() => null);
      if (refreshed) setVipPerks(refreshed);
      showToast(
        `${params.actionTitle} sent to SA Admin (${params.pointsSpent.toLocaleString()} PTS staked)`
      );
      return true;
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Unable to submit SVIP point request'
      );
      return false;
    }
  };

  const openAdminPanel = (tab: AdminPanelTab = 'sa_hub') => {
    setAdminInitialTab(tab);
    setAdminModalOpen(true);
  };

  const handleSignOut = async () => {
    const current = auth.currentUser;
    if (current) {
      await syncChatDirectoryUser({
        uid: current.uid,
        displayName: current.displayName,
        photoURL: current.photoURL,
        isOnline: false,
      }).catch(() => {});
    }
    await signOut(auth);
    setIntroInitialStage('login');
    setShowOpeningIntro(true);
    showToast('Signed out of MEEi');
  };

  const addToCart = (productId: string) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === productId);
      if (existing) {
        return prev.map((item) =>
          item.id === productId
            ? { ...item, qty: item.qty + 1, name: product.name, price: product.price }
            : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    showToast(`Added ${product.name} ($${Number(product.price).toFixed(2)}) to bag`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleCheckout = () => {
    setCart([]);
    showToast('Order placed successfully');
  };

  const handleReset = () => {
    setState(DEFAULT_CREATOR_STATE);
    setCart([]);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Reset to default template');
  };

  const handleDownloadHtml = () => {
    const html = buildStandaloneHtml(state);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.profile.name.toLowerCase().replace(/\s+/g, '_')}_storefront.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported standalone HTML storefront');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.profile.name.toLowerCase().replace(/\s+/g, '_')}_config.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON configuration');
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 transition-colors">
      {showOpeningIntro && (
        <OpeningSplashLogin
          initialStage={introInitialStage}
          approvedOpeningAds={approvedOpeningAds}
          onComplete={() => setShowOpeningIntro(false)}
        />
      )}

      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-14 px-4 sm:px-6 bg-white/90 dark:bg-stone-950/90 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setWorkspaceView('studio');
            setMobileTab('preview');
          }}
          className="font-serif text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
        >
          MEEi
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-400">
          <button
            type="button"
            onClick={() => setWorkspaceView('studio')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-white ${
              workspaceView === 'studio'
                ? 'text-stone-950 dark:text-white underline underline-offset-8 decoration-2'
                : ''
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('studio');
              setCenterOpenTrigger(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-white"
          >
            Creator Center
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceView('code')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-white ${
              workspaceView === 'code'
                ? 'text-stone-950 dark:text-white underline underline-offset-8 decoration-2'
                : ''
            }`}
          >
            iOS &amp; Android Code
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('studio');
              setCartOpenTrigger(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-white tabular-nums"
          >
            Bag ({totalBagCount})
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/meei_complete_source_code.zip"
            download="meei-complete-source-code.zip"
            onClick={() => showToast('Downloading complete MEEi source code ZIP...')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Source ZIP</span>
          </a>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[38px]"
          >
            Export HTML
          </button>
        </div>
      </header>

      {/* Desktop Workspace Toolbar (Below Header) */}
      <div className="hidden md:flex items-center justify-between px-6 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-stone-100/70 dark:bg-stone-900/60">
        <p className="text-xs text-stone-600 dark:text-stone-400">
          MEEi Social Live Fun · {user?.email ? `Signed in as ${user.email}` : state.theme.name}
        </p>

        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAdminPanel('sa_hub')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 text-stone-950 text-xs font-extrabold shadow-sm hover:brightness-105 transition-all whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                SA Master
                {allAdPromotions.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                  allOpeningAds.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                  allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length >
                0
                  ? ` (${
                      allAdPromotions.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                      allOpeningAds.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                      allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length
                    })`
                  : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIntroInitialStage('video');
              setShowOpeningIntro(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Opening Intro</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIntroInitialStage('login');
                setShowOpeningIntro(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-900 dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <span>Gmail Sign in</span>
            </button>
          )}

          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => setStudioDark((prev) => !prev)}
            aria-label="Toggle studio appearance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            {studioDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{studioDark ? 'Light Studio' : 'Dark Studio'}</span>
          </button>
        </div>
      </div>

      {/* Desktop Main Workspace */}
      <main className="hidden md:block flex-1">
        {workspaceView === 'studio' ? (
          <div className="max-w-[1440px] mx-auto grid grid-cols-12 min-h-[calc(100vh-105px)]">
            <aside className="col-span-6 lg:col-span-7 border-r border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 flex flex-col h-[calc(100vh-105px)]">
              <EditorPanel
                state={state}
                activeSection={editorSection}
                onSelectSection={setEditorSection}
                onChangeState={setState}
                onReset={handleReset}
                isAdmin={isAdmin}
                onOpenAdminPanel={() => openAdminPanel('privileges')}
              />
            </aside>

            <section className="col-span-6 lg:col-span-5 flex items-start justify-center py-6 px-4 bg-stone-100 dark:bg-stone-900/40 overflow-y-auto h-[calc(100vh-105px)]">
              <DevicePreviewFrame
                state={state}
                platform={platform}
                onChangePlatform={setPlatform}
                cart={cart}
                onAddToCart={addToCart}
                onUpdateCartQty={updateCartQty}
                onCheckout={handleCheckout}
                onShowToast={showToast}
                user={user}
                isAdmin={isAdmin}
                adminBanner={adminBanner}
                onOpenAdminBanner={() => openAdminPanel('banner')}
                userAdPromotions={userAdPromotions}
                approvedAdPromotions={approvedAdPromotions}
                onSubmitAdPromotion={handleSubmitAdPromotion}
                isSubscribed={isVipSubscribed}
                isSubscribing={isSubscribing}
                vipPerks={vipPerks}
                onSubscribeVip={handleSubscribeVip}
                onChangeSvipId={handleChangeSvipId}
                onBuyExtraVideoPack={handleBuyExtraVideoPack}
                onConsumeVideoSeconds={handleConsumeVideoSeconds}
                existingApplications={premiumApplications}
                onSubmitPremiumApplication={handleSubmitPremiumApplication}
                onUpdateProfileMedia={(updates) =>
                  setState((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, ...updates },
                  }))
                }
                followedUids={followedUids}
                onToggleFollow={handleToggleFollow}
                systemNotifications={systemNotifications}
                localSystemAlerts={localSystemAlerts}
                onMarkSystemRead={handleMarkSystemRead}
                localDirectMessages={localDirectMessages}
                onSendProfileMessage={handleSendProfileMessage}
                onAcceptLocalRequest={handleAcceptLocalRequest}
                onDeclineLocalRequest={handleDeclineLocalRequest}
                externalCartOpen={cartOpenTrigger}
                onCloseExternalCart={() => setCartOpenTrigger(false)}
                externalCenterOpen={centerOpenTrigger}
                onCloseExternalCenter={() => setCenterOpenTrigger(false)}
                onOpenSvipPanel={() => setSvipModalOpen(true)}
                onOpenOpeningAds={() => setOpeningAdModalOpen(true)}
                onOpenAdminPanel={(tab) => openAdminPanel(tab || 'sa_hub')}
                sharedGifts={sharedGifts}
                saMarquee={saMarquee}
                saWalletCredits={saWalletCredits}
                saModerations={saModerations}
                userOpeningAds={userOpeningAds}
              />
            </section>
          </div>
        ) : (
          <CodeExportPanel
            state={state}
            onDownloadHtml={handleDownloadHtml}
            onDownloadJson={handleDownloadJson}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Mobile Studio Mode Switcher (< 768px) placed below header so MEEi Main App Bottom Nav owns the bottom thumb zone */}
      <nav
        aria-label="Mobile studio mode"
        className="md:hidden sticky top-14 z-30 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 grid grid-cols-4 h-11 shrink-0"
      >
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'preview'
              ? 'text-stone-950 dark:text-white border-stone-950 dark:border-white'
              : 'text-stone-500 dark:text-stone-400 border-transparent'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>App</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('customize')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'customize'
              ? 'text-stone-950 dark:text-white border-stone-950 dark:border-white'
              : 'text-stone-500 dark:text-stone-400 border-transparent'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('bag')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors tabular-nums ${
            mobileTab === 'bag'
              ? 'text-stone-950 dark:text-white border-stone-950 dark:border-white'
              : 'text-stone-500 dark:text-stone-400 border-transparent'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Bag ({totalBagCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('export')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'export'
              ? 'text-stone-950 dark:text-white border-stone-950 dark:border-white'
              : 'text-stone-500 dark:text-stone-400 border-transparent'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </nav>

      {/* Mobile Native Touch-First Layout (< 768px) */}
      <main className="md:hidden flex-1 flex flex-col">
        {mobileTab === 'preview' && (
          <div className="h-[calc(100dvh-100px)] w-full flex flex-col overflow-hidden">
            <DevicePreviewFrame
              state={state}
              platform={platform}
              onChangePlatform={setPlatform}
              cart={cart}
              onAddToCart={addToCart}
              onUpdateCartQty={updateCartQty}
              onCheckout={handleCheckout}
              onShowToast={showToast}
              user={user}
              isAdmin={isAdmin}
              adminBanner={adminBanner}
              onOpenAdminBanner={() => openAdminPanel('banner')}
              userAdPromotions={userAdPromotions}
              approvedAdPromotions={approvedAdPromotions}
              onSubmitAdPromotion={handleSubmitAdPromotion}
              isSubscribed={isVipSubscribed}
              isSubscribing={isSubscribing}
              vipPerks={vipPerks}
              onSubscribeVip={handleSubscribeVip}
              onChangeSvipId={handleChangeSvipId}
              onBuyExtraVideoPack={handleBuyExtraVideoPack}
              onConsumeVideoSeconds={handleConsumeVideoSeconds}
              existingApplications={premiumApplications}
              onSubmitPremiumApplication={handleSubmitPremiumApplication}
              onUpdateProfileMedia={(updates) =>
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, ...updates },
                }))
              }
              followedUids={followedUids}
              onToggleFollow={handleToggleFollow}
              systemNotifications={systemNotifications}
              localSystemAlerts={localSystemAlerts}
              onMarkSystemRead={handleMarkSystemRead}
              localDirectMessages={localDirectMessages}
              onSendProfileMessage={handleSendProfileMessage}
              onAcceptLocalRequest={handleAcceptLocalRequest}
              onDeclineLocalRequest={handleDeclineLocalRequest}
              isStandaloneMobile
              externalCartOpen={cartOpenTrigger}
              onCloseExternalCart={() => setCartOpenTrigger(false)}
              externalCenterOpen={centerOpenTrigger}
              onCloseExternalCenter={() => setCenterOpenTrigger(false)}
              onOpenSvipPanel={() => setSvipModalOpen(true)}
              onOpenOpeningAds={() => setOpeningAdModalOpen(true)}
              onOpenAdminPanel={(tab) => openAdminPanel(tab || 'sa_hub')}
              sharedGifts={sharedGifts}
              saMarquee={saMarquee}
              saWalletCredits={saWalletCredits}
              saModerations={saModerations}
              userOpeningAds={userOpeningAds}
            />
          </div>
        )}

        {mobileTab === 'customize' && (
          <div className="min-h-[calc(100vh-100px)]">
            <EditorPanel
              state={state}
              activeSection={editorSection}
              onSelectSection={setEditorSection}
              onChangeState={setState}
              onReset={handleReset}
              isAdmin={isAdmin}
              onOpenAdminPanel={() => openAdminPanel('privileges')}
            />
          </div>
        )}

        {mobileTab === 'bag' && (
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">Shopping Bag</h2>
              <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {totalBagCount} items
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
                <ShoppingBag className="w-8 h-8 mx-auto text-stone-400" />
                <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
                  Your bag is currently empty.
                </p>
                <button
                  type="button"
                  onClick={() => setMobileTab('preview')}
                  className="px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold min-h-[44px]"
                >
                  Browse Storefront
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.name}</p>
                      <p className="text-xs text-stone-500 tabular-nums mt-0.5">
                        ${(item.price * item.qty).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, -1)}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-center text-sm font-bold"
                      >
                        -
                      </button>
                      <span className="text-sm font-semibold tabular-nums w-6 text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-center text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}

                <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between">
                  <span className="text-sm text-stone-500">Subtotal</span>
                  <span className="text-lg font-bold tabular-nums">
                    $
                    {cart
                      .reduce((sum, i) => sum + i.price * i.qty, 0)
                      .toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full min-h-[48px] rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 font-semibold text-sm"
                >
                  Express Checkout
                </button>
              </div>
            )}
          </div>
        )}

        {mobileTab === 'export' && (
          <div className="space-y-4">
            <div className="px-4 pt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIntroInitialStage('video');
                  setShowOpeningIntro(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold min-h-[44px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Replay Intro</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold min-h-[44px]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out ({user.email})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIntroInitialStage('login');
                    setShowOpeningIntro(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold min-h-[44px]"
                >
                  <span>Continue With Gmail</span>
                </button>
              )}
            </div>

            <CodeExportPanel
              state={state}
              onDownloadHtml={handleDownloadHtml}
              onDownloadJson={handleDownloadJson}
              onShowToast={showToast}
            />
          </div>
        )}
      </main>

      <OfflineIndicator />

      <MeeiSvipPanel
        open={svipModalOpen}
        onClose={() => setSvipModalOpen(false)}
        meeiPublicId={
          vipPerks?.customMeeiId ||
          (user?.uid ? getMeeiPublicId(user.uid) : 'IN-MEEI01')
        }
        svipPoints={vipPerks?.svipPoints ?? 124500}
        svipTier={vipPerks?.svipTier ?? 4}
        mysteryAlias={vipPerks?.mysteryAlias ?? 'Shadow Sovereign #07'}
        activePrivileges={
          vipPerks?.activePrivileges ?? [
            'mystery_man',
            'invisible_visitor',
            'golden_entry_ride',
          ]
        }
        svipRequests={svipRequests}
        onUpdateSvipPrefs={handleUpdateSvipPrefs}
        onSubmitSvipPointAction={handleSubmitSvipPointAction}
        onOpenOpeningAdUploader={() => {
          setSvipModalOpen(false);
          setOpeningAdModalOpen(true);
        }}
        onShowToast={showToast}
      />

      <AppOpeningAdSheet
        open={openingAdModalOpen}
        onClose={() => setOpeningAdModalOpen(false)}
        ownerName={state.profile.name}
        userOpeningAds={userOpeningAds}
        onSubmitOpeningAd={handleSubmitOpeningAd}
        onShowToast={showToast}
      />

      {isAdmin && (
        <AdminPanelModal
          open={adminModalOpen}
          initialTab={adminInitialTab}
          authUser={user}
          profile={state.profile}
          adminBanner={adminBanner}
          allAdPromotions={allAdPromotions}
          allOpeningAds={allOpeningAds}
          sharedGifts={sharedGifts}
          allSvipRequests={allSvipRequests}
          saMarquee={saMarquee}
          disabledCountries={disabledCountries}
          saRoles={saRoles}
          saWalletCredits={saWalletCredits}
          saModerations={saModerations}
          allPremiumApplications={allPremiumAppsForAdmin}
          publicLiveRooms={publicLiveRooms}
          onClose={() => setAdminModalOpen(false)}
          onApplyPrivilegesLocally={(patch) =>
            setState((prev) => ({
              ...prev,
              profile: { ...prev.profile, ...patch },
            }))
          }
          onShowToast={showToast}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900 dark:bg-white text-white dark:text-stone-950 px-4 py-2.5 rounded-full text-xs font-semibold shadow-xl whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
