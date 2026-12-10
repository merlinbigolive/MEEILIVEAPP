import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, signInWithPopup } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  CameraOff,
  Check,
  ChevronDown,
  Delete,
  Disc,
  EyeOff,
  File,
  FileImage,
  FileText,
  Film,
  Folder,
  FolderUp,
  Image as ImageIcon,
  Inbox,
  Keyboard,
  Languages,
  LogIn,
  MessageSquarePlus,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Play,
  PlayCircle,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Smile,
  Sparkles,
  SunMoon,
  Trash2,
  Upload,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
  Volume2,
  X,
  Crown,
} from 'lucide-react';
import { CreatorTheme } from '../types/creator';
import {
  acceptCallSession,
  acceptMessageRequestThread,
  addCallIceCandidate,
  auth,
  AttachmentKind,
  CallCandidateRecord,
  CallSessionRecord,
  CallType,
  ChatDirectoryUserRecord,
  consumeOneViewMessage,
  createCallSession,
  DAILY_FREE_VIP_VIDEO_SECONDS,
  DirectMessageRecord,
  DirectThreadRecord,
  ensureDirectThread,
  EXTRA_VIDEO_PACK_INR,
  getDirectThreadId,
  googleProvider,
  sendDirectMessage,
  subscribeToCallCandidates,
  subscribeToCallSession,
  subscribeToChatDirectory,
  subscribeToDirectMessages,
  subscribeToDirectThreads,
  subscribeToUserCalls,
  syncChatDirectoryUser,
  syncUserProfile,
  SystemNotificationRecord,
  updateCallStatus,
  VipMemberPerksRecord,
} from '../firebase';
import {
  ATTACHMENT_PRESETS,
  BIG_STICKER_CATEGORIES,
  CHAT_LANGUAGES,
  CHOTE_EMOJI_LIST,
  getStickerAnimClass,
  isPureEmojiMessage,
  ShowcaseContact,
  ShowcaseMessageItem,
  STARTER_SHOWCASE_CONTACTS,
  StickerCategoryKey,
  translateChatText,
} from '../data/meeiChatData';

export type ImBoxTab = 'inbox' | 'request' | 'system';

export interface LocalProfileMessageEntry {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  boxType: 'inbox' | 'request';
  isFollowingSender: boolean;
  isVipSender: boolean;
  timeLabel: string;
}

export interface LocalSystemAlert {
  id: string;
  category: string;
  title: string;
  body: string;
  timeLabel: string;
  read: boolean;
}

interface MeeiMessengerHubProps {
  theme: CreatorTheme;
  user: User | null;
  profileName: string;
  profileAvatar: string;
  isVipSubscribed?: boolean;
  vipPerks?: VipMemberPerksRecord | null;
  onOpenVipUpgrade?: () => void;
  onBuyExtraVideoPack?: () => Promise<void>;
  onConsumeVideoSeconds?: (secondsUsed: number) => void;
  initialDirectCreatorOpen?: boolean;
  onConsumedDirectCreatorTrigger?: () => void;
  initialBoxTab?: ImBoxTab | null;
  onConsumedBoxTab?: () => void;
  followedUids?: string[];
  onToggleFollow?: (targetUid: string, nextFollow: boolean) => void;
  systemNotifications?: SystemNotificationRecord[];
  localSystemAlerts?: LocalSystemAlert[];
  onMarkSystemRead?: (notifId: string) => void;
  localDirectMessages?: LocalProfileMessageEntry[];
  onAcceptLocalRequest?: (entryId: string, alsoFollowBack?: boolean) => void;
  onDeclineLocalRequest?: (entryId: string) => void;
  onShowToast: (msg: string) => void;
  onUnreadChange?: (count: number) => void;
}

type DockTabKey = 'keyboard' | 'chote' | 'bade' | 'voice' | 'video' | null;
type FilterTag = 'all' | 'online' | 'voice';

interface UnifiedMessage {
  id: string;
  type: 'text' | 'voice' | 'big-emoji' | 'attachment';
  sender: 'me' | 'them';
  senderName?: string;
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  seed?: number;
  transcript?: string;
  bars?: number[];
  audioDataUrl?: string;
  kind?: AttachmentKind;
  fileName?: string;
  meta?: string;
  mediaUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
  viewed?: boolean;
  deleted?: boolean;
  time: string;
}

interface ActiveConversationMeta {
  kind: 'real' | 'showcase';
  id: string; // threadId for real, contact.id for showcase
  peerUid?: string;
  shortName: string;
  fullName: string;
  avatar: string;
  videoFeed: string;
  online: boolean;
  lastTime: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function formatTimeLabel(ms: number): string {
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'Just Now';
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getFallbackAvatar(name: string): string {
  const initial = encodeURIComponent((name.trim()[0] || 'M').toUpperCase());
  return `https://placehold.co/160x160/272936/e5f362?text=${initial}`;
}

async function compressImageToDataUrl(file: File, maxDim = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', 0.65);
        resolve(out.length <= 245000 ? out : canvas.toDataURL('image/jpeg', 0.45));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Blob read failed'));
    reader.readAsDataURL(blob);
  });
}

export const MeeiMessengerHub: React.FC<MeeiMessengerHubProps> = ({
  user,
  profileName,
  profileAvatar,
  isVipSubscribed = false,
  vipPerks = null,
  onOpenVipUpgrade,
  onBuyExtraVideoPack,
  onConsumeVideoSeconds,
  initialDirectCreatorOpen = false,
  onConsumedDirectCreatorTrigger,
  initialBoxTab = null,
  onConsumedBoxTab,
  followedUids = [],
  onToggleFollow,
  systemNotifications = [],
  localSystemAlerts = [],
  onMarkSystemRead,
  localDirectMessages = [],
  onAcceptLocalRequest,
  onDeclineLocalRequest,
  onShowToast,
  onUnreadChange,
}) => {
  const myUid = user?.uid || '';
  const myName = user?.displayName || profileName || 'MEEi User';
  const myAvatar = user?.photoURL || profileAvatar || getFallbackAvatar(myName);

  // Screen navigation & theme
  const [screen, setScreen] = useState<'home' | 'chat'>('home');
  const [activeBoxTab, setActiveBoxTab] = useState<ImBoxTab>('inbox');
  const [isDarkAppTheme, setIsDarkAppTheme] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuickFilter, setShowQuickFilter] = useState(false);
  const [filterTag, setFilterTag] = useState<FilterTag>('all');
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Real Firestore Directory, Threads, & Active Messages
  const [directoryUsers, setDirectoryUsers] = useState<ChatDirectoryUserRecord[]>([]);
  const [realThreads, setRealThreads] = useState<DirectThreadRecord[]>([]);
  const [realMessages, setRealMessages] = useState<DirectMessageRecord[]>([]);

  // Showcase local fallback contacts for instant interactive demo alongside real DMs
  const [showcaseContacts, setShowcaseContacts] = useState<ShowcaseContact[]>(
    STARTER_SHOWCASE_CONTACTS
  );
  const [activeConv, setActiveConv] = useState<ActiveConversationMeta | null>(null);
  const [isShowcaseTyping, setIsShowcaseTyping] = useState(false);

  // Translation state
  const [targetLang, setTargetLang] = useState<string>('hi');
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [langSearchQuery, setLangSearchQuery] = useState('');
  const [translatedMsgMap, setTranslatedMsgMap] = useState<
    Record<string, { lang: string; text: string }>
  >({});

  // Composer & Luxury Capsule Dock state
  const [messageInput, setMessageInput] = useState('');
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'keyboard' | 'emoji' | 'attachment'
  >('none');
  const [dockTab, setDockTab] = useState<DockTabKey>(null);
  const [emojiMode, setEmojiMode] = useState<'small' | 'big'>('small');
  const [stickerCategory, setStickerCategory] = useState<StickerCategoryKey>('funny');
  const [isOneViewEnabled, setIsOneViewEnabled] = useState(false);

  // Voice Note recording & playback state
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioProgressPct, setAudioProgressPct] = useState(0);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(1);

  // Story Viewer modal
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [storyReplyText, setStoryReplyText] = useState('');

  // Add Chat / User Directory modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [customPeerName, setCustomPeerName] = useState('');
  const [customPeerMsg, setCustomPeerMsg] = useState('');

  // 1x One View Recipient modal
  const [oneViewModalMsg, setOneViewModalMsg] = useState<UnifiedMessage | null>(null);
  const [oneViewRemainingSec, setOneViewRemainingSec] = useState(5);
  const [oneViewExpired, setOneViewExpired] = useState(false);
  const [simVideoPct, setSimVideoPct] = useState(0);

  // Real-Time WebRTC + Showcase Voice/Video Call + Anti-Capture Shield state
  const [incomingCall, setIncomingCall] = useState<CallSessionRecord | null>(null);
  const [activeCallSessionId, setActiveCallSessionId] = useState<string | null>(null);
  const [activeCallMeta, setActiveCallMeta] = useState<{
    isReal: boolean;
    peerName: string;
    peerAvatar: string;
    callType: CallType;
    statusText: string;
    connected: boolean;
  } | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [sessionConsumedVideoSec, setSessionConsumedVideoSec] = useState(0);
  const [showVideoQuotaModal, setShowVideoQuotaModal] = useState<
    'none' | 'need_vip' | 'out_of_minutes'
  >('none');
  const [buyingVideoPack, setBuyingVideoPack] = useState(false);
  const [isCallMuted, setIsCallMuted] = useState(false);
  const [isCallVideoOn, setIsCallVideoOn] = useState(false);
  const [hasRemoteVideoStream, setHasRemoteVideoStream] = useState(false);
  const [hasLocalVideoStream, setHasLocalVideoStream] = useState(false);
  const [captureShieldCurtain, setCaptureShieldCurtain] = useState<{
    title: string;
    desc: string;
  } | null>(null);

  const dailyFreeVideoLeftSec = Math.max(
    0,
    DAILY_FREE_VIP_VIDEO_SECONDS - (vipPerks?.dailyVideoSecondsUsedToday || 0)
  );
  const extraVideoLeftSec = vipPerks?.extraVideoSecondsBalance || 0;
  const totalVideoLeftSec = Math.max(
    0,
    dailyFreeVideoLeftSec + extraVideoLeftSec - sessionConsumedVideoSec
  );

  const formatShortMmSs = (secs: number) => {
    const clean = Math.max(0, Math.trunc(secs));
    const m = Math.floor(clean / 60);
    const s = clean % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Refs
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const deviceFileInputRef = useRef<HTMLInputElement | null>(null);
  const langPickerRef = useRef<HTMLDivElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioIntervalRef = useRef<number | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const localAudioUrlsRef = useRef<Record<string, string>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const oneViewTimerRef = useRef<number | null>(null);
  const oneViewVideoRef = useRef<HTMLVideoElement | null>(null);
  const shieldAutoClearRef = useRef<number | null>(null);

  // WebRTC Refs
  const peerConnRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioElRef = useRef<HTMLAudioElement | null>(null);
  const appliedCandidatesRef = useRef<Set<string>>(new Set());
  const pendingIceCandidatesRef = useRef<CallCandidateRecord[]>([]);
  const remoteDescSetRef = useRef<boolean>(false);
  const handledAnswerRef = useRef<boolean>(false);

  // ------------------------------------------------------------------
  // AUDIO CONTEXT & CHIME UTILITIES
  // ------------------------------------------------------------------
  const ensureAudioContext = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Ignore AudioContext restriction
    }
  }, []);

  const playCallRingChime = useCallback(() => {
    try {
      ensureAudioContext();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.1, now + i * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.38);
      });
    } catch {
      // Ignore audio errors
    }
  }, [ensureAudioContext]);

  const stopVoicePlayback = useCallback(() => {
    setIsAudioPlaying(false);
    setAudioProgressPct(0);
    if (audioIntervalRef.current) {
      window.clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }
    if (htmlAudioRef.current) {
      try {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.currentTime = 0;
      } catch {
        // Ignore
      }
      htmlAudioRef.current = null;
    }
  }, []);

  const playSynthesizedVoiceSequence = useCallback(
    (seed: number, maxSec: number) => {
      try {
        ensureAudioContext();
        const ctx = audioCtxRef.current;
        if (!ctx) return;
        const syllableSets = [
          [220, 277.18, 246.94, 329.63, 293.66, 220],
          [196, 246.94, 293.66, 261.63, 329.63, 246.94],
          [261.63, 329.63, 392.0, 349.23, 293.66, 261.63],
        ];
        const notes = syllableSets[seed % syllableSets.length];
        const stepSec = 0.42;
        const totalSteps = Math.min(
          notes.length * 2,
          Math.ceil((maxSec * 1000) / (stepSec * 1000))
        );
        for (let i = 0; i < totalSteps; i += 1) {
          const freq = notes[i % notes.length] * (i % 4 === 3 ? 1.05 : 1);
          const startAt = ctx.currentTime + i * stepSec;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, startAt);
          osc.frequency.exponentialRampToValueAtTime(
            freq * 0.94,
            startAt + stepSec * 0.85
          );
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1150, startAt);
          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.linearRampToValueAtTime(0.14, startAt + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + stepSec * 0.9);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + stepSec);
        }
      } catch {
        // Ignore
      }
    },
    [ensureAudioContext]
  );

  // ------------------------------------------------------------------
  // FIRESTORE DIRECTORY, THREADS & REAL CALL SUBSCRIPTIONS
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!user) {
      setDirectoryUsers([]);
      setRealThreads([]);
      setIncomingCall(null);
      return;
    }

    syncChatDirectoryUser({
      uid: user.uid,
      displayName: user.displayName || profileName,
      photoURL: user.photoURL || '',
      isOnline: true,
    }).catch(() => {});

    const unsubDir = subscribeToChatDirectory(
      (users) => setDirectoryUsers(users),
      () => {}
    );
    const unsubThreads = subscribeToDirectThreads(
      user.uid,
      (threads) => setRealThreads(threads),
      () => {}
    );
    const unsubCalls = subscribeToUserCalls(
      user.uid,
      (calls) => {
        const recentCutoff = Date.now() - 120_000;
        const incoming = calls.find(
          (c) =>
            c.calleeUid === user.uid &&
            c.status === 'ringing' &&
            c.createdAtMs >= recentCutoff &&
            c.callId !== activeCallSessionId
        );
        setIncomingCall(incoming || null);
      },
      () => {}
    );

    const heartbeat = window.setInterval(() => {
      syncChatDirectoryUser({
        uid: user.uid,
        displayName: user.displayName || profileName,
        photoURL: user.photoURL || '',
        isOnline: true,
      }).catch(() => {});
    }, 60_000);

    return () => {
      window.clearInterval(heartbeat);
      unsubDir();
      unsubThreads();
      unsubCalls();
      syncChatDirectoryUser({
        uid: user.uid,
        displayName: user.displayName || profileName,
        photoURL: user.photoURL || '',
        isOnline: false,
      }).catch(() => {});
    };
  }, [user, profileName, activeCallSessionId]);

  useEffect(() => {
    if (incomingCall) {
      playCallRingChime();
    }
  }, [incomingCall, playCallRingChime]);

  useEffect(() => {
    if (!activeConv || activeConv.kind !== 'real') {
      setRealMessages([]);
      return;
    }
    const unsub = subscribeToDirectMessages(
      activeConv.id,
      (msgs) => setRealMessages(msgs),
      () => {}
    );
    return unsub;
  }, [activeConv]);

  // ------------------------------------------------------------------
  // WEBRTC CLEANUP & ANTI-CAPTURE LISTENERS
  // ------------------------------------------------------------------
  const cleanupWebRtc = useCallback(() => {
    if (peerConnRef.current) {
      try {
        peerConnRef.current.ontrack = null;
        peerConnRef.current.onicecandidate = null;
        peerConnRef.current.close();
      } catch {
        // Ignore
      }
      peerConnRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore
        }
      });
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    appliedCandidatesRef.current.clear();
    pendingIceCandidatesRef.current = [];
    remoteDescSetRef.current = false;
    handledAnswerRef.current = false;
    setHasRemoteVideoStream(false);
    setHasLocalVideoStream(false);
  }, []);

  const sessionConsumedVideoRef = useRef(0);
  useEffect(() => {
    sessionConsumedVideoRef.current = sessionConsumedVideoSec;
  }, [sessionConsumedVideoSec]);

  const flushConsumedVideoSeconds = useCallback(() => {
    const used = sessionConsumedVideoRef.current;
    if (used > 0) {
      onConsumeVideoSeconds?.(used);
      sessionConsumedVideoRef.current = 0;
      setSessionConsumedVideoSec(0);
    }
  }, [onConsumeVideoSeconds]);

  const endActiveCall = useCallback(
    async (notifyRemote = true) => {
      flushConsumedVideoSeconds();
      const sessionId = activeCallSessionId;
      if (notifyRemote && sessionId) {
        updateCallStatus({ callId: sessionId, status: 'ended' }).catch(() => {});
      }
      cleanupWebRtc();
      setActiveCallSessionId(null);
      setActiveCallMeta(null);
      setCallSeconds(0);
      setCaptureShieldCurtain(null);
      setDockTab(null);
      onShowToast('Call Ended');
    },
    [activeCallSessionId, cleanupWebRtc, flushConsumedVideoSeconds, onShowToast]
  );

  // Subscribe to active WebRTC call session & ICE candidates
  useEffect(() => {
    if (!activeCallSessionId || !myUid) return;

    const flushIce = async (pc: RTCPeerConnection) => {
      const queued = [...pendingIceCandidatesRef.current];
      pendingIceCandidatesRef.current = [];
      for (const c of queued) {
        if (appliedCandidatesRef.current.has(c.id)) continue;
        try {
          await pc.addIceCandidate(
            new RTCIceCandidate({
              candidate: c.candidate,
              sdpMid: c.sdpMid ?? undefined,
              sdpMLineIndex: c.sdpMLineIndex ?? undefined,
            })
          );
          appliedCandidatesRef.current.add(c.id);
        } catch {
          // Ignore invalid candidate
        }
      }
    };

    const unsubSession = subscribeToCallSession(activeCallSessionId, async (session) => {
      if (!session) return;

      if (session.status === 'rejected' || session.status === 'ended') {
        onShowToast(session.status === 'rejected' ? 'Call declined' : 'Call ended');
        cleanupWebRtc();
        setActiveCallSessionId(null);
        setActiveCallMeta(null);
        setCallSeconds(0);
        setCaptureShieldCurtain(null);
        setDockTab(null);
        return;
      }

      const pc = peerConnRef.current;
      if (
        pc &&
        session.callerUid === myUid &&
        session.status === 'accepted' &&
        session.answer &&
        !handledAnswerRef.current
      ) {
        handledAnswerRef.current = true;
        try {
          await pc.setRemoteDescription(
            new RTCSessionDescription({
              type: session.answer.type as RTCSdpType,
              sdp: session.answer.sdp,
            })
          );
          remoteDescSetRef.current = true;
          await flushIce(pc);
        } catch {
          // Ignore SDP race
        }
        setActiveCallMeta((prev) =>
          prev ? { ...prev, connected: true, statusText: '00:01 • MEEi Encrypted' } : prev
        );
      }
    });

    const unsubCandidates = subscribeToCallCandidates(
      activeCallSessionId,
      async (candidates) => {
        const pc = peerConnRef.current;
        if (!pc) return;
        for (const c of candidates) {
          if (c.senderUid === myUid || appliedCandidatesRef.current.has(c.id)) continue;
          if (!remoteDescSetRef.current) {
            pendingIceCandidatesRef.current.push(c);
            continue;
          }
          try {
            await pc.addIceCandidate(
              new RTCIceCandidate({
                candidate: c.candidate,
                sdpMid: c.sdpMid ?? undefined,
                sdpMLineIndex: c.sdpMLineIndex ?? undefined,
              })
            );
            appliedCandidatesRef.current.add(c.id);
          } catch {
            // Ignore ICE add error
          }
        }
      }
    );

    return () => {
      unsubSession();
      unsubCandidates();
    };
  }, [activeCallSessionId, myUid, cleanupWebRtc, onShowToast]);

  // Call Timer tick when connected (+ VIP 10m/day + top-up video quota meter)
  useEffect(() => {
    if (!activeCallMeta?.connected) return;
    const timer = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
      if (isCallVideoOn && isVipSubscribed) {
        setSessionConsumedVideoSec((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCallMeta?.connected, isCallVideoOn, isVipSubscribed]);

  useEffect(() => {
    if (
      activeCallMeta?.connected &&
      isCallVideoOn &&
      isVipSubscribed &&
      totalVideoLeftSec <= 0
    ) {
      flushConsumedVideoSeconds();
      setIsCallVideoOn(false);
      setShowVideoQuotaModal('out_of_minutes');
      onShowToast('Daily 10 mins complete — Buy 20 mins for ₹100 to continue video');
    }
  }, [
    activeCallMeta?.connected,
    isCallVideoOn,
    isVipSubscribed,
    totalVideoLeftSec,
    flushConsumedVideoSeconds,
    onShowToast,
  ]);

  useEffect(() => {
    if (initialBoxTab) {
      setActiveBoxTab(initialBoxTab);
      setScreen('home');
      onConsumedBoxTab?.();
    }
  }, [initialBoxTab, onConsumedBoxTab]);

  useEffect(() => {
    if (!initialDirectCreatorOpen) return;
    const creatorName = profileName || 'Creator';
    const firstShowcase = showcaseContacts[0];
    setActiveConv({
      kind: 'showcase',
      id: firstShowcase ? firstShowcase.id : 'creator_direct_inbox',
      shortName: creatorName.split(' ')[0],
      fullName: isVipSubscribed
        ? `${creatorName} · Main Inbox (VIP)`
        : `${creatorName} · Message`,
      avatar: profileAvatar || firstShowcase?.avatar || getFallbackAvatar(creatorName),
      videoFeed: firstShowcase?.videoFeed || profileAvatar || getFallbackAvatar(creatorName),
      online: true,
      lastTime: isVipSubscribed ? 'Main Inbox' : 'Direct',
    });
    setScreen('chat');
    setActiveDrawer('none');
    setDockTab(null);
    onConsumedDirectCreatorTrigger?.();
  }, [
    initialDirectCreatorOpen,
    profileName,
    profileAvatar,
    showcaseContacts,
    isVipSubscribed,
    onConsumedDirectCreatorTrigger,
  ]);

  // Anti-Screenshot & Anti-Screen-Recording Call Shield Listeners
  const triggerAntiCaptureCurtain = useCallback(
    (title: string, desc: string, autoClearMs?: number) => {
      if (!activeCallMeta) return;
      if (shieldAutoClearRef.current) {
        window.clearTimeout(shieldAutoClearRef.current);
      }
      setCaptureShieldCurtain({ title, desc });
      if (autoClearMs && autoClearMs > 0) {
        shieldAutoClearRef.current = window.setTimeout(() => {
          setCaptureShieldCurtain(null);
        }, autoClearMs);
      }
    },
    [activeCallMeta]
  );

  useEffect(() => {
    if (!activeCallMeta) return;
    const onVisibility = () => {
      if (document.hidden) {
        triggerAntiCaptureCurtain(
          'App switched / backgrounded during call',
          'Call media automatically masked while app is not in foreground to block screen recording & capture.'
        );
      }
    };
    const onBlur = () => {
      triggerAntiCaptureCurtain(
        'Window focus lost during active call',
        'Screen capture & recording protection engaged while focus is outside the call window.'
      );
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const isPrintScreen = e.key === 'PrintScreen';
      const isMacShot =
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        ['3', '4', '5', 's', 'S'].includes(e.key);
      if (isPrintScreen || isMacShot) {
        e.preventDefault();
        triggerAntiCaptureCurtain(
          'Screenshot blocked during active call',
          'Screen capture & recording blocked during active call. Call visuals are masked (FLAG_SECURE / anti-capture shield active).',
          4200
        );
        onShowToast('Screenshot blocked by Call Shield');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeCallMeta, triggerAntiCaptureCurtain, onShowToast]);

  // Attach MediaStreams to video/audio refs whenever streams or call overlay render
  useEffect(() => {
    if (localVideoElRef.current && localStreamRef.current) {
      localVideoElRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoElRef.current && remoteStreamRef.current) {
      remoteVideoElRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioElRef.current && remoteStreamRef.current) {
      remoteAudioElRef.current.srcObject = remoteStreamRef.current;
    }
  }, [activeCallMeta, hasRemoteVideoStream, hasLocalVideoStream, isCallVideoOn]);

  // Close language picker on outside click
  useEffect(() => {
    if (!showLangPicker) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        langPickerRef.current &&
        !langPickerRef.current.contains(e.target as Node)
      ) {
        setShowLangPicker(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showLangPicker]);

  // Story timer 4s auto-advance
  useEffect(() => {
    if (storyIndex === null) return;
    const timer = window.setTimeout(() => {
      if (storyIndex < showcaseContacts.length - 1) {
        setStoryIndex(storyIndex + 1);
      } else {
        setStoryIndex(null);
      }
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [storyIndex, showcaseContacts.length]);

  // Unread tracker
  useEffect(() => {
    onUnreadChange?.(incomingCall ? 1 : realThreads.length > 0 ? 0 : 2);
  }, [incomingCall, realThreads.length, onUnreadChange]);

  // ------------------------------------------------------------------
  // DERIVED CONVERSATION LIST & ACTIVE THREAD MESSAGES
  // ------------------------------------------------------------------
  const realPeersMap = useMemo(() => {
    const map = new Map<string, ChatDirectoryUserRecord>();
    directoryUsers.forEach((u) => {
      if (u.uid !== myUid) map.set(u.uid, u);
    });
    return map;
  }, [directoryUsers, myUid]);

  const realConversationItems = useMemo(() => {
    if (!myUid) return [];
    const items: Array<{
      kind: 'real';
      threadId: string;
      peerUid: string;
      shortName: string;
      fullName: string;
      avatar: string;
      online: boolean;
      lastTime: string;
      updatedAtMs: number;
      previewType: DirectThreadRecord['lastMessageType'];
      previewText: string;
      boxType: 'inbox' | 'request';
      initiatorUid?: string;
    }> = [];

    const coveredPeerUids = new Set<string>();

    realThreads.forEach((t) => {
      const idx0Me = t.participantUids[0] === myUid;
      const peerUid = idx0Me ? t.participantUids[1] : t.participantUids[0];
      if (!peerUid) return;
      coveredPeerUids.add(peerUid);
      const dirPeer = realPeersMap.get(peerUid);
      const rawName =
        dirPeer?.displayName ||
        (idx0Me ? t.participantNames[1] : t.participantNames[0]) ||
        'MEEi User';
      const rawAvatar =
        dirPeer?.photoURL ||
        (idx0Me ? t.participantAvatars[1] : t.participantAvatars[0]) ||
        getFallbackAvatar(rawName);
      const isIncomingRequest =
        t.boxType === 'request' &&
        Boolean(t.initiatorUid) &&
        t.initiatorUid !== myUid &&
        !followedUids.includes(peerUid);
      items.push({
        kind: 'real',
        threadId: t.threadId,
        peerUid,
        shortName: rawName.split(' ')[0],
        fullName: rawName,
        avatar: rawAvatar,
        online: dirPeer ? dirPeer.isOnline : true,
        lastTime: formatTimeLabel(t.updatedAtMs),
        updatedAtMs: t.updatedAtMs,
        previewType: t.lastMessageType,
        previewText: t.lastMessageText || 'Tap to message',
        boxType: isIncomingRequest ? 'request' : 'inbox',
        initiatorUid: t.initiatorUid,
      });
    });

    // Also include signed-in directory users you haven't messaged yet
    realPeersMap.forEach((peer) => {
      if (coveredPeerUids.has(peer.uid)) return;
      items.push({
        kind: 'real',
        threadId: getDirectThreadId(myUid, peer.uid),
        peerUid: peer.uid,
        shortName: peer.displayName.split(' ')[0],
        fullName: peer.displayName,
        avatar: peer.photoURL || getFallbackAvatar(peer.displayName),
        online: peer.isOnline,
        lastTime: peer.isOnline ? 'Online' : 'Offline',
        updatedAtMs: peer.updatedAtMs,
        previewType: 'text',
        previewText: 'Real MEEi User · Tap to chat or call',
        boxType: 'inbox',
      });
    });

    return items.sort((a, b) => Number(b.online) - Number(a.online) || b.updatedAtMs - a.updatedAtMs);
  }, [myUid, realThreads, realPeersMap, followedUids]);

  const activeUnifiedMessages: UnifiedMessage[] = useMemo(() => {
    if (!activeConv) return [];
    if (activeConv.kind === 'real') {
      return realMessages.map((m) => ({
        id: m.id,
        type: m.type,
        sender: m.senderUid === myUid ? 'me' : 'them',
        senderName: m.senderName,
        text: m.text,
        emoji: m.emoji,
        duration: m.duration,
        seconds: m.seconds,
        seed: m.createdAtMs % 3,
        transcript: m.audioDataUrl
          ? 'Tap once to play recorded voice audio'
          : 'Tap once to select & play voice note',
        bars: m.bars,
        audioDataUrl: m.audioDataUrl,
        kind: m.kind,
        fileName: m.fileName,
        meta: m.meta,
        mediaUrl: m.mediaDataUrl,
        simDurationSec: m.simDurationSec,
        oneView: m.oneView,
        viewed: Boolean(myUid && m.viewedBy?.includes(myUid)),
        deleted: m.deleted,
        time: formatTimeLabel(m.createdAtMs),
      }));
    }
    const found = showcaseContacts.find((c) => c.id === activeConv.id);
    if (!found) return [];
    return found.messages.map((m) => ({
      id: m.id,
      type: m.type,
      sender: m.sender,
      text: m.text,
      emoji: m.emoji,
      duration: m.duration,
      seconds: m.seconds,
      seed: m.seed,
      transcript: m.transcript,
      bars: m.bars,
      audioDataUrl: m.audioDataUrl,
      kind: m.kind,
      fileName: m.fileName,
      meta: m.meta,
      mediaUrl: m.mediaUrl,
      simDurationSec: m.simDurationSec,
      oneView: m.oneView,
      viewed: m.viewed,
      deleted: m.deleted,
      time: m.time,
    }));
  }, [activeConv, realMessages, myUid, showcaseContacts]);

  useEffect(() => {
    if (screen === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [screen, activeUnifiedMessages.length, isShowcaseTyping]);

  // ------------------------------------------------------------------
  // SIGN-IN & OPEN CONVERSATION HANDLERS
  // ------------------------------------------------------------------
  const handleQuickGmailSignIn = async () => {
    setIsSigningIn(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user) {
        await syncUserProfile({
          uid: res.user.uid,
          displayName: res.user.displayName,
          email: res.user.email,
          photoURL: res.user.photoURL,
        });
        await syncChatDirectoryUser({
          uid: res.user.uid,
          displayName: res.user.displayName,
          photoURL: res.user.photoURL,
          isOnline: true,
        });
        onShowToast('Connected to MEEi Direct Messenger');
      }
    } catch {
      onShowToast('Gmail sign-in cancelled');
    } finally {
      setIsSigningIn(false);
    }
  };

  const openRealPeerChat = async (peer: {
    peerUid: string;
    fullName: string;
    shortName: string;
    avatar: string;
    online: boolean;
    lastTime: string;
  }) => {
    if (!user) {
      onShowToast('Sign in with Gmail to message real users');
      return;
    }
    try {
      const threadId = await ensureDirectThread({
        currentUser: { uid: user.uid, displayName: myName, photoURL: myAvatar },
        peerUser: {
          uid: peer.peerUid,
          displayName: peer.fullName,
          photoURL: peer.avatar,
        },
      });
      setActiveConv({
        kind: 'real',
        id: threadId,
        peerUid: peer.peerUid,
        shortName: peer.shortName,
        fullName: peer.fullName,
        avatar: peer.avatar,
        videoFeed: peer.avatar,
        online: peer.online,
        lastTime: peer.lastTime,
      });
      setActiveDrawer('none');
      setDockTab(null);
      setScreen('chat');
    } catch {
      onShowToast('Unable to open chat right now');
    }
  };

  const openShowcaseChat = (contact: ShowcaseContact) => {
    setActiveConv({
      kind: 'showcase',
      id: contact.id,
      shortName: contact.shortName,
      fullName: contact.fullName,
      avatar: contact.avatar,
      videoFeed: contact.videoFeed,
      online: contact.online,
      lastTime: contact.lastTime,
    });
    setActiveDrawer('none');
    setDockTab(null);
    setScreen('chat');
  };

  // ------------------------------------------------------------------
  // SEND TEXT, BIG EMOJI, VOICE NOTE, & ATTACHMENTS
  // ------------------------------------------------------------------
  const appendShowcaseMessage = useCallback(
    (contactId: string, msg: ShowcaseMessageItem) => {
      setShowcaseContacts((prev) =>
        prev.map((c) =>
          c.id === contactId
            ? { ...c, lastTime: 'Just Now', messages: [...c.messages, msg] }
            : c
        )
      );
    },
    []
  );

  const handleSendTextOrEmoji = async (rawText?: string) => {
    const text = (rawText ?? messageInput).trim();
    if (!text || !activeConv) return;
    setMessageInput('');
    setActiveDrawer('none');
    setDockTab(null);

    if (isPureEmojiMessage(text)) {
      await handleSendBigEmoji(text);
      return;
    }

    if (activeConv.kind === 'real' && user) {
      try {
        await sendDirectMessage({
          threadId: activeConv.id,
          senderUid: user.uid,
          senderName: myName,
          type: 'text',
          text,
        });
      } catch {
        onShowToast('Message failed to send');
      }
      return;
    }

    appendShowcaseMessage(activeConv.id, {
      id: `txt_${Date.now()}`,
      type: 'text',
      sender: 'me',
      text,
      time: 'Just Now',
    });

    setIsShowcaseTyping(true);
    const targetId = activeConv.id;
    window.setTimeout(() => {
      setIsShowcaseTyping(false);
      const replies = [
        "That sounds awesome! Let's lock it in ✨",
        '¡Me encanta! Nos vemos pronto en MEEi 🙌',
        'Totally agree, love how smooth this chat is!',
        'Sounds great! Talk soon ☕',
      ];
      appendShowcaseMessage(targetId, {
        id: `rep_${Date.now()}`,
        type: 'text',
        sender: 'them',
        text: replies[Math.floor(Math.random() * replies.length)],
        time: 'Just Now',
      });
    }, 1050);
  };

  const handleSendBigEmoji = async (emoji: string) => {
    if (!activeConv) return;
    setActiveDrawer('none');
    setDockTab(null);

    if (activeConv.kind === 'real' && user) {
      try {
        await sendDirectMessage({
          threadId: activeConv.id,
          senderUid: user.uid,
          senderName: myName,
          type: 'big-emoji',
          emoji,
        });
      } catch {
        onShowToast('Could not send sticker');
      }
      return;
    }

    appendShowcaseMessage(activeConv.id, {
      id: `em_${Date.now()}`,
      type: 'big-emoji',
      sender: 'me',
      emoji,
      time: 'Just Now',
    });
  };

  // Voice Note Recording & Playback
  const startVoiceRecording = async () => {
    if (isRecordingVoice || !activeConv) return;
    stopVoicePlayback();
    setActiveDrawer('none');
    setDockTab(null);
    setIsRecordingVoice(true);
    setRecordSeconds(1);
    recordedChunksRef.current = [];

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        rec.start();
        mediaRecorderRef.current = rec;
      }
    } catch {
      mediaRecorderRef.current = null;
    }

    recordTimerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
  };

  const stopRecorderTracks = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setIsRecordingVoice(false);
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stream.getTracks().forEach((t) => t.stop());
        rec.stop();
      } catch {
        // Ignore
      }
    }
  }, []);

  const cancelVoiceRecording = () => {
    stopRecorderTracks();
    recordedChunksRef.current = [];
    onShowToast('Voice note discarded');
  };

  const sendRecordedVoiceMessage = async () => {
    if (!activeConv) return;
    const durSecs = Math.max(1, recordSeconds);
    const mins = Math.floor(durSecs / 60);
    const secs = String(durSecs % 60).padStart(2, '0');
    const formattedDuration = `${mins}:${secs}`;
    const randomBars = Array.from({ length: 18 }, () =>
      Math.floor(28 + Math.random() * 72)
    );

    const finishWithBlob = async (blob: Blob | null) => {
      let audioDataUrl: string | undefined;
      let localUrl: string | undefined;
      if (blob && blob.size > 0) {
        localUrl = URL.createObjectURL(blob);
        try {
          const encoded = await blobToDataUrl(blob);
          if (encoded.length <= 245000) audioDataUrl = encoded;
        } catch {
          // Fallback to waveform without inline bytes if oversized
        }
      }

      if (activeConv.kind === 'real' && user) {
        try {
          await sendDirectMessage({
            threadId: activeConv.id,
            senderUid: user.uid,
            senderName: myName,
            type: 'voice',
            duration: formattedDuration,
            seconds: durSecs,
            bars: randomBars,
            audioDataUrl,
          });
          onShowToast('Voice message sent');
        } catch {
          onShowToast('Voice message failed');
        }
        return;
      }

      const msgId = `vm_${Date.now()}`;
      if (localUrl) localAudioUrlsRef.current[msgId] = localUrl;
      appendShowcaseMessage(activeConv.id, {
        id: msgId,
        type: 'voice',
        sender: 'me',
        duration: formattedDuration,
        seconds: durSecs,
        seed: Math.floor(Math.random() * 10) + 1,
        transcript: 'Tap once to select & play voice note',
        bars: randomBars,
        audioDataUrl,
        time: 'Just Now',
      });
      onShowToast('Voice message sent');
    };

    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => {
        const blob =
          recordedChunksRef.current.length > 0
            ? new Blob(recordedChunksRef.current, { type: 'audio/webm' })
            : null;
        finishWithBlob(blob);
      };
      stopRecorderTracks();
    } else {
      const blob =
        recordedChunksRef.current.length > 0
          ? new Blob(recordedChunksRef.current, { type: 'audio/webm' })
          : null;
      stopRecorderTracks();
      await finishWithBlob(blob);
    }
  };

  const togglePlayVoiceMsg = (msg: UnifiedMessage) => {
    if (selectedVoiceId === msg.id && isAudioPlaying) {
      stopVoicePlayback();
      return;
    }
    stopVoicePlayback();
    setSelectedVoiceId(msg.id);
    setIsAudioPlaying(true);
    setAudioProgressPct(6);

    const durationMs = Math.max(2000, (msg.seconds || 5) * 1000);
    const startMs = Date.now();
    const playableSrc = msg.audioDataUrl || localAudioUrlsRef.current[msg.id];

    if (playableSrc) {
      try {
        const audio = new Audio(playableSrc);
        audio.onended = () => stopVoicePlayback();
        audio.play().catch(() => {});
        htmlAudioRef.current = audio;
      } catch {
        playSynthesizedVoiceSequence(msg.seed || 1, Math.min(msg.seconds || 5, 6));
      }
    } else {
      playSynthesizedVoiceSequence(msg.seed || 1, Math.min(msg.seconds || 5, 6));
    }

    audioIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startMs;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setAudioProgressPct(pct);
      if (elapsed >= durationMs) {
        stopVoicePlayback();
      }
    }, 80);
  };

  // Attachments & 1x One View
  const sendAttachment = async (payload: {
    kind: AttachmentKind;
    fileName: string;
    meta: string;
    mediaUrl?: string;
    simDurationSec?: number;
  }) => {
    if (!activeConv) return;
    setActiveDrawer('none');
    setDockTab(null);

    if (activeConv.kind === 'real' && user) {
      try {
        await sendDirectMessage({
          threadId: activeConv.id,
          senderUid: user.uid,
          senderName: myName,
          type: 'attachment',
          kind: payload.kind,
          fileName: payload.fileName,
          meta: payload.meta,
          mediaDataUrl: payload.mediaUrl,
          simDurationSec: payload.simDurationSec || 5,
          oneView: isOneViewEnabled,
        });
        onShowToast(
          isOneViewEnabled
            ? `Sent 1x One View ${payload.kind.toUpperCase()}`
            : `Sent ${payload.kind.toUpperCase()}`
        );
      } catch {
        onShowToast('Attachment failed to send');
      }
      return;
    }

    appendShowcaseMessage(activeConv.id, {
      id: `att_${Date.now()}`,
      type: 'attachment',
      sender: 'me',
      kind: payload.kind,
      fileName: payload.fileName,
      meta: payload.meta,
      mediaUrl: payload.mediaUrl,
      simDurationSec: payload.simDurationSec || 5,
      oneView: isOneViewEnabled,
      viewed: false,
      deleted: false,
      time: 'Just Now',
    });
    onShowToast(
      isOneViewEnabled
        ? `Sent 1x One View ${payload.kind.toUpperCase()}`
        : `Sent ${payload.kind.toUpperCase()}`
    );
  };

  const handleDeviceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const mime = file.type || '';
    const lower = file.name.toLowerCase();
    let kind: AttachmentKind = 'file';
    let mediaUrl: string | undefined;

    if (mime.startsWith('video/') || /\.(mp4|mov|webm)$/.test(lower)) {
      kind = 'video';
      if (activeConv?.kind === 'showcase') {
        mediaUrl = URL.createObjectURL(file);
      }
    } else if (lower.endsWith('.gif') || mime === 'image/gif') {
      kind = 'gif';
      mediaUrl = await compressImageToDataUrl(file, 480).catch(() => undefined);
    } else if (lower.endsWith('.png') || mime === 'image/png') {
      kind = 'png';
      mediaUrl = await compressImageToDataUrl(file, 480).catch(() => undefined);
    } else if (mime.startsWith('image/')) {
      kind = 'photo';
      mediaUrl = await compressImageToDataUrl(file, 480).catch(() => undefined);
    } else if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
      kind = 'pdf';
    }

    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    await sendAttachment({
      kind,
      fileName: file.name,
      meta: `${sizeMb} MB`,
      mediaUrl,
    });
  };

  const markOneViewConsumed = useCallback(
    async (msg: UnifiedMessage, isVideo: boolean) => {
      if (!activeConv) return;
      if (activeConv.kind === 'real' && user) {
        consumeOneViewMessage({
          threadId: activeConv.id,
          messageId: msg.id,
          viewerUid: user.uid,
          isVideo,
        }).catch(() => {});
      } else {
        setShowcaseContacts((prev) =>
          prev.map((c) =>
            c.id === activeConv.id
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === msg.id
                      ? {
                          ...m,
                          viewed: true,
                          deleted: isVideo ? true : m.deleted,
                          mediaUrl: isVideo ? undefined : m.mediaUrl,
                        }
                      : m
                  ),
                }
              : c
          )
        );
      }
    },
    [activeConv, user]
  );

  const openOneViewModal = (msg: UnifiedMessage) => {
    if (oneViewTimerRef.current) window.clearInterval(oneViewTimerRef.current);
    setOneViewModalMsg(msg);
    setSimVideoPct(0);

    if (msg.viewed || msg.deleted) {
      setOneViewExpired(true);
      setOneViewRemainingSec(0);
      return;
    }

    setOneViewExpired(false);
    const totalSec = msg.kind === 'video' ? msg.simDurationSec || 5 : 5;
    setOneViewRemainingSec(totalSec);

    if (msg.kind === 'video' && !msg.mediaUrl) {
      let elapsed = 0;
      oneViewTimerRef.current = window.setInterval(() => {
        elapsed += 0.25;
        const pct = Math.min(100, (elapsed / totalSec) * 100);
        setSimVideoPct(pct);
        setOneViewRemainingSec(Math.max(0, Math.ceil(totalSec - elapsed)));
        if (elapsed >= totalSec) {
          if (oneViewTimerRef.current) window.clearInterval(oneViewTimerRef.current);
          setOneViewExpired(true);
          markOneViewConsumed(msg, true);
          onShowToast('1x Video finished & auto-deleted');
        }
      }, 250);
    } else if (msg.kind !== 'video') {
      let left = 5;
      oneViewTimerRef.current = window.setInterval(() => {
        left -= 1;
        setOneViewRemainingSec(Math.max(0, left));
        if (left <= 0) {
          if (oneViewTimerRef.current) window.clearInterval(oneViewTimerRef.current);
          setOneViewExpired(true);
          markOneViewConsumed(msg, false);
        }
      }, 1000);
    }
  };

  const closeOneViewModal = () => {
    if (oneViewTimerRef.current) {
      window.clearInterval(oneViewTimerRef.current);
      oneViewTimerRef.current = null;
    }
    if (oneViewModalMsg && !oneViewModalMsg.viewed && !oneViewExpired) {
      markOneViewConsumed(oneViewModalMsg, oneViewModalMsg.kind === 'video');
    }
    if (oneViewVideoRef.current) {
      oneViewVideoRef.current.pause();
    }
    setOneViewModalMsg(null);
  };

  // ------------------------------------------------------------------
  // REAL WEBRTC + SHOWCASE CALL INITIATION & ACCEPTANCE
  // ------------------------------------------------------------------
  const acquireMediaSafe = async (wantVideo: boolean): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
    const hdAudio: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: hdAudio,
        video: wantVideo
          ? {
              facingMode: 'user',
              width: { ideal: 1920, min: 1280 },
              height: { ideal: 1080, min: 720 },
              frameRate: { ideal: 30, min: 24 },
            }
          : false,
      });
      return stream;
    } catch {
      if (wantVideo) {
        try {
          return await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true,
          });
        } catch {
          try {
            return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          } catch {
            return null;
          }
        }
      }
      return null;
    }
  };

  const startOutboundCall = async (type: CallType) => {
    if (!activeConv) return;
    if (type === 'video') {
      if (!isVipSubscribed) {
        setShowVideoQuotaModal('need_vip');
        return;
      }
      if (totalVideoLeftSec <= 0) {
        setShowVideoQuotaModal('out_of_minutes');
        return;
      }
    }
    stopVoicePlayback();
    setCaptureShieldCurtain(null);
    setDockTab(type);
    setActiveDrawer('none');
    setIsCallMuted(false);
    setIsCallVideoOn(type === 'video');
    setCallSeconds(0);
    playCallRingChime();

    // Real WebRTC P2P Call via Firestore signaling
    if (activeConv.kind === 'real' && activeConv.peerUid && user) {
      setActiveCallMeta({
        isReal: true,
        peerName: activeConv.fullName,
        peerAvatar: activeConv.avatar,
        callType: type,
        statusText: 'Connecting encrypted WebRTC...',
        connected: false,
      });

      const localStream = await acquireMediaSafe(type === 'video');
      localStreamRef.current = localStream;
      setHasLocalVideoStream(Boolean(localStream && localStream.getVideoTracks().length > 0));

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnRef.current = pc;
      remoteStreamRef.current = new MediaStream();

      if (localStream) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
      } else {
        // Ensure SDP has audio/video m-lines even without local mic/cam hardware
        pc.addTransceiver('audio', { direction: 'recvonly' });
        if (type === 'video') {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      pc.ontrack = (event) => {
        if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
        event.streams[0]?.getTracks().forEach((t) => {
          remoteStreamRef.current?.addTrack(t);
        });
        if (!event.streams[0]) {
          remoteStreamRef.current.addTrack(event.track);
        }
        if (event.track.kind === 'video') {
          setHasRemoteVideoStream(true);
        }
      };

      const pendingLocalIce: RTCIceCandidate[] = [];
      let createdId = '';

      pc.onicecandidate = (event) => {
        if (!event.candidate || !event.candidate.candidate) return;
        if (createdId) {
          addCallIceCandidate({
            callId: createdId,
            senderUid: user.uid,
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
          }).catch(() => {});
        } else {
          pendingLocalIce.push(event.candidate);
        }
      };

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        createdId = await createCallSession({
          threadId: activeConv.id,
          callerUid: user.uid,
          callerName: myName,
          callerAvatar: myAvatar,
          calleeUid: activeConv.peerUid,
          calleeName: activeConv.fullName,
          calleeAvatar: activeConv.avatar,
          callType: type,
          offer: {
            type: offer.type || 'offer',
            sdp: offer.sdp || '',
          },
        });
        setActiveCallSessionId(createdId);
        setActiveCallMeta((prev) =>
          prev ? { ...prev, statusText: 'Ringing peer...' } : prev
        );

        for (const cand of pendingLocalIce) {
          addCallIceCandidate({
            callId: createdId,
            senderUid: user.uid,
            candidate: cand.candidate,
            sdpMid: cand.sdpMid,
            sdpMLineIndex: cand.sdpMLineIndex,
          }).catch(() => {});
        }
      } catch {
        onShowToast('Unable to start WebRTC call');
        cleanupWebRtc();
        setActiveCallMeta(null);
        setDockTab(null);
      }
      return;
    }

    // Showcase Contact Call (interactive audio/video & Anti-Capture demo)
    setActiveCallMeta({
      isReal: false,
      peerName: activeConv.fullName,
      peerAvatar: activeConv.avatar,
      callType: type,
      statusText: 'Ringing...',
      connected: false,
    });

    const previewStream = await acquireMediaSafe(type === 'video');
    localStreamRef.current = previewStream;
    setHasLocalVideoStream(Boolean(previewStream && previewStream.getVideoTracks().length > 0));

    window.setTimeout(() => {
      setActiveCallMeta((prev) =>
        prev && !prev.isReal
          ? { ...prev, connected: true, statusText: '00:01 • Connected' }
          : prev
      );
    }, 1300);
  };

  const acceptIncomingCall = async () => {
    if (!incomingCall || !user || !incomingCall.offer) return;
    const call = incomingCall;
    const offerPayload = incomingCall.offer;
    setIncomingCall(null);
    stopVoicePlayback();
    setCaptureShieldCurtain(null);
    setIsCallMuted(false);
    setIsCallVideoOn(call.callType === 'video');
    setCallSeconds(0);

    setActiveCallMeta({
      isReal: true,
      peerName: call.callerName,
      peerAvatar: call.callerAvatar || getFallbackAvatar(call.callerName),
      callType: call.callType,
      statusText: 'Joining encrypted call...',
      connected: false,
    });
    setActiveCallSessionId(call.callId);

    const localStream = await acquireMediaSafe(call.callType === 'video');
    localStreamRef.current = localStream;
    setHasLocalVideoStream(Boolean(localStream && localStream.getVideoTracks().length > 0));

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peerConnRef.current = pc;
    remoteStreamRef.current = new MediaStream();

    if (localStream) {
      localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
    }

    pc.ontrack = (event) => {
      if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
      event.streams[0]?.getTracks().forEach((t) => {
        remoteStreamRef.current?.addTrack(t);
      });
      if (!event.streams[0]) {
        remoteStreamRef.current.addTrack(event.track);
      }
      if (event.track.kind === 'video') {
        setHasRemoteVideoStream(true);
      }
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate || !event.candidate.candidate) return;
      addCallIceCandidate({
        callId: call.callId,
        senderUid: user.uid,
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      }).catch(() => {});
    };

    try {
      await pc.setRemoteDescription(
        new RTCSessionDescription({
          type: offerPayload.type as RTCSdpType,
          sdp: offerPayload.sdp,
        })
      );
      remoteDescSetRef.current = true;

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await acceptCallSession({
        callId: call.callId,
        answer: { type: answer.type || 'answer', sdp: answer.sdp || '' },
      });

      setActiveCallMeta((prev) =>
        prev ? { ...prev, connected: true, statusText: '00:01 • MEEi Encrypted' } : prev
      );
    } catch {
      onShowToast('Failed to answer WebRTC call');
      await updateCallStatus({ callId: call.callId, status: 'ended' }).catch(() => {});
      cleanupWebRtc();
      setActiveCallSessionId(null);
      setActiveCallMeta(null);
    }
  };

  const declineIncomingCall = async () => {
    if (!incomingCall) return;
    const callId = incomingCall.callId;
    setIncomingCall(null);
    await updateCallStatus({ callId, status: 'rejected' }).catch(() => {});
    onShowToast('Call declined');
  };

  const toggleCallMute = () => {
    const next = !isCallMuted;
    setIsCallMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    onShowToast(next ? 'Microphone Muted' : 'Microphone Active');
  };

  const toggleCallVideo = () => {
    const next = !isCallVideoOn;
    setIsCallVideoOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    if (activeCallSessionId) {
      updateCallStatus({
        callId: activeCallSessionId,
        callType: next ? 'video' : 'voice',
      }).catch(() => {});
    }
    onShowToast(next ? 'Switched to Video Call' : 'Switched to Voice Call');
  };

  // ------------------------------------------------------------------
  // TRANSLATION & DOCK NAVIGATION HELPERS
  // ------------------------------------------------------------------
  const handleToggleTranslation = (msg: UnifiedMessage) => {
    if (msg.type !== 'text' || !msg.text) return;
    const cur = translatedMsgMap[msg.id];
    if (cur && cur.lang === targetLang) {
      setTranslatedMsgMap((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
    } else {
      const converted = translateChatText(msg.text, targetLang);
      setTranslatedMsgMap((prev) => ({
        ...prev,
        [msg.id]: { lang: targetLang, text: converted },
      }));
    }
  };

  const handleSelectLanguage = (code: string) => {
    setTargetLang(code);
    setShowLangPicker(false);
    setTranslatedMsgMap((prev) => {
      const next: Record<string, { lang: string; text: string }> = {};
      Object.keys(prev).forEach((msgId) => {
        const msg = activeUnifiedMessages.find((m) => m.id === msgId);
        if (msg?.text) {
          next[msgId] = { lang: code, text: translateChatText(msg.text, code) };
        }
      });
      return next;
    });
    const info = CHAT_LANGUAGES[code];
    if (info) onShowToast(`Translate language: ${info.flag} ${info.name}`);
  };

  const toggleDockKeyboard = () => {
    const opening = activeDrawer !== 'keyboard';
    setActiveDrawer(opening ? 'keyboard' : 'none');
    setDockTab(opening ? 'keyboard' : null);
    if (opening) composerInputRef.current?.focus();
  };

  const openEmojiMode = (mode: 'small' | 'big') => {
    const targetDock: DockTabKey = mode === 'big' ? 'bade' : 'chote';
    const alreadyOpenSame = activeDrawer === 'emoji' && emojiMode === mode;
    if (alreadyOpenSame) {
      setActiveDrawer('none');
      setDockTab(null);
    } else {
      setEmojiMode(mode);
      setActiveDrawer('emoji');
      setDockTab(targetDock);
    }
  };

  const dockTabIndex = useMemo(() => {
    const order: Array<Exclude<DockTabKey, null>> = [
      'keyboard',
      'chote',
      'bade',
      'voice',
      'video',
    ];
    return dockTab ? order.indexOf(dockTab) : -1;
  }, [dockTab]);

  const filteredLanguageEntries = useMemo(() => {
    const q = langSearchQuery.trim().toLowerCase();
    return Object.entries(CHAT_LANGUAGES).filter(([code, info]) => {
      if (!q) return true;
      return (
        info.name.toLowerCase().includes(q) ||
        info.native.toLowerCase().includes(q) ||
        info.region.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
    });
  }, [langSearchQuery]);

  // Filtered Conversation Lists
  const filteredRealPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return realConversationItems.filter((item) => {
      if (item.boxType !== 'inbox') return false;
      const matchesSearch =
        !q ||
        item.fullName.toLowerCase().includes(q) ||
        item.previewText.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterTag === 'online') return item.online;
      if (filterTag === 'voice') return item.previewType === 'voice';
      return true;
    });
  }, [realConversationItems, searchQuery, filterTag]);

  const realRequestPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return realConversationItems.filter((item) => {
      if (item.boxType !== 'request') return false;
      return (
        !q ||
        item.fullName.toLowerCase().includes(q) ||
        item.previewText.toLowerCase().includes(q)
      );
    });
  }, [realConversationItems, searchQuery]);

  const localInboxEntries = useMemo(
    () => localDirectMessages.filter((m) => m.boxType === 'inbox'),
    [localDirectMessages]
  );

  const localRequestEntries = useMemo(
    () => localDirectMessages.filter((m) => m.boxType === 'request'),
    [localDirectMessages]
  );

  const combinedSystemNotices = useMemo(() => {
    const firestoreItems = systemNotifications.map((n) => ({
      id: n.notifId,
      category: n.category,
      title: n.title,
      body: n.body,
      timeLabel: formatTimeLabel(n.createdAtMs),
      read: n.read,
      createdAtMs: n.createdAtMs,
    }));
    const localItems = localSystemAlerts.map((n, idx) => ({
      id: n.id,
      category: n.category,
      title: n.title,
      body: n.body,
      timeLabel: n.timeLabel,
      read: n.read,
      createdAtMs: Date.now() - idx * 60_000,
    }));
    return [...firestoreItems, ...localItems];
  }, [systemNotifications, localSystemAlerts]);

  const requestCount = realRequestPeers.length + localRequestEntries.length;
  const unreadSystemCount = combinedSystemNotices.filter((n) => !n.read).length;

  const filteredShowcaseContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return showcaseContacts.filter((c) => {
      const last = c.messages[c.messages.length - 1];
      const preview =
        last?.type === 'voice'
          ? 'Voice message'
          : last?.type === 'big-emoji'
          ? last.emoji || ''
          : last?.text || '';
      const matchesSearch =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterTag === 'online') return c.online;
      if (filterTag === 'voice') return c.messages.some((m) => m.type === 'voice');
      return true;
    });
  }, [showcaseContacts, searchQuery, filterTag]);

  const formattedCallTimer = useMemo(() => {
    if (!activeCallMeta?.connected) return activeCallMeta?.statusText || 'Ringing...';
    const m = String(Math.floor(callSeconds / 60)).padStart(2, '0');
    const s = String(callSeconds % 60).padStart(2, '0');
    return `${m}:${s} • ${activeCallMeta.isReal ? 'WebRTC Encrypted' : 'MEEi Encrypted'}`;
  }, [activeCallMeta, callSeconds]);

  const handleAddCustomShowcaseContact = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customPeerName.trim();
    const cleanMsg = customPeerMsg.trim();
    if (!cleanName || !cleanMsg) return;

    const newContact: ShowcaseContact = {
      id: `showcase_${Date.now()}`,
      shortName: cleanName.split(' ')[0],
      fullName: cleanName,
      avatar: getFallbackAvatar(cleanName),
      videoFeed: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=85',
      storyImg: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80',
      storyCaption: 'Connected via MEEi 👋',
      storyTime: 'Just Now',
      online: true,
      lastTime: 'Just Now',
      messages: [
        {
          id: `init_${Date.now()}`,
          type: 'text',
          sender: 'them',
          text: cleanMsg,
          time: 'Just Now',
        },
      ],
    };

    setShowcaseContacts((prev) => [newContact, ...prev]);
    setCustomPeerName('');
    setCustomPeerMsg('');
    setShowAddModal(false);
    openShowcaseChat(newContact);
    onShowToast(`Added ${cleanName}`);
  };

  const currentLangInfo = CHAT_LANGUAGES[targetLang] || CHAT_LANGUAGES.hi;

  return (
    <div
      className={`relative flex-1 min-h-0 flex flex-col overflow-hidden select-none ${
        isDarkAppTheme ? 'bg-[#08080a] text-white' : 'bg-white text-slate-900'
      }`}
    >
      {/* Hidden device file input */}
      <input
        ref={deviceFileInputRef}
        type="file"
        accept="image/*,video/*,application/pdf,.pdf,.zip,.doc,.docx,.txt,.png,.gif,.jpg,.jpeg,.mp4,.mov,.webm"
        className="hidden"
        onChange={handleDeviceFileChange}
      />

      {/* Hidden audio element for remote WebRTC audio tracks */}
      <audio ref={remoteAudioElRef} autoPlay playsInline className="hidden" />

      {/* ================================================================= */}
      {/* SCREEN 1: HOME / CONVERSATIONS & LIVE DIRECTORY                   */}
      {/* ================================================================= */}
      <div
        className={`absolute inset-0 flex flex-col transition-all duration-300 ${
          screen === 'chat'
            ? '-translate-x-8 opacity-45 pointer-events-none'
            : 'translate-x-0 opacity-100'
        }`}
      >
        {/* Pastel Mesh Gradient Header */}
        <div className="pastel-mesh-header pt-10 pb-5 px-4 rounded-b-[32px] shadow-lg shrink-0 relative z-10">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-white/85 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search MEEi chats..."
                className="w-full bg-[#6e7385]/45 hover:bg-[#6e7385]/55 focus:bg-[#6e7385]/70 backdrop-blur-md text-white placeholder-white/80 text-[12px] pl-8 pr-3 py-1.5 rounded-full outline-none border border-white/15 transition-all"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsDarkAppTheme((d) => !d)}
              title="Toggle Dark OLED / Light UI"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-all"
            >
              <SunMoon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowQuickFilter((f) => !f)}
              title="Filter Conversations"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-all"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  showQuickFilter ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {showQuickFilter && (
            <div className="flex items-center gap-1.5 mb-3 overflow-x-auto no-scrollbar">
              {(['all', 'online', 'voice'] as FilterTag[]).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setFilterTag(tag)}
                  className={`px-3 py-1 rounded-full text-[10.5px] font-semibold transition-all ${
                    filterTag === tag
                      ? 'bg-black/75 text-white'
                      : 'bg-white/25 text-white hover:bg-white/35'
                  }`}
                >
                  {tag === 'all'
                    ? 'All Chats'
                    : tag === 'online'
                    ? 'Online'
                    : 'Voice Notes'}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-end justify-between gap-2 mb-3.5">
            <h2 className="text-[26px] font-bold text-white leading-[1.06] tracking-[-0.025em]">
              Let&apos;s Stay
              <br />
              Connected
            </h2>

            <div className="flex flex-col items-end gap-1 shrink-0">
              {isVipSubscribed && (
                <span className="golden-shine-btn px-2 py-0.5 rounded-full text-[9px] font-extrabold inline-flex items-center gap-1 shadow">
                  <Crown className="w-2.5 h-2.5" />
                  <span>VIP SHINE</span>
                </span>
              )}
              {!user ? (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleQuickGmailSignIn}
                  className="px-2.5 py-1.5 rounded-full bg-black/65 hover:bg-black/80 text-[#e5f362] border border-[#e5f362]/40 text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition-all"
                >
                  <LogIn className="w-3 h-3" />
                  <span>{isSigningIn ? 'Signing in...' : 'Gmail Sign in'}</span>
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-black/45 border border-emerald-400/35 text-[9.5px] font-semibold text-emerald-200 inline-flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Live DM ({realConversationItems.length})</span>
                </span>
              )}
            </div>
          </div>

          {/* Stories & Add Button Row */}
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex flex-col items-center gap-1 shrink-0 group"
            >
              <div className="w-[52px] h-[52px] rounded-full bg-[#777b8e]/45 group-hover:bg-[#777b8e]/65 border border-dashed border-white/75 flex items-center justify-center transition-all group-active:scale-95">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <span className="text-[10.5px] font-medium text-white/95">Add</span>
            </button>

            {realConversationItems.map((peer) => (
              <button
                key={`story_real_${peer.peerUid}`}
                type="button"
                onClick={() => openRealPeerChat(peer)}
                className="flex flex-col items-center gap-1 shrink-0 group"
              >
                <div className="relative w-[52px] h-[52px] rounded-full p-[2px] bg-gradient-to-tr from-[#e5f362] to-emerald-400 group-hover:scale-105 transition-transform shadow-sm">
                  <img
                    src={peer.avatar}
                    alt={peer.shortName}
                    className="w-full h-full rounded-full object-cover bg-slate-800"
                  />
                  {peer.online && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#9c9ab5] absolute bottom-0 right-0" />
                  )}
                </div>
                <span className="text-[10.5px] font-medium text-white/95 truncate max-w-[54px]">
                  {peer.shortName}
                </span>
              </button>
            ))}

            {showcaseContacts.map((contact, idx) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => setStoryIndex(idx)}
                className="flex flex-col items-center gap-1 shrink-0 group"
              >
                <div className="w-[52px] h-[52px] rounded-full p-[2px] bg-white/85 group-hover:scale-105 transition-transform shadow-sm">
                  <img
                    src={contact.avatar}
                    alt={contact.shortName}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <span className="text-[10.5px] font-medium text-white/95 tracking-tight">
                  {contact.shortName}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversations List Body (3 Message Boxes: Main Inbox, Request Box, MEEi System) */}
        <div
          className={`flex-1 px-4 pt-3 pb-6 overflow-y-auto no-scrollbar transition-colors ${
            isDarkAppTheme
              ? 'bg-[#08080a] text-white'
              : 'bg-white text-slate-900'
          }`}
        >
          {/* 3-Box Switcher */}
          <div
            className={`grid grid-cols-3 gap-1.5 p-1 rounded-2xl mb-3 border ${
              isDarkAppTheme
                ? 'bg-[#12131a] border-white/10'
                : 'bg-slate-100 border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveBoxTab('inbox')}
              className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
                activeBoxTab === 'inbox'
                  ? 'bg-[#e5f362] text-stone-950 shadow-sm'
                  : isDarkAppTheme
                  ? 'text-white/70 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Inbox className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Main Inbox</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveBoxTab('request')}
              className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
                activeBoxTab === 'request'
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : isDarkAppTheme
                  ? 'text-white/70 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Requests</span>
              {requestCount > 0 && (
                <span
                  className={`min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${
                    activeBoxTab === 'request'
                      ? 'bg-stone-950 text-amber-300'
                      : 'bg-amber-500 text-stone-950'
                  }`}
                >
                  {requestCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveBoxTab('system')}
              className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 transition-all ${
                activeBoxTab === 'system'
                  ? 'bg-sky-400 text-stone-950 shadow-sm'
                  : isDarkAppTheme
                  ? 'text-white/70 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">System</span>
              {unreadSystemCount > 0 && (
                <span
                  className={`min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${
                    activeBoxTab === 'system'
                      ? 'bg-stone-950 text-sky-300'
                      : 'bg-sky-500 text-white'
                  }`}
                >
                  {unreadSystemCount}
                </span>
              )}
            </button>
          </div>

          {activeBoxTab === 'inbox' && (
            <>
              {/* Profile-Routed Main Inbox Messages (Followed & VIP Senders) */}
              {localInboxEntries.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isDarkAppTheme ? 'text-[#e5f362]' : 'text-emerald-700'
                      }`}
                    >
                      Main Message Box (Followed &amp; VIP)
                    </span>
                    <span className="text-[9.5px] text-emerald-400 font-semibold">
                      Priority Inbox
                    </span>
                  </div>
                  <div
                    className={`divide-y ${
                      isDarkAppTheme ? 'divide-white/[0.06]' : 'divide-slate-100'
                    }`}
                  >
                    {localInboxEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setActiveConv({
                            kind: 'showcase',
                            id: showcaseContacts[0]?.id || 'creator_inbox',
                            shortName: entry.senderName.split(' ')[0],
                            fullName: entry.senderName,
                            avatar: entry.senderAvatar,
                            videoFeed: entry.senderAvatar,
                            online: true,
                            lastTime: entry.timeLabel,
                          });
                          setScreen('chat');
                        }}
                        className={`w-full flex items-center gap-3 py-2.5 px-1.5 -mx-1.5 rounded-2xl text-left transition-colors ${
                          isDarkAppTheme
                            ? 'hover:bg-white/[0.05]'
                            : 'hover:bg-slate-100'
                        }`}
                      >
                        <img
                          src={entry.senderAvatar}
                          alt={entry.senderName}
                          className="w-[44px] h-[44px] rounded-full object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4 className="text-[13.5px] font-semibold truncate">
                                {entry.senderName}
                              </h4>
                              {entry.isVipSender && (
                                <span className="golden-shine-btn px-1.5 py-0.5 rounded-full text-[8px] font-extrabold shrink-0">
                                  VIP
                                </span>
                              )}
                              {entry.isFollowingSender && (
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[8px] font-bold shrink-0">
                                  FOLLOWING
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] shrink-0 ${
                                isDarkAppTheme ? 'text-white/40' : 'text-slate-400'
                              }`}
                            >
                              {entry.timeLabel}
                            </span>
                          </div>
                          <p
                            className={`text-[11.5px] truncate mt-0.5 ${
                              isDarkAppTheme ? 'text-white/65' : 'text-slate-600'
                            }`}
                          >
                            {entry.text}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Real MEEi Direct Chats Section */}
              {filteredRealPeers.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isDarkAppTheme ? 'text-[#e5f362]' : 'text-emerald-700'
                      }`}
                    >
                      MEEi Live Users &amp; Direct Chats
                    </span>
                    <span
                      className={`text-[9.5px] ${
                        isDarkAppTheme ? 'text-white/45' : 'text-slate-400'
                      }`}
                    >
                      Real-time DM &amp; Call
                    </span>
                  </div>
                  <div
                    className={`divide-y ${
                      isDarkAppTheme ? 'divide-white/[0.06]' : 'divide-slate-100'
                    }`}
                  >
                    {filteredRealPeers.map((peer) => {
                      const isFollowed = followedUids.includes(peer.peerUid);
                      return (
                        <div
                          key={peer.peerUid}
                          className={`w-full flex items-center gap-2.5 py-2.5 px-1.5 -mx-1.5 rounded-2xl transition-colors ${
                            isDarkAppTheme
                              ? 'hover:bg-white/[0.05]'
                              : 'hover:bg-slate-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openRealPeerChat(peer)}
                            className="flex-1 min-w-0 flex items-center gap-3 text-left"
                          >
                            <div className="relative shrink-0">
                              <img
                                src={peer.avatar}
                                alt={peer.fullName}
                                className="w-[46px] h-[46px] rounded-full object-cover bg-slate-800"
                              />
                              {peer.online && (
                                <span
                                  className={`w-3 h-3 rounded-full bg-[#38c96a] ring-2 ${
                                    isDarkAppTheme ? 'ring-[#08080a]' : 'ring-white'
                                  } absolute bottom-0 right-0`}
                                />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-0.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <h4 className="text-[14px] font-semibold truncate">
                                    {peer.fullName}
                                  </h4>
                                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[8.5px] font-bold text-emerald-400 shrink-0">
                                    REAL
                                  </span>
                                </div>
                                <span
                                  className={`text-[10.5px] shrink-0 ${
                                    isDarkAppTheme ? 'text-white/40' : 'text-slate-400'
                                  }`}
                                >
                                  {peer.lastTime}
                                </span>
                              </div>
                              <p
                                className={`text-[12px] truncate ${
                                  peer.previewType === 'voice'
                                    ? 'text-[#e5f362] font-medium'
                                    : isDarkAppTheme
                                    ? 'text-white/55'
                                    : 'text-slate-500'
                                }`}
                              >
                                {peer.previewText}
                              </p>
                            </div>
                          </button>

                          {onToggleFollow && (
                            <button
                              type="button"
                              onClick={() => onToggleFollow(peer.peerUid, !isFollowed)}
                              className={`px-2 py-1 rounded-full text-[9.5px] font-bold shrink-0 border transition-colors ${
                                isFollowed
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                  : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/15'
                              }`}
                            >
                              {isFollowed ? 'Following' : 'Follow'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Showcase / Quick Feature Contacts */}
              {filteredShowcaseContacts.length > 0 && (
                <div>
                  {(filteredRealPeers.length > 0 || localInboxEntries.length > 0) && (
                    <div className="px-1 mb-1 mt-2">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isDarkAppTheme ? 'text-white/45' : 'text-slate-400'
                        }`}
                      >
                        Suggested MEEi Friends
                      </span>
                    </div>
                  )}
                  <div
                    className={`divide-y ${
                      isDarkAppTheme ? 'divide-white/[0.06]' : 'divide-slate-100'
                    }`}
                  >
                    {filteredShowcaseContacts.map((contact) => {
                      const last = contact.messages[contact.messages.length - 1];
                      let preview = 'Tap to chat';
                      if (last) {
                        if (last.type === 'voice') {
                          preview = `🎤 Voice message (${last.duration})`;
                        } else if (last.type === 'big-emoji') {
                          preview = `${last.emoji} Sent a big emoji`;
                        } else if (last.type === 'attachment') {
                          preview = last.oneView
                            ? `👁️ 1x One View ${(last.kind || 'file').toUpperCase()}`
                            : `📎 ${last.fileName}`;
                        } else {
                          preview = last.text || '';
                        }
                      }

                      return (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => openShowcaseChat(contact)}
                          className={`w-full flex items-center gap-3 py-3 px-1.5 -mx-1.5 rounded-2xl text-left transition-colors ${
                            isDarkAppTheme
                              ? 'hover:bg-white/[0.05]'
                              : 'hover:bg-slate-100'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <img
                              src={contact.avatar}
                              alt={contact.fullName}
                              className="w-[46px] h-[46px] rounded-full object-cover"
                            />
                            {contact.online && (
                              <span
                                className={`w-3 h-3 rounded-full bg-[#38c96a] ring-2 ${
                                  isDarkAppTheme ? 'ring-[#08080a]' : 'ring-white'
                                } absolute bottom-0 right-0`}
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2 mb-0.5">
                              <h4 className="text-[14.5px] font-semibold truncate">
                                {contact.fullName}
                              </h4>
                              <span
                                className={`text-[10.5px] shrink-0 ${
                                  isDarkAppTheme ? 'text-white/40' : 'text-slate-400'
                                }`}
                              >
                                {contact.lastTime}
                              </span>
                            </div>
                            <p
                              className={`text-[12px] truncate ${
                                last?.type === 'voice'
                                  ? isDarkAppTheme
                                    ? 'text-[#e5f362] font-medium'
                                    : 'text-emerald-700 font-medium'
                                  : isDarkAppTheme
                                  ? 'text-white/55'
                                  : 'text-slate-500'
                              }`}
                            >
                              {preview}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredRealPeers.length === 0 &&
                filteredShowcaseContacts.length === 0 &&
                localInboxEntries.length === 0 && (
                  <div className="py-12 text-center">
                    <p
                      className={`text-xs ${
                        isDarkAppTheme ? 'text-white/50' : 'text-slate-500'
                      }`}
                    >
                      No conversations found.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilterTag('all');
                      }}
                      className="mt-2 text-xs text-[#e5f362] underline"
                    >
                      Clear search
                    </button>
                  </div>
                )}
            </>
          )}

          {activeBoxTab === 'request' && (
            <div className="space-y-3">
              <div
                className={`p-3 rounded-2xl border text-[11px] leading-relaxed ${
                  isDarkAppTheme
                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <p className="font-bold">Request Message Box</p>
                <p className="opacity-85 mt-0.5">
                  Messages from users you have not followed and who have not joined Golden VIP arrive here safely.
                </p>
              </div>

              {realRequestPeers.length === 0 && localRequestEntries.length === 0 ? (
                <div className="py-10 text-center text-xs opacity-60">
                  No pending message requests right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {realRequestPeers.map((peer) => (
                    <div
                      key={`req_real_${peer.threadId}`}
                      className={`p-3 rounded-2xl border space-y-2.5 ${
                        isDarkAppTheme
                          ? 'bg-[#12131a] border-white/10'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={peer.avatar}
                          alt={peer.fullName}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold truncate">{peer.fullName}</p>
                            <span className="text-[10px] opacity-60 shrink-0">
                              {peer.lastTime}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-75 truncate mt-0.5">
                            {peer.previewText}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await acceptMessageRequestThread(peer.threadId).catch(() => {});
                            onShowToast(`${peer.fullName} moved to Main Inbox`);
                          }}
                          className="py-1.5 px-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[10px] font-bold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            onToggleFollow?.(peer.peerUid, true);
                            await acceptMessageRequestThread(peer.threadId).catch(() => {});
                            onShowToast(`Followed ${peer.shortName} · Moved to Main Inbox`);
                          }}
                          className="py-1.5 px-2 rounded-xl bg-[#e5f362] text-stone-950 text-[10px] font-bold flex items-center justify-center gap-1"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>Follow Back</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openRealPeerChat(peer)}
                          className="py-1.5 px-2 rounded-xl bg-white/10 text-white text-[10px] font-semibold"
                        >
                          View Chat
                        </button>
                      </div>
                    </div>
                  ))}

                  {localRequestEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`p-3 rounded-2xl border space-y-2.5 ${
                        isDarkAppTheme
                          ? 'bg-[#12131a] border-white/10'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={entry.senderAvatar}
                          alt={entry.senderName}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-xs font-bold truncate">{entry.senderName}</p>
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[8.5px] font-bold shrink-0">
                                NOT FOLLOWED
                              </span>
                            </div>
                            <span className="text-[10px] opacity-60 shrink-0">
                              {entry.timeLabel}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-80 mt-0.5 leading-snug">
                            {entry.text}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAcceptLocalRequest?.(entry.id, false)}
                          className="py-1.5 px-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[10px] font-bold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcceptLocalRequest?.(entry.id, true)}
                          className="py-1.5 px-2 rounded-xl bg-[#e5f362] text-stone-950 text-[10px] font-bold flex items-center justify-center gap-1"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Follow &amp; Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeclineLocalRequest?.(entry.id)}
                          className="py-1.5 px-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-400/30 text-[10px] font-semibold"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeBoxTab === 'system' && (
            <div className="space-y-2.5">
              <div
                className={`p-3 rounded-2xl border text-[11px] leading-relaxed ${
                  isDarkAppTheme
                    ? 'bg-sky-500/10 border-sky-400/30 text-sky-200'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
              >
                <p className="font-bold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  <span>MEEi System Notification Service</span>
                </p>
                <p className="opacity-85 mt-0.5">
                  Official account alerts, VIP privileges, User ID edits, ₹100 Video Pack credits &amp; message routing notices.
                </p>
              </div>

              {combinedSystemNotices.length === 0 ? (
                <div className="py-10 text-center text-xs opacity-60">
                  All caught up with MEEi System Notifications.
                </div>
              ) : (
                <div className="space-y-2">
                  {combinedSystemNotices.map((notice) => (
                    <button
                      key={notice.id}
                      type="button"
                      onClick={() => onMarkSystemRead?.(notice.id)}
                      className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                        isDarkAppTheme
                          ? notice.read
                            ? 'bg-[#12131a]/65 border-white/10'
                            : 'bg-[#151b28] border-sky-400/40'
                          : notice.read
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-sky-50 border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!notice.read && (
                            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                          )}
                          <span className="px-1.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 text-[8.5px] font-extrabold uppercase shrink-0">
                            {notice.category.replace('_', ' ')}
                          </span>
                          <h4 className="text-xs font-bold truncate">{notice.title}</h4>
                        </div>
                        <span className="text-[9.5px] opacity-60 shrink-0">
                          {notice.timeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 mt-1 leading-snug">
                        {notice.body}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* SCREEN 2: ACTIVE CHAT SCREEN + LUXURY CAPSULE DOCK                */}
      {/* ================================================================= */}
      <div
        className={`absolute inset-0 bg-[#08080a] text-white flex flex-col pt-9 transition-all duration-300 ${
          screen === 'chat' && activeConv
            ? 'translate-x-0 opacity-100'
            : 'translate-x-full opacity-0 pointer-events-none'
        }`}
      >
        {/* Top Chat Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-[#111217]/95 backdrop-blur-md shrink-0 relative z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopVoicePlayback();
                setActiveDrawer('none');
                setDockTab(null);
                setScreen('home');
              }}
              aria-label="Back to chats"
              className="p-1.5 -ml-1 rounded-full hover:bg-white/10 transition-all shrink-0"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <div className="relative shrink-0">
              <img
                src={activeConv?.avatar || getFallbackAvatar('M')}
                alt={activeConv?.fullName || 'Contact'}
                className="w-8.5 h-8.5 rounded-full object-cover ring-1 ring-white/20"
              />
              {activeConv?.online && (
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#111217] absolute bottom-0 right-0" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h3 className="text-[13.5px] font-semibold leading-tight truncate">
                  {activeConv?.fullName || 'Chat'}
                </h3>
                <span
                  title="Call Screenshot & Recording Protection Enabled"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[8px] font-bold text-emerald-300 shrink-0"
                >
                  <ShieldCheck className="w-2.5 h-2.5" />
                  <span>CALL GUARD</span>
                </span>
              </div>
              <p
                className={`text-[10px] font-medium truncate ${
                  activeConv?.online ? 'text-emerald-400' : 'text-white/45'
                }`}
              >
                {activeConv?.kind === 'real'
                  ? activeConv.online
                    ? 'Direct DM · Active now'
                    : 'Direct DM'
                  : activeConv?.online
                  ? 'Active now'
                  : `Last seen ${activeConv?.lastTime || ''}`}
              </p>
            </div>
          </div>

          {/* Language Picker Dropdown (Upper Search Inside Popover) */}
          <div ref={langPickerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowLangPicker((prev) => !prev);
                setLangSearchQuery('');
              }}
              title="Select Translation Language"
              className="flex items-center gap-1 bg-white/10 hover:bg-white/15 text-[#e5f362] text-[10px] font-semibold px-2 py-1.5 rounded-full border border-white/10 transition-all"
            >
              <span>{currentLangInfo.flag}</span>
              <span>{currentLangInfo.name}</span>
              <ChevronDown className="w-3 h-3 text-[#e5f362]" />
            </button>

            {showLangPicker && (
              <div className="absolute right-0 top-9 w-[248px] max-h-[300px] bg-[#141620]/98 backdrop-blur-2xl border border-[#f5d07a]/30 rounded-2xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.92)] z-40 flex flex-col">
                <div className="relative mb-1.5 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#e5f362]/85 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    value={langSearchQuery}
                    onChange={(e) => setLangSearchQuery(e.target.value)}
                    placeholder="Search language..."
                    className="w-full bg-white/10 focus:bg-white/15 text-white placeholder-white/45 text-[11px] pl-8 pr-7 py-1.5 rounded-xl outline-none border border-white/10 focus:border-[#e5f362]/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLangPicker(false)}
                    className="p-0.5 rounded-full hover:bg-white/10 text-white/55 hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar space-y-1">
                  {filteredLanguageEntries.length === 0 ? (
                    <div className="py-5 text-center text-[11px] text-white/45">
                      No matching language
                    </div>
                  ) : (
                    filteredLanguageEntries.map(([code, info]) => {
                      const selected = code === targetLang;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleSelectLanguage(code)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-all ${
                            selected
                              ? 'bg-[#e5f362]/20 border border-[#e5f362]/50 text-[#e5f362]'
                              : 'hover:bg-white/10 border border-transparent text-white/90'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm shrink-0">{info.flag}</span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold truncate leading-tight">
                                {info.name}
                              </div>
                              <div className="text-[9.5px] text-white/50 truncate leading-tight">
                                {info.native} · {info.region}
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-[#e5f362] shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Selected Voice Audio Bar */}
        {isAudioPlaying && selectedVoiceId && (
          <div className="px-3.5 py-1.5 bg-[#e5f362]/15 border-b border-[#e5f362]/30 flex items-center justify-between text-[11px] shrink-0">
            <div className="flex items-center gap-2 text-[#e5f362] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#e5f362] animate-ping" />
              <span>Voice message selected · Playing audio</span>
            </div>
            <button
              type="button"
              onClick={stopVoicePlayback}
              className="text-white/80 hover:text-white underline text-[10px]"
            >
              Stop
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 pt-3 pb-36 space-y-2.5">
          {activeUnifiedMessages.length === 0 && (
            <div className="py-10 text-center text-xs text-white/45">
              Say hello to {activeConv?.shortName || 'start chatting'} 👋
            </div>
          )}

          {activeUnifiedMessages.map((m) => {
            const isMe = m.sender === 'me';

            // 1. Attachment Bubble
            if (m.type === 'attachment') {
              const kind = m.kind || 'file';
              const isVisual = ['photo', 'png', 'gif', 'video'].includes(kind);

              if (m.oneView && (m.deleted || m.viewed)) {
                const statusText =
                  kind === 'video'
                    ? '1x Video · Auto-Deleted'
                    : '1x One View · Viewed (5s Expired)';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <button
                      type="button"
                      onClick={() => openOneViewModal(m)}
                      className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/10 text-white/55 text-[11px] hover:bg-white/[0.08] transition-all"
                    >
                      {kind === 'video' ? (
                        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="font-medium">{statusText}</span>
                    </button>
                    <span className="text-[9.5px] text-white/35 mt-1 px-1">
                      {m.time}
                    </span>
                  </div>
                );
              }

              if (m.oneView) {
                const ruleBadge =
                  kind === 'video' ? '1x Watch · Auto-Delete' : '5s Timer · One View';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <button
                      type="button"
                      onClick={() => openOneViewModal(m)}
                      className={`text-left max-w-[82%] w-[230px] p-2.5 rounded-2xl ${
                        isMe ? 'rounded-br-sm' : 'rounded-bl-sm'
                      } bg-gradient-to-br from-[#232638] to-[#141620] border border-[#e5f362]/50 shadow-[0_8px_24px_rgba(229,243,98,0.12)] hover:border-[#e5f362] transition-all`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e5f362] text-black text-[9px] font-extrabold uppercase">
                          <EyeOff className="w-2.5 h-2.5" />
                          <span>1x One View</span>
                        </span>
                        <span className="text-[9px] font-mono text-[#e5f362]">
                          {ruleBadge}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 bg-black/45 rounded-xl p-2 border border-white/10">
                        <div className="w-8 h-8 rounded-lg bg-[#e5f362]/15 text-[#e5f362] flex items-center justify-center shrink-0">
                          {kind === 'video' ? (
                            <Film className="w-4 h-4" />
                          ) : isVisual ? (
                            <ImageIcon className="w-4 h-4" />
                          ) : kind === 'pdf' ? (
                            <FileText className="w-4 h-4" />
                          ) : (
                            <Folder className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-semibold text-white truncate">
                            {m.fileName}
                          </div>
                          <div className="text-[9.5px] text-white/60 truncate">
                            Tap to open recipient view
                          </div>
                        </div>
                      </div>
                    </button>
                    <span className="text-[9.5px] text-white/35 mt-1 px-1">
                      {m.time}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onShowToast(
                        `${kind.toUpperCase()}: ${m.fileName} (${m.meta || ''})`
                      )
                    }
                    className={`text-left max-w-[82%] w-[228px] p-2.5 rounded-2xl ${
                      isMe
                        ? 'rounded-br-sm bg-[#1a1c26] border border-[#f5d07a]/25 text-white'
                        : 'rounded-bl-sm bg-[#171820] border border-white/10 text-white'
                    }`}
                  >
                    {isVisual && m.mediaUrl && (
                      <div className="relative h-28 w-full rounded-xl overflow-hidden mb-2 bg-black/50">
                        <img
                          src={m.mediaUrl}
                          alt={m.fileName || 'Attachment'}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[8.5px] font-bold uppercase text-[#e5f362]">
                          {kind}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-white/10 text-[#e5f362] flex items-center justify-center shrink-0">
                        {kind === 'photo' ? (
                          <ImageIcon className="w-4 h-4" />
                        ) : kind === 'png' ? (
                          <FileImage className="w-4 h-4" />
                        ) : kind === 'gif' ? (
                          <Sparkles className="w-4 h-4" />
                        ) : kind === 'video' ? (
                          <Film className="w-4 h-4" />
                        ) : kind === 'pdf' ? (
                          <FileText className="w-4 h-4" />
                        ) : (
                          <File className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-semibold text-white truncate">
                          {m.fileName}
                        </div>
                        <div className="text-[9.5px] text-white/55 truncate">
                          {m.meta}
                        </div>
                      </div>
                    </div>
                  </button>
                  <span className="text-[9.5px] text-white/35 mt-1 px-1">
                    {m.time}
                  </span>
                </div>
              );
            }

            // 2. Big Animated Emoji Bubble
            if (m.type === 'big-emoji') {
              const animCls = getStickerAnimClass(m.emoji || '✨');
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} py-0.5`}
                >
                  <div className={`text-[54px] leading-none px-1 ${animCls}`}>
                    {m.emoji}
                  </div>
                  <span className="text-[9.5px] text-white/35 mt-1 px-1">
                    {m.time}
                  </span>
                </div>
              );
            }

            // 3. Voice Message Bubble (Tap-to-Select & Waveform Play)
            if (m.type === 'voice') {
              const isSelected = selectedVoiceId === m.id;
              const isPlayingThis = isSelected && isAudioPlaying;
              const bars = m.bars || [
                40, 70, 50, 90, 60, 80, 45, 75, 95, 55, 40, 85, 65, 50,
              ];

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <button
                    type="button"
                    onClick={() => togglePlayVoiceMsg(m)}
                    title="Tap once to select & play audio"
                    className={`relative text-left overflow-hidden max-w-[84%] w-[240px] px-3 py-2.5 rounded-2xl transition-all duration-200 ${
                      isMe
                        ? 'rounded-br-sm bg-gradient-to-tr from-[#9c9ab5] to-[#a8c6c2] text-slate-950'
                        : 'rounded-bl-sm bg-[#181922] text-white'
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#e5f362] shadow-[0_0_24px_rgba(229,243,98,0.28)] scale-[1.01]'
                        : 'border border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 pointer-events-none transition-all duration-75 ${
                        isMe ? 'bg-black/15' : 'bg-[#e5f362]/15'
                      }`}
                      style={{ width: `${isPlayingThis ? audioProgressPct : 0}%` }}
                    />

                    <div className="relative z-10 flex items-center gap-2">
                      <div
                        className={`w-7.5 h-7.5 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                          isMe
                            ? 'bg-black/85 text-[#e5f362]'
                            : isSelected
                            ? 'bg-[#e5f362] text-black'
                            : 'bg-white/15 text-white'
                        }`}
                      >
                        {isPlayingThis ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </div>

                      <div className="flex-1 flex items-center justify-between gap-[2px] h-5">
                        {bars.map((h, idx) => (
                          <span
                            key={idx}
                            className={`w-[2px] rounded-full ${
                              isMe
                                ? 'bg-slate-900/75'
                                : isSelected
                                ? 'bg-[#e5f362]'
                                : 'bg-white/65'
                            } ${isPlayingThis ? 'eq-active' : ''}`}
                            style={{
                              height: `${Math.max(22, h)}%`,
                              animationDelay: `${(idx % 5) * 0.08}s`,
                            }}
                          />
                        ))}
                      </div>

                      <span
                        className={`font-mono text-[10px] font-bold shrink-0 ${
                          isMe ? 'text-slate-900' : 'text-white/85'
                        }`}
                      >
                        {m.duration || '0:04'}
                      </span>
                    </div>

                    <div
                      className={`relative z-10 mt-1.5 pt-1 border-t flex items-center justify-between text-[9.5px] ${
                        isMe
                          ? 'border-black/10 text-slate-900/80'
                          : 'border-white/10 text-white/65'
                      }`}
                    >
                      <span className="truncate">
                        {isSelected
                          ? '🔊 Selected • Playing Audio...'
                          : m.transcript || 'Tap to select & listen'}
                      </span>
                    </div>
                  </button>
                  <span className="text-[9.5px] text-white/35 mt-1 px-1">
                    {m.time}
                  </span>
                </div>
              );
            }

            // 4. Text Bubble with Multi-Language Translation
            const tr = translatedMsgMap[m.id];
            const isTranslated = Boolean(tr && tr.lang === targetLang);
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] px-3 py-2 rounded-2xl text-[12.5px] leading-relaxed ${
                    isMe
                      ? 'bg-gradient-to-tr from-[#9c9ab5] to-[#a8c6c2] text-slate-950 font-medium rounded-br-sm shadow-md'
                      : 'bg-[#171820] text-white border border-white/10 rounded-bl-sm'
                  }`}
                >
                  <div>{isTranslated ? tr.text : m.text}</div>
                  {isTranslated && (
                    <div
                      className={`mt-1.5 pt-1 border-t text-[10.5px] italic ${
                        isMe
                          ? 'border-black/15 text-slate-800'
                          : 'border-white/10 text-white/60'
                      }`}
                    >
                      Original: {m.text}
                    </div>
                  )}
                  <div className="mt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleTranslation(m)}
                      className={`inline-flex items-center gap-1 text-[9.5px] font-semibold px-2 py-0.5 rounded-full transition-all ${
                        isMe
                          ? 'bg-black/10 hover:bg-black/20 text-slate-900'
                          : 'bg-white/10 hover:bg-white/15 text-[#e5f362]'
                      }`}
                    >
                      <Languages className="w-2.5 h-2.5" />
                      <span>
                        {isTranslated
                          ? 'Show Original'
                          : `Translate (${currentLangInfo.name})`}
                      </span>
                    </button>
                  </div>
                </div>
                <span className="text-[9.5px] text-white/35 mt-1 px-1">
                  {m.time}
                </span>
              </div>
            );
          })}

          {isShowcaseTyping && (
            <div className="flex items-start">
              <div className="bg-[#171820] border border-white/10 px-3.5 py-2.5 rounded-2xl rounded-bl-sm flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white/70 dot-1" />
                <span className="w-1.5 h-1.5 rounded-full bg-white/70 dot-2" />
                <span className="w-1.5 h-1.5 rounded-full bg-white/70 dot-3" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* =============================================================== */}
        {/* LUXURY FLOATING CAPSULE DOCK + DRAWERS                          */}
        {/* =============================================================== */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-2.5 pt-5 pb-2.5 flex flex-col gap-1.5 z-20 bg-gradient-to-t from-[#08080a] via-[#08080a]/80 to-transparent">
          {/* Attachment Drawer */}
          {activeDrawer === 'attachment' && (
            <div className="pointer-events-auto relative overflow-hidden bg-[#13151e]/95 backdrop-blur-2xl border border-[#f5d07a]/25 rounded-3xl p-3 shadow-[0_20px_50px_rgba(0,0,0,0.88)]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-white">
                    Send Media &amp; Files
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isOneViewEnabled;
                      setIsOneViewEnabled(next);
                      onShowToast(
                        next ? '1x One View enabled' : '1x One View turned off'
                      );
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold border transition-all ${
                      isOneViewEnabled
                        ? 'bg-[#e5f362] text-black border-[#e5f362]'
                        : 'bg-white/10 text-white/75 border-white/15'
                    }`}
                  >
                    <EyeOff className="w-3 h-3" />
                    <span>1x One View: {isOneViewEnabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="w-6 h-6 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/60 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-2">
                {(
                  [
                    {
                      kind: 'photo',
                      label: 'Photo',
                      sub: '5s One View',
                      icon: <ImageIcon className="w-3.5 h-3.5" />,
                      tone: 'bg-sky-500/20 text-sky-300',
                    },
                    {
                      kind: 'png',
                      label: 'PNG',
                      sub: '5s One View',
                      icon: <FileImage className="w-3.5 h-3.5" />,
                      tone: 'bg-emerald-500/20 text-emerald-300',
                    },
                    {
                      kind: 'gif',
                      label: 'GIF',
                      sub: '5s One View',
                      icon: <Sparkles className="w-3.5 h-3.5" />,
                      tone: 'bg-amber-500/20 text-amber-300',
                    },
                    {
                      kind: 'video',
                      label: 'Video',
                      sub: '1x Auto-Del',
                      icon: <Film className="w-3.5 h-3.5" />,
                      tone: 'bg-rose-500/20 text-rose-300',
                    },
                    {
                      kind: 'pdf',
                      label: 'PDF',
                      sub: '5s One View',
                      icon: <FileText className="w-3.5 h-3.5" />,
                      tone: 'bg-red-500/20 text-red-300',
                    },
                    {
                      kind: 'file',
                      label: 'File',
                      sub: '5s One View',
                      icon: <FolderUp className="w-3.5 h-3.5" />,
                      tone: 'bg-violet-500/20 text-violet-300',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => {
                      const preset = ATTACHMENT_PRESETS[item.kind];
                      sendAttachment({
                        kind: item.kind,
                        fileName: preset.fileName,
                        meta: preset.meta,
                        mediaUrl: preset.mediaUrl,
                        simDurationSec: preset.simDurationSec,
                      });
                    }}
                    className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-left transition-all"
                  >
                    <span
                      className={`w-6.5 h-6.5 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-semibold text-white leading-tight">
                        {item.label}
                      </div>
                      <div className="text-[8.5px] text-white/50 truncate">
                        {item.sub}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => deviceFileInputRef.current?.click()}
                className="w-full py-1.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-dashed border-white/25 text-[10.5px] font-semibold text-[#e5f362] flex items-center justify-center gap-1.5 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pick Real File / Photo / Video from Device</span>
              </button>
            </div>
          )}

          {/* Emoji & Big Animated Stickers Drawer */}
          {activeDrawer === 'emoji' && (
            <div className="pointer-events-auto relative overflow-hidden bg-[#13151e]/95 backdrop-blur-2xl border border-[#f5d07a]/25 rounded-3xl px-3 pt-2.5 pb-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1 bg-black/55 p-0.5 rounded-full border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiMode('small');
                      setDockTab('chote');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold transition-all ${
                      emojiMode === 'small'
                        ? 'bg-gradient-to-r from-[#f7d686] to-[#e5f362] text-black shadow-sm'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    Chote Emoji
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiMode('big');
                      setDockTab('bade');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold transition-all ${
                      emojiMode === 'big'
                        ? 'bg-gradient-to-r from-[#f7d686] to-[#e5f362] text-black shadow-sm'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    Bade Emoji ✨
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer('none');
                    setDockTab(null);
                  }}
                  className="w-6 h-6 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/60 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {emojiMode === 'big' && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1.5 mb-1.5 border-b border-white/10">
                  {(
                    [
                      { key: 'funny', label: '😂 Funny' },
                      { key: 'love', label: '😍 Love & Vibe' },
                      { key: 'hype', label: '🔥 Hype & Flex' },
                      { key: 'reactions', label: '😱 Reactions' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setStickerCategory(cat.key)}
                      className={`px-2.5 py-1 rounded-full text-[9.5px] font-semibold shrink-0 transition-all ${
                        stickerCategory === cat.key
                          ? 'bg-[#e5f362] text-black font-bold'
                          : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}

              {emojiMode === 'small' ? (
                <div className="grid grid-cols-7 gap-1 max-h-[112px] overflow-y-auto no-scrollbar py-0.5">
                  {CHOTE_EMOJI_LIST.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setMessageInput((prev) => prev + em);
                        composerInputRef.current?.focus();
                      }}
                      className="rounded-xl hover:bg-white/10 transition-transform hover:scale-110 flex items-center justify-center text-lg py-1"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1.5 max-h-[120px] overflow-y-auto no-scrollbar py-0.5">
                  {BIG_STICKER_CATEGORIES[stickerCategory].map((st) => (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => handleSendBigEmoji(st.emoji)}
                      className="group flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-2xl bg-white/[0.05] hover:bg-white/[0.14] border border-white/[0.08] hover:border-[#f5d07a]/40 transition-all"
                    >
                      <span className={`text-2xl leading-none ${st.anim}`}>
                        {st.emoji}
                      </span>
                      <span className="text-[8.5px] font-semibold text-amber-100/80 group-hover:text-[#e5f362]">
                        {st.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Virtual QWERTY Keyboard Drawer */}
          {activeDrawer === 'keyboard' && (
            <div className="pointer-events-auto relative overflow-hidden bg-[#13151e]/94 backdrop-blur-2xl border border-[#f5d07a]/25 rounded-3xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
              <div className="flex items-center justify-between px-1 pb-1 text-[9.5px] text-amber-200/70">
                <span className="font-mono tracking-wider uppercase flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f7d686]" />
                  MEEi Smart Keyboard
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer('none');
                    setDockTab(null);
                  }}
                  className="text-white/65 hover:text-white flex items-center gap-0.5 px-1.5 py-0.5 rounded-full hover:bg-white/10"
                >
                  <span>Hide</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-1">
                {[
                  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
                  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
                  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
                ].map((row, rIdx) => (
                  <div
                    key={rIdx}
                    className={`flex items-center gap-1 ${
                      rIdx === 1 ? 'px-3' : ''
                    }`}
                  >
                    {rIdx === 2 && (
                      <button
                        type="button"
                        onClick={() => setMessageInput((v) => `${v}?`)}
                        className="w-8 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/80 text-xs font-semibold"
                      >
                        ?
                      </button>
                    )}
                    {row.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() =>
                          setMessageInput((prev) =>
                            prev.length === 0 ? k : prev + k.toLowerCase()
                          )
                        }
                        className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 active:bg-[#e5f362] active:text-black text-white text-[11px] font-semibold"
                      >
                        {k}
                      </button>
                    ))}
                    {rIdx === 2 && (
                      <button
                        type="button"
                        onClick={() => setMessageInput((v) => v.slice(0, -1))}
                        className="w-9 h-7 rounded-lg bg-white/15 hover:bg-rose-500/30 text-white flex items-center justify-center"
                      >
                        <Delete className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setMessageInput((v) => `${v}!`)}
                    className="w-9 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                  >
                    !
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageInput((v) => `${v} `)}
                    className="flex-1 h-7 rounded-lg bg-white/12 hover:bg-white/20 text-white/75 text-[10.5px] font-medium"
                  >
                    space
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendTextOrEmoji()}
                    className="px-3 h-7 rounded-lg bg-[#e5f362] text-black text-[10.5px] font-bold"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Luxury Floating Dark-Glass Capsule */}
          <div className="pointer-events-auto luxury-dock-capsule relative rounded-[26px] p-1.5 flex flex-col gap-1.5 overflow-hidden">
            {isRecordingVoice ? (
              <div className="flex items-center justify-between gap-2 px-0.5">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  title="Discard Voice Recording"
                  className="w-8.5 h-8.5 rounded-full bg-white/10 hover:bg-rose-500/20 text-rose-400 border border-white/10 flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center justify-center gap-2 bg-black/55 border border-rose-500/40 rounded-full py-1.5 px-3">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span className="font-mono text-xs font-bold text-rose-300">
                    {Math.floor(recordSeconds / 60)}:
                    {String(recordSeconds % 60).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-[2px] h-3">
                    <span className="w-[2px] h-2 bg-rose-400 rounded-full eq-active" />
                    <span
                      className="w-[2px] h-3 bg-rose-400 rounded-full eq-active"
                      style={{ animationDelay: '0.1s' }}
                    />
                    <span
                      className="w-[2px] h-2.5 bg-rose-400 rounded-full eq-active"
                      style={{ animationDelay: '0.2s' }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={sendRecordedVoiceMessage}
                  className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#f7d686] to-[#e5f362] text-black text-[11px] font-bold flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Send</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendTextOrEmoji();
                }}
                className="flex items-center gap-1.5"
              >
                <div className="luxury-composer-pill flex-1 min-w-0 flex items-center rounded-full px-3 py-1.5">
                  <input
                    ref={composerInputRef}
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Write a message..."
                    className="w-full bg-transparent text-white placeholder-white/45 text-[12px] outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDrawer((d) =>
                      d === 'attachment' ? 'none' : 'attachment'
                    )
                  }
                  title="Attach Photo, Video, File or 1x One View"
                  className="relative w-8.5 h-8.5 rounded-full bg-white/[0.08] hover:bg-white/15 text-white/85 hover:text-[#e5f362] border border-white/10 flex items-center justify-center shrink-0"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  {isOneViewEnabled && (
                    <span className="absolute -top-1 -right-1 px-1 py-[1px] rounded-full bg-[#e5f362] text-black text-[7.5px] font-extrabold leading-none">
                      1x
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={startVoiceRecording}
                  title="Record Voice Message"
                  className="w-8.5 h-8.5 rounded-full bg-white/[0.08] hover:bg-rose-500/20 text-white/85 hover:text-rose-300 border border-white/10 flex items-center justify-center shrink-0"
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>

                <button
                  type="submit"
                  title="Send Message"
                  className="w-8.5 h-8.5 rounded-full bg-gradient-to-tr from-[#f7d686] via-[#d7e58b] to-[#a8c6c2] text-slate-950 flex items-center justify-center shrink-0 hover:brightness-110 active:scale-95 transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}

            <div className="h-[1px] mx-2 bg-gradient-to-r from-transparent via-white/12 to-transparent" />

            {/* 5-Tab Luxury Capsule Bar */}
            <nav
              aria-label="Chat Bottom Navigation Bar"
              className="relative grid grid-cols-5 items-center p-0.5 rounded-[20px] bg-black/35 border border-white/[0.06]"
            >
              <div
                className="luxury-active-indicator pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(20%-2px)] rounded-[16px]"
                style={{
                  opacity: dockTabIndex >= 0 ? 1 : 0,
                  transform: `translateX(${Math.max(0, dockTabIndex) * 100}%)`,
                }}
              />

              <button
                type="button"
                onClick={toggleDockKeyboard}
                className={`luxury-nav-tab relative z-10 flex flex-col items-center justify-center py-1 rounded-[16px] ${
                  dockTab === 'keyboard'
                    ? 'is-active text-[#fff4d4]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <span className="tab-icon-wrap mb-0.5">
                  <Keyboard className="w-3.5 h-3.5" />
                </span>
                <span className="text-[8px] font-semibold leading-none">
                  Keyboard
                </span>
              </button>

              <button
                type="button"
                onClick={() => openEmojiMode('small')}
                className={`luxury-nav-tab relative z-10 flex flex-col items-center justify-center py-1 rounded-[16px] ${
                  dockTab === 'chote'
                    ? 'is-active text-[#fff4d4]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <span className="tab-icon-wrap mb-0.5">
                  <Smile className="w-3.5 h-3.5" />
                </span>
                <span className="text-[8px] font-semibold leading-none">
                  Chote Emoji
                </span>
              </button>

              <button
                type="button"
                onClick={() => openEmojiMode('big')}
                className={`luxury-nav-tab relative z-10 flex flex-col items-center justify-center py-1 rounded-[16px] ${
                  dockTab === 'bade'
                    ? 'is-active text-[#fff4d4]'
                    : 'text-[#f7d686] hover:text-[#ffe49e]'
                }`}
              >
                <span className="tab-icon-wrap mb-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span className="text-[8px] font-semibold leading-none">
                  Bade Emoji
                </span>
              </button>

              <button
                type="button"
                onClick={() => startOutboundCall('voice')}
                className={`luxury-nav-tab relative z-10 flex flex-col items-center justify-center py-1 rounded-[16px] ${
                  dockTab === 'voice'
                    ? 'is-active text-emerald-200'
                    : 'text-emerald-300/90 hover:text-emerald-200'
                }`}
              >
                <span className="tab-icon-wrap mb-0.5">
                  <Phone className="w-3.5 h-3.5" />
                </span>
                <span className="text-[8px] font-semibold leading-none">
                  Voice Call
                </span>
              </button>

              <button
                type="button"
                onClick={() => startOutboundCall('video')}
                className={`luxury-nav-tab relative z-10 flex flex-col items-center justify-center py-1 rounded-[16px] ${
                  dockTab === 'video'
                    ? 'is-active text-[#f2ff7a]'
                    : 'text-[#e5f362] hover:text-[#f2ff7a]'
                }`}
              >
                <span className="tab-icon-wrap mb-0.5">
                  <Video className="w-3.5 h-3.5" />
                </span>
                <span className="text-[8px] font-bold leading-none">
                  Video Call
                </span>
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* INCOMING CALL NOTIFICATION OVERLAY (WEBRTC REAL-TIME RINGING)     */}
      {/* ================================================================= */}
      {incomingCall && !activeCallMeta && (
        <div className="absolute inset-0 z-50 video-live-backdrop text-white flex flex-col items-center justify-between pt-14 pb-10 px-6">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono uppercase tracking-wider text-emerald-300 mb-3">
              <PhoneIncoming className="w-3.5 h-3.5 animate-bounce" />
              <span>
                Incoming {incomingCall.callType === 'video' ? 'Video' : 'Voice'} Call
              </span>
            </span>
            <h3 className="text-2xl font-bold">{incomingCall.callerName}</h3>
            <p className="text-xs text-white/70 mt-1">
              MEEi Encrypted Call · Anti-Capture Guard Ready
            </p>
          </div>

          <div className="relative flex items-center justify-center">
            <span className="absolute w-36 h-36 rounded-full border border-[#e5f362]/45 call-pulse-1" />
            <span className="absolute w-36 h-36 rounded-full border border-emerald-400/35 call-pulse-2" />
            <img
              src={
                incomingCall.callerAvatar ||
                getFallbackAvatar(incomingCall.callerName)
              }
              alt={incomingCall.callerName}
              className="w-28 h-28 rounded-full object-cover ring-4 ring-white/25 shadow-2xl relative z-10"
            />
          </div>

          <div className="w-full flex items-center justify-around">
            <button
              type="button"
              onClick={declineIncomingCall}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-xl">
                <PhoneOff className="w-6 h-6" />
              </span>
              <span className="text-xs font-semibold text-rose-200">Decline</span>
            </button>

            <button
              type="button"
              onClick={acceptIncomingCall}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black flex items-center justify-center shadow-xl animate-pulse">
                <PhoneCall className="w-6 h-6" />
              </span>
              <span className="text-xs font-bold text-[#e5f362]">Accept</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SCREEN 3: LIVE VOICE / VIDEO CALL OVERLAY + ANTI-CAPTURE SHIELD   */}
      {/* ================================================================= */}
      {activeCallMeta && (
        <div className="absolute inset-0 z-50 video-live-backdrop text-white flex flex-col justify-between pt-11 pb-6 px-4 overflow-hidden">
          {/* Remote Video Stage */}
          <div
            className={`absolute inset-0 transition-all duration-200 ${
              captureShieldCurtain ? 'call-media-shielded' : ''
            }`}
          >
            {isCallVideoOn &&
              (hasRemoteVideoStream ? (
                <video
                  ref={remoteVideoElRef}
                  autoPlay
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <img
                  src={activeCallMeta.peerAvatar}
                  alt={activeCallMeta.peerName}
                  className="absolute inset-0 w-full h-full object-cover opacity-85"
                />
              ))}
            {isCallVideoOn && (
              <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90" />
            )}
          </div>

          {/* Diagonal Anti-Capture Watermark Grid */}
          <div className="pointer-events-none absolute inset-0 z-10 anti-capture-watermark-grid flex flex-col justify-between py-24 px-4 opacity-55">
            <div className="flex justify-between text-[8.5px] font-mono tracking-widest text-white/25 uppercase -rotate-12">
              <span>MEEi SECURE CALL · NO CAPTURE</span>
              <span>FLAG_SECURE · BLOCKED</span>
            </div>
            <div className="flex justify-center text-[9.5px] font-mono tracking-[0.2em] text-white/20 uppercase -rotate-12">
              <span>PROTECTED VOICE &amp; VIDEO STREAM</span>
            </div>
            <div className="flex justify-between text-[8.5px] font-mono tracking-widest text-white/25 uppercase -rotate-12">
              <span>SCREENSHOT SHIELD</span>
              <span>MEEi ANTI-CAPTURE ACTIVE</span>
            </div>
          </div>

          {/* Privacy Blackout Curtain when Screenshot / Recording / Blur Triggered */}
          {captureShieldCurtain && (
            <div className="absolute inset-0 z-30 bg-[#050609]/96 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center">
              <div className="w-15 h-15 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-400 flex items-center justify-center mb-3 shadow-lg">
                <ShieldOff className="w-8 h-8" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-[9.5px] font-mono uppercase tracking-widest text-rose-300 mb-2">
                Anti-Capture Shield Triggered
              </span>
              <h4 className="text-sm font-bold text-white mb-1.5">
                {captureShieldCurtain.title}
              </h4>
              <p className="text-[11px] text-white/70 max-w-[260px] leading-relaxed mb-4">
                {captureShieldCurtain.desc}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCaptureShieldCurtain(null)}
                  className="px-4 py-2 rounded-full bg-[#e5f362] text-black text-xs font-bold hover:brightness-105"
                >
                  Resume Protected View
                </button>
                <button
                  type="button"
                  onClick={() => endActiveCall(true)}
                  className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-rose-500/30 text-white text-xs font-semibold border border-white/15"
                >
                  End Call
                </button>
              </div>
            </div>
          )}

          {/* Top Call Header + Anti-Capture Status & Simulation Triggers */}
          <div className="relative z-20 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 backdrop-blur-md border border-emerald-400/35 text-[9px] font-mono uppercase tracking-wider text-emerald-300 mb-2 shield-active-pulse">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>Anti-Screenshot &amp; Anti-Recording Active</span>
            </div>

            <span className="px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[9px] font-mono uppercase tracking-widest text-[#e5f362] mb-1">
              {isCallVideoOn ? 'MEEi 1080p HD Video Call' : 'MEEi HD Voice Call'}
            </span>
            <h3 className="text-xl font-bold tracking-tight">
              {activeCallMeta.peerName}
            </h3>
            <p className="text-xs text-white/75 font-mono mt-0.5">
              {formattedCallTimer}
            </p>

            {isVipSubscribed && isCallVideoOn && (
              <div className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/55 border border-amber-400/40 text-[10px]">
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  VIP Left: {formatShortMmSs(totalVideoLeftSec)}
                </span>
                <button
                  type="button"
                  onClick={() => setShowVideoQuotaModal('out_of_minutes')}
                  className="px-2 py-0.5 rounded-full bg-amber-400 text-black font-bold text-[9.5px]"
                >
                  +20m ₹{EXTRA_VIDEO_PACK_INR}
                </button>
              </div>
            )}

            <div className="mt-2 flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerAntiCaptureCurtain(
                    'Screenshot blocked during active call',
                    'Screen capture & recording blocked during active call. Call visuals are masked (FLAG_SECURE / anti-capture shield active).',
                    4200
                  );
                  onShowToast('Screenshot blocked by Call Shield');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 hover:bg-rose-500/25 border border-white/15 text-[9.5px] font-semibold text-white/85"
              >
                <CameraOff className="w-3 h-3 text-rose-400" />
                <span>Test Screenshot</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerAntiCaptureCurtain(
                    'Screen recording blocked during active call',
                    'Screen capture & recording blocked during active call. Call stream is masked until recording stops.',
                    4500
                  );
                  onShowToast('Screen recording blocked by Call Shield');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 hover:bg-rose-500/25 border border-white/15 text-[9.5px] font-semibold text-white/85"
              >
                <Disc className="w-3 h-3 text-rose-400" />
                <span>Test Screen Record</span>
              </button>
            </div>
          </div>

          {/* Voice Centerpiece Avatar */}
          {!isCallVideoOn && (
            <div
              className={`relative z-20 flex items-center justify-center my-auto ${
                captureShieldCurtain ? 'call-media-shielded' : ''
              }`}
            >
              <div className="relative flex items-center justify-center">
                <span className="absolute w-32 h-32 rounded-full border border-[#e5f362]/40 call-pulse-1" />
                <span className="absolute w-32 h-32 rounded-full border border-emerald-400/30 call-pulse-2" />
                <img
                  src={activeCallMeta.peerAvatar}
                  alt={activeCallMeta.peerName}
                  className="w-24 h-24 rounded-full object-cover ring-4 ring-white/20 shadow-2xl relative z-10"
                />
              </div>
            </div>
          )}

          {/* Video PiP Self Preview */}
          {isCallVideoOn && (
            <div
              className={`relative z-20 self-end w-22 h-28 rounded-2xl overflow-hidden border-2 border-white/30 shadow-2xl bg-slate-900 my-auto mb-2 ${
                captureShieldCurtain ? 'call-media-shielded' : ''
              }`}
            >
              {hasLocalVideoStream ? (
                <video
                  ref={localVideoElRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 flex flex-col items-center justify-center text-center p-2">
                  <UserIcon className="w-6 h-6 text-white/60 mb-1" />
                  <span className="text-[9px] font-semibold text-white/75">
                    MEEi Cam
                  </span>
                </div>
              )}
              <span className="absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-emerald-400" />
            </div>
          )}

          {/* Call Action Controls Bar */}
          <div className="relative z-20 bg-black/60 backdrop-blur-xl border border-white/15 rounded-full px-4 py-2 flex items-center justify-around shadow-2xl">
            <button
              type="button"
              onClick={toggleCallMute}
              className="flex flex-col items-center gap-1 text-white/85 hover:text-white"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  isCallMuted
                    ? 'bg-rose-500 text-white'
                    : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                {isCallMuted ? (
                  <MicOff className="w-4.5 h-4.5" />
                ) : (
                  <Mic className="w-4.5 h-4.5" />
                )}
              </span>
              <span className="text-[9.5px]">Mute</span>
            </button>

            <button
              type="button"
              onClick={toggleCallVideo}
              className="flex flex-col items-center gap-1 text-white/85 hover:text-white"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  isCallVideoOn
                    ? 'bg-[#e5f362] text-black'
                    : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                {isCallVideoOn ? (
                  <Video className="w-4.5 h-4.5" />
                ) : (
                  <VideoOff className="w-4.5 h-4.5" />
                )}
              </span>
              <span className="text-[9.5px]">Camera</span>
            </button>

            <button
              type="button"
              onClick={() => onShowToast('HD Speaker Active')}
              className="flex flex-col items-center gap-1 text-white/85 hover:text-white"
            >
              <span className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
                <Volume2 className="w-4.5 h-4.5" />
              </span>
              <span className="text-[9.5px]">Speaker</span>
            </button>

            <button
              type="button"
              onClick={() => endActiveCall(true)}
              className="flex flex-col items-center gap-1 text-rose-300 hover:text-rose-200"
            >
              <span className="w-10 h-10 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg">
                <PhoneOff className="w-4.5 h-4.5" />
              </span>
              <span className="text-[9.5px]">End</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SCREEN 4: STORY VIEWER MODAL                                      */}
      {/* ================================================================= */}
      {storyIndex !== null && showcaseContacts[storyIndex] && (
        <div className="absolute inset-0 bg-black z-50 flex flex-col justify-between pt-11 pb-5 px-4 text-white">
          <div className="flex items-center gap-1.5 mb-2">
            {showcaseContacts.map((c, idx) => (
              <div
                key={c.id}
                className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden"
              >
                <div
                  key={`${c.id}_${storyIndex}`}
                  className={`h-full bg-white ${
                    idx < storyIndex
                      ? 'w-full'
                      : idx === storyIndex
                      ? 'animate-story-progress'
                      : 'w-0'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between z-20">
            <div className="flex items-center gap-2.5">
              <img
                src={showcaseContacts[storyIndex].avatar}
                alt={showcaseContacts[storyIndex].fullName}
                className="w-8.5 h-8.5 rounded-full object-cover ring-2 ring-white/70"
              />
              <div>
                <div className="text-sm font-semibold leading-tight">
                  {showcaseContacts[storyIndex].fullName}
                </div>
                <div className="text-[10.5px] text-white/65">
                  {showcaseContacts[storyIndex].storyTime}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStoryIndex(null)}
              className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <div className="relative flex-1 my-3 rounded-3xl overflow-hidden bg-zinc-900 flex items-center justify-center">
            <img
              src={showcaseContacts[storyIndex].storyImg}
              alt="Story"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 flex">
              <button
                type="button"
                aria-label="Previous Story"
                onClick={() => setStoryIndex((i) => (i && i > 0 ? i - 1 : i))}
                className="w-1/2 h-full"
              />
              <button
                type="button"
                aria-label="Next Story"
                onClick={() =>
                  setStoryIndex((i) =>
                    i !== null && i < showcaseContacts.length - 1
                      ? i + 1
                      : null
                  )
                }
                className="w-1/2 h-full"
              />
            </div>
            <div className="absolute bottom-4 inset-x-4 text-center bg-black/55 backdrop-blur-md px-3.5 py-2 rounded-2xl text-xs font-medium">
              {showcaseContacts[storyIndex].storyCaption}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const txt = storyReplyText.trim();
              if (!txt || storyIndex === null) return;
              const targetContact = showcaseContacts[storyIndex];
              appendShowcaseMessage(targetContact.id, {
                id: `sr_${Date.now()}`,
                type: 'text',
                sender: 'me',
                text: `Replied to story: "${txt}"`,
                time: 'Just Now',
              });
              setStoryReplyText('');
              setStoryIndex(null);
              openShowcaseChat(targetContact);
            }}
            className="flex items-center gap-2 z-20"
          >
            <input
              type="text"
              value={storyReplyText}
              onChange={(e) => setStoryReplyText(e.target.value)}
              placeholder="Reply to story..."
              className="flex-1 bg-white/15 border border-white/15 rounded-full px-4 py-2 text-xs text-white placeholder-white/60 outline-none"
            />
            <button
              type="submit"
              className="p-2.5 rounded-full bg-[#e5f362] text-black hover:brightness-105"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* SCREEN 5: 1x ONE VIEW RECIPIENT MODAL                             */}
      {/* ================================================================= */}
      {oneViewModalMsg && (
        <div className="absolute inset-0 bg-black/95 backdrop-blur-xl z-50 flex flex-col justify-between pt-12 pb-6 px-4 text-white">
          <div className="space-y-2">
            <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#e5f362] transition-all duration-300"
                style={{
                  width: oneViewExpired
                    ? '0%'
                    : `${Math.min(100, (oneViewRemainingSec / 5) * 100)}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#e5f362] text-black text-[9.5px] font-extrabold uppercase">
                  1x One View
                </span>
                <span className="font-mono text-xs font-bold text-[#e5f362]">
                  {oneViewExpired
                    ? oneViewModalMsg.kind === 'video'
                      ? 'Deleted'
                      : 'Expired'
                    : `${oneViewRemainingSec}s left`}
                </span>
              </div>
              <button
                type="button"
                onClick={closeOneViewModal}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
              >
                Close
              </button>
            </div>
          </div>

          <div className="relative flex-1 my-4 rounded-3xl overflow-hidden bg-[#12131a] border border-white/15 flex items-center justify-center shadow-2xl">
            {oneViewExpired ? (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-400 flex items-center justify-center mb-3">
                  <Trash2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-white mb-1">
                  {oneViewModalMsg.kind === 'video'
                    ? '1x Video Auto-Deleted'
                    : '5s One View Ended'}
                </h4>
                <p className="text-xs text-white/60 max-w-[230px]">
                  This media has been viewed and automatically locked/removed.
                </p>
              </div>
            ) : oneViewModalMsg.kind === 'video' ? (
              oneViewModalMsg.mediaUrl ? (
                <video
                  ref={oneViewVideoRef}
                  src={oneViewModalMsg.mediaUrl}
                  autoPlay
                  playsInline
                  controls
                  onEnded={() => {
                    setOneViewExpired(true);
                    markOneViewConsumed(oneViewModalMsg, true);
                    onShowToast('1x Video finished & auto-deleted');
                  }}
                  className="w-full h-full object-cover bg-black"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#1b2236] via-[#281d38] to-[#13292b]">
                  <div className="w-18 h-18 rounded-full bg-[#e5f362]/15 border border-[#e5f362]/40 flex items-center justify-center mb-3">
                    <PlayCircle className="w-10 h-10 text-[#e5f362]" />
                  </div>
                  <div className="text-sm font-bold text-white mb-1">
                    {oneViewModalMsg.fileName}
                  </div>
                  <p className="text-[11px] text-white/70 max-w-[220px]">
                    Playing full video once... Auto-deletes upon completion.
                  </p>
                  <div className="w-44 h-2 bg-white/15 rounded-full overflow-hidden mt-4">
                    <div
                      className="h-full bg-[#e5f362] transition-all duration-150"
                      style={{ width: `${simVideoPct}%` }}
                    />
                  </div>
                </div>
              )
            ) : ['photo', 'png', 'gif'].includes(oneViewModalMsg.kind || '') ? (
              <img
                src={
                  oneViewModalMsg.mediaUrl ||
                  ATTACHMENT_PRESETS.photo.mediaUrl
                }
                alt="One View"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-[#e5f362]/15 border border-[#e5f362]/40 flex items-center justify-center mb-3">
                  <FileText className="w-8 h-8 text-[#e5f362]" />
                </div>
                <div className="text-sm font-bold text-white mb-1">
                  {oneViewModalMsg.fileName}
                </div>
                <div className="text-[11px] text-white/60 mb-3">
                  {oneViewModalMsg.meta} · 5s One View Attachment
                </div>
                <span className="px-3 py-1 rounded-full bg-white/10 text-[10px] text-[#e5f362] font-mono">
                  Auto-locks when timer hits 0s
                </span>
              </div>
            )}
          </div>

          <p className="text-center text-[10.5px] text-white/65">
            Photos &amp; files expire after 5s; Videos auto-delete after 1 full play.
          </p>
        </div>
      )}

      {/* ================================================================= */}
      {/* ADD NEW CHAT / LIVE DIRECTORY MODAL                               */}
      {/* ================================================================= */}
      {showAddModal && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="w-full bg-[#181920] border border-white/15 rounded-3xl p-4 text-white shadow-2xl max-h-[85%] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">New Chat on MEEi</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-full hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user ? (
              <div className="mb-4">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#e5f362] mb-2">
                  Live MEEi Users Directory
                </p>
                {realConversationItems.length === 0 ? (
                  <p className="text-xs text-white/55 bg-white/5 border border-white/10 rounded-xl p-3">
                    No other signed-in MEEi users online yet. Open another session with a different Gmail account to message &amp; call live!
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[160px] overflow-y-auto no-scrollbar">
                    {realConversationItems.map((peer) => (
                      <button
                        key={peer.peerUid}
                        type="button"
                        onClick={() => {
                          setShowAddModal(false);
                          openRealPeerChat(peer);
                        }}
                        className="w-full flex items-center justify-between gap-2 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={peer.avatar}
                            alt={peer.fullName}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {peer.fullName}
                            </p>
                            <p className="text-[10px] text-emerald-400">
                              {peer.online ? 'Online now' : 'Available for DM'}
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-full bg-[#e5f362] text-black text-[10px] font-bold shrink-0">
                          Chat
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-xs space-y-2">
                <div className="flex items-center gap-1.5 text-amber-200 font-semibold">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Sign in to DM &amp; Call real users</span>
                </div>
                <button
                  type="button"
                  onClick={handleQuickGmailSignIn}
                  className="w-full py-2 rounded-xl bg-[#e5f362] text-black font-bold text-xs"
                >
                  Continue with Gmail
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-white/10">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/50 mb-2">
                Add Quick Contact Thread
              </p>
              <form onSubmit={handleAddCustomShowcaseContact} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={customPeerName}
                  onChange={(e) => setCustomPeerName(e.target.value)}
                  placeholder="Contact Name (e.g. Aarav Sharma)"
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#e5f362]"
                />
                <input
                  type="text"
                  required
                  value={customPeerMsg}
                  onChange={(e) => setCustomPeerMsg(e.target.value)}
                  placeholder="First Message (e.g. Hey! How is your week going?)"
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#e5f362]"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-white text-black font-semibold text-xs hover:opacity-90"
                >
                  Start Chat
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* VIP Creator Video Call Quota / Top-Up Modal (10m/day free + ₹100 / 20 mins) */}
      {showVideoQuotaModal !== 'none' && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-[330px] rounded-3xl bg-[#161210] border border-amber-400/45 p-4 text-white space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full golden-shine-btn flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    {showVideoQuotaModal === 'need_vip'
                      ? 'Golden VIP Video Call'
                      : 'Video Call Minutes Top-Up'}
                  </h4>
                  <p className="text-[10.5px] text-amber-300">
                    10 mins/day VIP · Extra 20 mins ₹{EXTRA_VIDEO_PACK_INR}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVideoQuotaModal('none')}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {showVideoQuotaModal === 'need_vip' ? (
              <div className="space-y-3">
                <p className="text-xs text-stone-300 leading-relaxed">
                  Subscribe to <strong className="text-amber-300">{profileName} Golden VIP</strong> to unlock{' '}
                  <strong>10 mins/day</strong> creator video calls, SVIP User ID changes (2x/month), Golden Shine badge, and priority Direct Inbox access.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowVideoQuotaModal('none');
                    onOpenVipUpgrade?.();
                  }}
                  className="w-full min-h-[42px] rounded-full golden-shine-btn text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Crown className="w-4 h-4" />
                  <span>Activate Golden VIP</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10">
                    <p className="text-[10px] text-stone-400">Daily 10m Left</p>
                    <p className="font-mono font-bold text-amber-300 mt-0.5 tabular-nums">
                      {formatShortMmSs(Math.max(0, dailyFreeVideoLeftSec - sessionConsumedVideoSec))}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10">
                    <p className="text-[10px] text-stone-400">Extra Pack Left</p>
                    <p className="font-mono font-bold text-emerald-300 mt-0.5 tabular-nums">
                      {formatShortMmSs(Math.max(0, extraVideoLeftSec))}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-stone-300 leading-snug">
                  Daily 10 minutes finish hone par aap sirf <strong>₹100</strong> me{' '}
                  <strong>20 extra video call minutes</strong> add kar sakte ho.
                </p>

                <button
                  type="button"
                  disabled={buyingVideoPack}
                  onClick={async () => {
                    setBuyingVideoPack(true);
                    await onBuyExtraVideoPack?.();
                    setBuyingVideoPack(false);
                    setShowVideoQuotaModal('none');
                  }}
                  className="w-full min-h-[42px] rounded-full golden-shine-btn text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Video className="w-4 h-4" />
                  <span>
                    {buyingVideoPack
                      ? 'Adding 20 Mins...'
                      : `Buy 20 Minutes · ₹${EXTRA_VIDEO_PACK_INR}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
