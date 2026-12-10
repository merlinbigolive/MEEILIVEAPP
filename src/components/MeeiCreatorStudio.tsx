import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  boostPkInviteScore,
  ChatDirectoryUserRecord,
  CreatorStudioMode,
  getMeeiPublicId,
  hashPrivateRoomCode,
  LiveRoomJoinRequestRecord,
  LiveRoomMessageRecord,
  LiveRoomRecord,
  OWN_COUNTRY_CODE,
  PkInviteRecord,
  respondLiveRoomJoinRequest,
  respondPkInvite,
  SaMarqueeConfig,
  SaModerationRecord,
  sendLiveRoomJoinRequest,
  sendLiveRoomMessage,
  sendPkInvite,
  SharedGiftRecord,
  startLiveRoomSession,
  subscribeToChatDirectory,
  subscribeToLiveRoomJoinRequests,
  subscribeToLiveRoomMessages,
  subscribeToPublicLiveRooms,
  subscribeToUserPkInvites,
  updateLiveRoomSession,
} from '../firebase';
import { ResilientImage } from './ResilientImage';

export type StudioScreenId =
  | 'live_setup'
  | 'creator_live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

interface MeeiCreatorStudioProps {
  user: User | null;
  profileName: string;
  profileAvatar: string;
  initialScreen?: StudioScreenId;
  watchingRoom?: LiveRoomRecord | null;
  sharedGifts?: SharedGiftRecord[];
  saMarquee?: SaMarqueeConfig;
  saModerations?: SaModerationRecord[];
  onClose: () => void;
  onShowToast: (msg: string) => void;
  onLiveStarted?: (room: LiveRoomRecord) => void;
  onLiveEnded?: (roomId: string) => void;
}

interface CameraFilterPreset {
  id: string;
  name: string;
  badge: string;
  overlayStyle: string;
  avatarFilter: string;
  defaultSmooth: number;
  defaultBright: number;
  defaultWarmth: number;
  defaultContrast: number;
}

const CAMERA_FILTERS: CameraFilterPreset[] = [
  {
    id: 'auto_beauty',
    name: 'Auto Silk',
    badge: 'Auto Best',
    overlayStyle:
      'radial-gradient(circle at 50% 36%, rgba(255, 240, 224, 0.18), rgba(245, 214, 128, 0.08) 58%, transparent 78%)',
    avatarFilter: 'saturate(1.12)',
    defaultSmooth: 62,
    defaultBright: 106,
    defaultWarmth: 12,
    defaultContrast: 104,
  },
  {
    id: 'porcelain_glow',
    name: 'Porcelain',
    badge: 'Flawless',
    overlayStyle:
      'radial-gradient(circle at 50% 34%, rgba(255, 248, 244, 0.24), rgba(255, 218, 224, 0.09) 62%, transparent 80%)',
    avatarFilter: 'saturate(1.06)',
    defaultSmooth: 74,
    defaultBright: 112,
    defaultWarmth: 6,
    defaultContrast: 102,
  },
  {
    id: 'golden_hour',
    name: 'Golden Hour',
    badge: 'Warm Luxe',
    overlayStyle:
      'linear-gradient(145deg, rgba(245, 214, 128, 0.24), rgba(173, 127, 34, 0.14), transparent 70%)',
    avatarFilter: 'saturate(1.22)',
    defaultSmooth: 55,
    defaultBright: 105,
    defaultWarmth: 20,
    defaultContrast: 105,
  },
  {
    id: 'rosy_radiance',
    name: 'Rosy Glow',
    badge: 'Peach',
    overlayStyle:
      'radial-gradient(circle at 50% 38%, rgba(255, 198, 206, 0.22), rgba(245, 214, 128, 0.08) 64%, transparent 78%)',
    avatarFilter: 'saturate(1.18)',
    defaultSmooth: 68,
    defaultBright: 108,
    defaultWarmth: 14,
    defaultContrast: 103,
  },
  {
    id: 'espresso_glow',
    name: 'Espresso Velvet',
    badge: 'Studio',
    overlayStyle:
      'radial-gradient(circle at 50% 36%, rgba(229, 185, 92, 0.26), rgba(29, 18, 12, 0.22) 72%)',
    avatarFilter: 'saturate(1.10)',
    defaultSmooth: 52,
    defaultBright: 103,
    defaultWarmth: 18,
    defaultContrast: 108,
  },
  {
    id: 'crisp_hd',
    name: 'Crisp HD',
    badge: '1080p',
    overlayStyle:
      'radial-gradient(circle at 50% 38%, rgba(255, 255, 255, 0.10), transparent 68%)',
    avatarFilter: 'saturate(1.08)',
    defaultSmooth: 38,
    defaultBright: 104,
    defaultWarmth: 4,
    defaultContrast: 112,
  },
  {
    id: 'soft_portrait',
    name: 'Soft Portrait',
    badge: 'Dreamy',
    overlayStyle:
      'radial-gradient(circle at 50% 38%, rgba(252, 233, 178, 0.22), rgba(17, 10, 7, 0.12) 72%)',
    avatarFilter: 'saturate(1.08)',
    defaultSmooth: 70,
    defaultBright: 107,
    defaultWarmth: 10,
    defaultContrast: 100,
  },
  {
    id: 'studio_warm',
    name: 'Studio Warm',
    badge: 'Stage',
    overlayStyle:
      'linear-gradient(to top, rgba(207, 160, 62, 0.22), transparent 55%), radial-gradient(circle at 50% 35%, rgba(229, 185, 92, 0.18), transparent 65%)',
    avatarFilter: 'saturate(1.15)',
    defaultSmooth: 50,
    defaultBright: 104,
    defaultWarmth: 16,
    defaultContrast: 106,
  },
  {
    id: 'natural',
    name: 'Natural',
    badge: 'Raw',
    overlayStyle: 'none',
    avatarFilter: 'none',
    defaultSmooth: 0,
    defaultBright: 100,
    defaultWarmth: 0,
    defaultContrast: 100,
  },
];

const EMOJI_CATEGORIES: Record<string, string[]> = {
  Popular: ['🔥', '👑', '💎', '🎁', '❤️', '✨', '🎶', '👏', '🙌', '😍', '🥳', '💯'],
  Faces: ['😀', '😎', '🤩', '🥺', '😂', '🥰', '😇', '🤔', '😮', '😴', '🤗', '🫡'],
  Stage: ['🎤', '🎧', '🎸', '🎹', '🥁', '🏆', '🚀', '⚡', '🌟', '🎉', '🥂', '🌹'],
};

const FREE_GIFTS = [
  { id: 'fg1', icon: '🌹', name: 'Espresso Rose', label: 'FREE', points: 15 },
  { id: 'fg2', icon: '👏', name: 'Studio Applause', label: 'FREE', points: 25 },
  { id: 'fg3', icon: '☕', name: 'Golden Mocha', label: 'FREE', points: 40 },
  { id: 'fg4', icon: '✨', name: 'Ivory Spark', label: 'FREE', points: 60 },
];

const PAID_GIFTS = [
  { id: 'pg1', icon: '👑', name: 'Sovereign Crown', label: '500 Coins', points: 500 },
  { id: 'pg2', icon: '💎', name: 'Royal Diamond', label: '1,200 Coins', points: 1200 },
  { id: 'pg3', icon: '🚀', name: 'Gold Cruiser', label: '3,000 Coins', points: 3000 },
  { id: 'pg4', icon: '🏆', name: 'MEEi Trophy', label: '5,000 Coins', points: 5000 },
];

const LIVE_CATEGORIES = ['Chatting', 'Music', 'Gaming', 'Dance', 'Talk Show', 'Travel'];

const SAMPLE_CREATORS_POOL = [
  { id: 'c1', uid: 'sample_zara', name: 'Zara Beats', publicId: 'MEEI-492011', viewers: '1.2K' },
  { id: 'c2', uid: 'sample_kabir', name: 'Kabir Acoustic', publicId: 'MEEI-773104', viewers: '840' },
  { id: 'c3', uid: 'sample_elena', name: 'Elena Vibe', publicId: 'MEEI-610298', viewers: '2.4K' },
];

const OFFICIAL_COUNTRIES = [
  { code: 'IN', name: 'India', tzLabel: 'IST (UTC+5:30)' },
  { code: 'AE', name: 'UAE', tzLabel: 'GST (UTC+4:00)' },
  { code: 'US', name: 'USA', tzLabel: 'EST (UTC-5:00)' },
  { code: 'UK', name: 'UK', tzLabel: 'GMT (UTC+0:00)' },
  { code: 'ID', name: 'Indonesia', tzLabel: 'WIB (UTC+7:00)' },
];

const OFFICIAL_HOSTS_BY_COUNTRY: Record<
  string,
  { id: string; name: string; publicId: string; tier: string }[]
> = {
  IN: [
    { id: 'oh_in1', name: 'Rohan Malhotra', publicId: 'MEEI-901122', tier: 'Gold Host #2' },
    { id: 'oh_in2', name: 'Ananya Kapoor', publicId: 'MEEI-901455', tier: 'Platinum Host #1' },
  ],
  AE: [
    { id: 'oh_ae1', name: 'Tariq Al-Mansoor', publicId: 'MEEI-334910', tier: 'Diamond Host #1' },
    { id: 'oh_ae2', name: 'Layla Noor', publicId: 'MEEI-334988', tier: 'Gold Host #4' },
  ],
  US: [{ id: 'oh_us1', name: 'Chloe Carter', publicId: 'MEEI-119402', tier: 'Platinum Host #3' }],
  UK: [{ id: 'oh_uk1', name: 'Oliver Vance', publicId: 'MEEI-228410', tier: 'Gold Host #2' }],
  ID: [{ id: 'oh_id1', name: 'Dimas Pratama', publicId: 'MEEI-552019', tier: 'Platinum Host #1' }],
};

interface ViewerItem {
  name: string;
  publicId: string;
  kind: 'REAL_USER' | 'BOT_SYS';
  muted: boolean;
  isAdmin: boolean;
}

interface LocalLiveChatItem {
  id: string;
  user: string;
  publicId: string;
  kind: 'REAL_USER' | 'BOT_SYS';
  text: string;
}

interface LocalMultiPkParticipant {
  id: string;
  name: string;
  publicId: string;
  team: 'Team A' | 'Team B';
  status: 'accepted' | 'invited';
  mic: boolean;
  score: number;
}

interface ActivePkBattleState {
  inviteId?: string;
  isReal: boolean;
  opponentName: string;
  opponentPublicId: string;
  modeLabel: string;
  myScore: number;
  opponentScore: number;
  remainingSec: number;
  punishmentRule?: string;
  ended: boolean;
}

function formatTimer(secTotal: number): string {
  const s = Math.max(0, Math.floor(secTotal));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const MeeiCreatorStudio: React.FC<MeeiCreatorStudioProps> = ({
  user,
  profileName,
  profileAvatar,
  initialScreen = 'live_setup',
  watchingRoom = null,
  sharedGifts = [],
  saMarquee,
  saModerations = [],
  onClose,
  onShowToast,
  onLiveStarted,
  onLiveEnded,
}) => {
  const effectiveName = user?.displayName || profileName || 'Aarav Sharma';
  const effectiveAvatar = user?.photoURL || profileAvatar;
  const effectiveUid = user?.uid || 'local_creator';
  const effectivePublicId = useMemo(
    () => getMeeiPublicId(user?.uid || effectiveName),
    [user?.uid, effectiveName]
  );

  const isViewerMode = Boolean(
    watchingRoom && watchingRoom.hostUid !== effectiveUid
  );

  const [screen, setScreen] = useState<StudioScreenId>(
    watchingRoom ? 'creator_live' : initialScreen
  );
  const [activeRoom, setActiveRoom] = useState<LiveRoomRecord | null>(watchingRoom);

  // Live hardware camera stream (auto-attempts HD webcam for creators, graceful Espresso fallback)
  const [useRealCamera, setUseRealCamera] = useState(!watchingRoom);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Pre-Live Setup state
  const [liveTitle, setLiveTitle] = useState(
    watchingRoom?.title || `${effectiveName}'s Gold Lounge`
  );
  const [liveCategory, setLiveCategory] = useState(watchingRoom?.category || 'Music');
  const [cameraFacing, setCameraFacing] = useState<'Front' | 'Back'>('Front');
  const [cameraOn, setCameraOn] = useState(watchingRoom ? watchingRoom.cameraOn : true);
  const [micOn, setMicOn] = useState(watchingRoom ? watchingRoom.micOn : true);
  const [beautyGlow, setBeautyGlow] = useState(true);
  const [mirrorFrontCam, setMirrorFrontCam] = useState(true);
  const [hdStream, setHdStream] = useState(true);
  const [selectedFilterId, setSelectedFilterId] = useState(
    watchingRoom?.filterId || 'auto_beauty'
  );
  const [hasUserPickedFilter, setHasUserPickedFilter] = useState(false);
  const [skinSmooth, setSkinSmooth] = useState(62);
  const [faceBrightness, setFaceBrightness] = useState(106);
  const [warmth, setWarmth] = useState(12);
  const [contrast, setContrast] = useState(104);
  const [faceRingLight, setFaceRingLight] = useState(true);
  const [showBeautyTray, setShowBeautyTray] = useState(false);

  // Full-Screen Live state
  const [isFollowing, setIsFollowing] = useState(false);
  const [totalViewers, setTotalViewers] = useState(watchingRoom?.viewerCount || 788);
  const [roomNotice] = useState(`Welcome to ${effectiveName}'s Gold Lounge!`);
  const [messageInput, setMessageInput] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeEmojiTab, setActiveEmojiTab] = useState<string>('Popular');
  const [guestLayout, setGuestLayout] = useState<'Picture-in-Picture' | 'Split Grid'>(
    'Picture-in-Picture'
  );
  const [guestRequests, setGuestRequests] = useState([
    { id: 'gr1', name: 'Tanya Kapoor', publicId: 'MEEI-741022' },
    { id: 'gr2', name: 'Harsh Vardhan', publicId: 'MEEI-741889' },
  ]);
  const [activeGuests, setActiveGuests] = useState<{ id: string; name: string; publicId: string }[]>(
    []
  );
  const [viewers, setViewers] = useState<ViewerItem[]>([
    { name: 'Rohan_99', publicId: 'MEEI-882910', kind: 'REAL_USER', muted: false, isAdmin: false },
    { name: 'MeeraMusic', publicId: 'MEEI-449102', kind: 'REAL_USER', muted: false, isAdmin: true },
    { name: 'Karan_Delhi', publicId: 'MEEI-850114', kind: 'REAL_USER', muted: false, isAdmin: false },
    { name: 'Neha_Vibes', publicId: 'MEEI-671209', kind: 'REAL_USER', muted: false, isAdmin: false },
    { name: 'BOT-SYS-01', publicId: 'BOT-SYS-01', kind: 'BOT_SYS', muted: false, isAdmin: false },
    { name: 'BOT-SYS-02', publicId: 'BOT-SYS-02', kind: 'BOT_SYS', muted: false, isAdmin: false },
  ]);
  const [localMessages, setLocalMessages] = useState<LocalLiveChatItem[]>([
    {
      id: 'm1',
      user: 'Rohan_99',
      publicId: 'MEEI-882910',
      kind: 'REAL_USER',
      text: 'Full-screen live stream looks super crisp! 🔥',
    },
    {
      id: 'm2',
      user: 'MeeraMusic',
      publicId: 'MEEI-449102',
      kind: 'REAL_USER',
      text: 'Golden Hour tone feels super warm tonight 🎶',
    },
    {
      id: 'm3',
      user: 'BOT-SYS-01',
      publicId: 'BOT-SYS-01',
      kind: 'BOT_SYS',
      text: 'System Notice: Enjoy the live stream & keep chat kind.',
    },
  ]);

  // Firestore synced live rooms, messages, requests, directory, and PK invites
  const [remoteLiveRooms, setRemoteLiveRooms] = useState<LiveRoomRecord[]>([]);
  const [remoteMessages, setRemoteMessages] = useState<LiveRoomMessageRecord[]>([]);
  const [remoteRequests, setRemoteRequests] = useState<LiveRoomJoinRequestRecord[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<ChatDirectoryUserRecord[]>([]);
  const [pkInvites, setPkInvites] = useState<PkInviteRecord[]>([]);

  // 1V1 PK state
  const [receiveNormalPk, setReceiveNormalPk] = useState(true);
  const [receiveOfficialPk, setReceiveOfficialPk] = useState(true);
  const [pkTab, setPkTab] = useState<'normal' | 'official'>('normal');
  const [normalDuration, setNormalDuration] = useState<5 | 10 | 15>(5);
  const [sentNormalTargetId, setSentNormalTargetId] = useState<string | null>(null);
  const [normalExpirySec, setNormalExpirySec] = useState(0);
  const [sampleIncomingStatus, setSampleIncomingStatus] = useState<'pending' | 'accepted' | 'declined'>(
    'pending'
  );
  const [selectedCountry, setSelectedCountry] = useState('AE');
  const [selectedOfficialHostId, setSelectedOfficialHostId] = useState('oh_ae1');
  const [officialDate, setOfficialDate] = useState('2026-12-09');
  const [officialTime, setOfficialTime] = useState('21:00');
  const [officialDuration, setOfficialDuration] = useState<10 | 15 | 20>(15);
  const [officialSent, setOfficialSent] = useState(false);
  const [officialExpirySec, setOfficialExpirySec] = useState(0);

  // Active 1V1 / Punishment PK battle overlay inside Creator Live
  const [activePkBattle, setActivePkBattle] = useState<ActivePkBattleState | null>(null);

  // Multi PK state
  const [multiSlotLimit, setMultiSlotLimit] = useState<2 | 4 | 6>(4);
  const [multiArrangement, setMultiArrangement] = useState<
    'Team A vs Team B' | 'Solo Free-For-All'
  >('Team A vs Team B');
  const [multiBattleRunning, setMultiBattleRunning] = useState(false);
  const [multiTimerSec, setMultiTimerSec] = useState(300);
  const [multiShowResult, setMultiShowResult] = useState(false);
  const [multiParticipants, setMultiParticipants] = useState<LocalMultiPkParticipant[]>([
    {
      id: 'mp1',
      name: `${effectiveName} (Host)`,
      publicId: effectivePublicId,
      team: 'Team A',
      status: 'accepted',
      mic: true,
      score: 8900,
    },
    {
      id: 'mp2',
      name: 'Zara Beats',
      publicId: 'MEEI-492011',
      team: 'Team A',
      status: 'accepted',
      mic: true,
      score: 5900,
    },
    {
      id: 'mp3',
      name: 'Kabir Acoustic',
      publicId: 'MEEI-773104',
      team: 'Team B',
      status: 'accepted',
      mic: true,
      score: 7400,
    },
    {
      id: 'mp4',
      name: 'Elena Vibe',
      publicId: 'MEEI-610298',
      team: 'Team B',
      status: 'invited',
      mic: false,
      score: 5800,
    },
  ]);

  // Punishment PK state
  const [punishOpponentId, setPunishOpponentId] = useState('c1');
  const [punishTimingMin, setPunishTimingMin] = useState<3 | 5 | 10>(5);
  const [punishPresetId, setPunishPresetId] = useState('preset_a');
  const [punishCustomNote, setPunishCustomNote] = useState(
    'Winner picks a fun acoustic song or tongue-twister challenge!'
  );
  const [punishShowResult, setPunishShowResult] = useState(false);

  // Audio Room state (Audio-Only)
  const [audioTitle] = useState(`${effectiveName}'s Late Night Audio Lounge`);
  const [audioHostMuted, setAudioHostMuted] = useState(false);
  const [audioCommentInput, setAudioCommentInput] = useState('');
  const [audioEmojiOpen, setAudioEmojiOpen] = useState(false);
  const [audioSeats, setAudioSeats] = useState([
    {
      seatNo: 1,
      name: `${effectiveName} (Host)` as string | null,
      publicId: effectivePublicId as string | null,
      muted: false,
      isHost: true,
    },
    { seatNo: 2, name: 'Nikhil Rao', publicId: 'MEEI-204811', muted: false, isHost: false },
    { seatNo: 3, name: 'Sana Khan', publicId: 'MEEI-309122', muted: true, isHost: false },
    { seatNo: 4, name: null, publicId: null, muted: false, isHost: false },
    { seatNo: 5, name: null, publicId: null, muted: false, isHost: false },
    { seatNo: 6, name: null, publicId: null, muted: false, isHost: false },
  ]);
  const [audioSeatRequests, setAudioSeatRequests] = useState([
    { id: 'sr1', name: 'Aryan Verma', publicId: 'MEEI-881203' },
    { id: 'sr2', name: 'Priya Nair', publicId: 'MEEI-881904' },
  ]);
  const [audioComments, setAudioComments] = useState([
    {
      id: 'ac1',
      user: 'Nikhil Rao',
      publicId: 'MEEI-204811',
      text: 'Audio-only room sound is super clean! 🎙️',
    },
    {
      id: 'ac2',
      user: 'Sana Khan',
      publicId: 'MEEI-309122',
      text: 'Love this Espresso & Gold stage ✨',
    },
  ]);

  // Private Audio Room state (Manual 5-digit numeric code, strictly audio-only)
  const [privateDigits, setPrivateDigits] = useState(['', '', '', '', '']);
  const privateDigitRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [privateOpen, setPrivateOpen] = useState(false);
  const [privateLocked, setPrivateLocked] = useState(false);
  const [privateExpired, setPrivateExpired] = useState(false);
  const [privateCapacity, setPrivateCapacity] = useState<4 | 8 | 12>(4);
  const [privateFriendCode, setPrivateFriendCode] = useState('');
  const [privateWrongAttempts, setPrivateWrongAttempts] = useState(0);
  const [privateCooldownSec, setPrivateCooldownSec] = useState(0);
  const [privateJoinRequests, setPrivateJoinRequests] = useState([
    { id: 'jr1', name: 'Devansh Gill', publicId: 'MEEI-662109' },
  ]);
  const [privateCommentInput, setPrivateCommentInput] = useState('');
  const [privateEmojiOpen, setPrivateEmojiOpen] = useState(false);
  const [privateComments, setPrivateComments] = useState([
    {
      id: 'pc1',
      user: 'Riya Sharma',
      publicId: 'MEEI-441092',
      text: 'Private room code check & seat approval active!',
    },
  ]);

  // Modal / Drawer / Confirm Dialog state
  const [activeSheet, setActiveSheet] = useState<
    | { type: 'none' }
    | { type: 'preLiveSettings' }
    | { type: 'viewerBreakdown'; tab: 'All' | 'Real Users' | 'System Bots' }
    | { type: 'viewerProfile'; viewer: ViewerItem; showManage: boolean }
    | { type: 'threeLineMenu' }
    | { type: 'guestLive' }
    | { type: 'pkMenu' }
    | { type: 'gifts'; tab: 'free' | 'paid'; contextLabel: string }
    | { type: 'audioRequests' }
    | { type: 'privateRequests' }
  >({ type: 'none' });

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmText: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);
  const [dismissedWarningTs, setDismissedWarningTs] = useState<string>('');

  const activeHostWarning = useMemo(() => {
    const ids = new Set([
      effectiveUid.toUpperCase(),
      effectivePublicId.toUpperCase(),
      'IN-MEEI01',
    ]);
    const match = saModerations.find(
      (m) => m.warningText && ids.has(m.targetId.toUpperCase())
    );
    if (!match || !match.warningText) return null;
    if (dismissedWarningTs === `${match.targetId}:${match.warningText}`) return null;
    return match;
  }, [saModerations, effectiveUid, effectivePublicId, dismissedWarningTs]);

  const mergedFreeGifts = useMemo(() => {
    const extraFree = sharedGifts
      .filter((g) => g.enabled !== false && (g.price === 0 || g.category === 'Free'))
      .map((g) => ({
        id: g.giftId,
        icon: g.emoji || '🎁',
        name: g.name,
        label: 'FREE',
        points: 50,
      }));
    return [...extraFree, ...FREE_GIFTS];
  }, [sharedGifts]);

  const mergedPaidGifts = useMemo(() => {
    const extraPaid = sharedGifts
      .filter((g) => g.enabled !== false && g.price > 0 && g.category !== 'Free')
      .map((g) => ({
        id: g.giftId,
        icon: g.emoji || '💎',
        name: g.name,
        label: `${g.price.toLocaleString()} Coins`,
        points: g.price,
      }));
    return [...extraPaid, ...PAID_GIFTS];
  }, [sharedGifts]);

  const activeFilter =
    CAMERA_FILTERS.find((f) => f.id === selectedFilterId) || CAMERA_FILTERS[0];

  const applyFilterPreset = (preset: CameraFilterPreset, markPicked = true) => {
    setSelectedFilterId(preset.id);
    setSkinSmooth(preset.defaultSmooth);
    setFaceBrightness(preset.defaultBright);
    setWarmth(preset.defaultWarmth);
    setContrast(preset.defaultContrast);
    if (preset.id === 'natural') {
      setBeautyGlow(false);
    } else {
      setBeautyGlow(true);
    }
    if (markPicked) setHasUserPickedFilter(true);
  };

  // Subscribe to real Firestore liveRooms, chatDirectory, and pkInvites
  useEffect(() => {
    if (!user) return;
    const unsubRooms = subscribeToPublicLiveRooms(
      (rooms) => setRemoteLiveRooms(rooms),
      () => {}
    );
    const unsubDir = subscribeToChatDirectory(
      (users) => setDirectoryUsers(users),
      () => {}
    );
    const unsubPk = subscribeToUserPkInvites(
      user.uid,
      (invites) => setPkInvites(invites),
      () => {}
    );
    return () => {
      unsubRooms();
      unsubDir();
      unsubPk();
    };
  }, [user]);

  // Subscribe to activeRoom messages and join requests when live
  useEffect(() => {
    if (!activeRoom || !user) return;
    const unsubMsgs = subscribeToLiveRoomMessages(
      activeRoom.roomId,
      (msgs) => setRemoteMessages(msgs),
      () => {}
    );
    const unsubReqs = subscribeToLiveRoomJoinRequests(
      activeRoom.roomId,
      (reqs) => setRemoteRequests(reqs),
      () => {}
    );
    return () => {
      unsubMsgs();
      unsubReqs();
    };
  }, [activeRoom, user]);

  // Sync accepted Firestore PK invites automatically into activePkBattle
  useEffect(() => {
    if (!user) return;
    const accepted = pkInvites.find((inv) => inv.status === 'accepted');
    if (accepted) {
      const iAmChallenger = accepted.fromUid === user.uid;
      const myScore = iAmChallenger ? accepted.fromScore : accepted.toScore;
      const oppScore = iAmChallenger ? accepted.toScore : accepted.fromScore;
      const oppName = iAmChallenger ? accepted.toName : accepted.fromName;
      const oppPublicId = iAmChallenger ? accepted.toPublicId : accepted.fromPublicId;
      const remSec = Math.max(0, Math.floor((accepted.expiresAtMs - Date.now()) / 1000));
      setActivePkBattle({
        inviteId: accepted.inviteId,
        isReal: true,
        opponentName: oppName,
        opponentPublicId: oppPublicId,
        modeLabel:
          accepted.pkMode === 'official_1v1'
            ? 'Official 1V1 PK'
            : accepted.pkMode === 'punishment_pk'
            ? 'Punishment PK'
            : '1V1 PK',
        myScore,
        opponentScore: oppScore,
        remainingSec: remSec,
        punishmentRule: accepted.punishmentRule,
        ended: remSec <= 0,
      });
    }
  }, [pkInvites, user]);

  // Timers for 1V1 expiry, Active PK Battle countdown, Multi PK, and Private cooldown
  useEffect(() => {
    const id = setInterval(() => {
      setNormalExpirySec((prev) => {
        if (prev === 1) setSentNormalTargetId(null);
        return prev > 0 ? prev - 1 : 0;
      });
      setOfficialExpirySec((prev) => {
        if (prev === 1) setOfficialSent(false);
        return prev > 0 ? prev - 1 : 0;
      });
      setPrivateCooldownSec((prev) => {
        if (prev === 1) setPrivateWrongAttempts(0);
        return prev > 0 ? prev - 1 : 0;
      });
      if (multiBattleRunning) {
        setMultiTimerSec((prev) => {
          if (prev <= 1) {
            setMultiBattleRunning(false);
            setMultiShowResult(true);
            return 0;
          }
          return prev - 1;
        });
      }
      setActivePkBattle((prev) => {
        if (!prev || prev.ended) return prev;
        if (prev.remainingSec <= 1) {
          return { ...prev, remainingSec: 0, ended: true };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [multiBattleRunning]);

  // High-quality HD camera lifecycle (1080p ideal with graceful fallback to Espresso Studio stage)
  useEffect(() => {
    let active = true;
    const stopTracks = () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    };

    if (!useRealCamera || !cameraOn || (screen !== 'live_setup' && screen !== 'creator_live')) {
      stopTracks();
      return;
    }

    const facingValue = cameraFacing === 'Front' ? 'user' : 'environment';
    const attachStream = (stream: MediaStream) => {
      if (!active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    };

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: facingValue,
            width: hdStream ? { ideal: 1920, min: 1280 } : { ideal: 1280, min: 640 },
            height: hdStream ? { ideal: 1080, min: 720 } : { ideal: 720, min: 480 },
            frameRate: { ideal: 30, min: 24 },
          },
          audio: false,
        })
        .then(attachStream)
        .catch(() => {
          navigator.mediaDevices
            .getUserMedia({ video: { facingMode: facingValue }, audio: false })
            .then(attachStream)
            .catch(() => {
              if (active) {
                setUseRealCamera(false);
              }
            });
        });
    } else {
      setUseRealCamera(false);
    }

    return () => {
      active = false;
      stopTracks();
    };
  }, [useRealCamera, cameraOn, cameraFacing, hdStream, screen]);

  const stopLiveIfHosting = async () => {
    if (activeRoom && activeRoom.hostUid === effectiveUid && activeRoom.status === 'live') {
      const rid = activeRoom.roomId;
      setActiveRoom(null);
      if (user) {
        await updateLiveRoomSession(rid, { status: 'ended' }).catch(() => {});
      }
      onLiveEnded?.(rid);
    }
  };

  const handleGoLive = async (targetMode: CreatorStudioMode = 'live') => {
    // If creator didn't pick a custom filter, auto-enable best default Beauty Studio filter for creator only
    let resolvedFilterId = selectedFilterId;
    if (!hasUserPickedFilter) {
      const autoPreset = CAMERA_FILTERS[0];
      resolvedFilterId = autoPreset.id;
      applyFilterPreset(autoPreset, false);
      setFaceRingLight(true);
    }

    if (user) {
      try {
        const created = await startLiveRoomSession({
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
          title: liveTitle.trim() || `${effectiveName}'s Live Stage`,
          category: liveCategory,
          mode: targetMode,
          isPrivate: targetMode === 'private_room',
          cameraOn: targetMode === 'audio_room' || targetMode === 'private_room' ? false : cameraOn,
          micOn,
          filterId: resolvedFilterId,
          countryCode: OWN_COUNTRY_CODE,
        });
        setActiveRoom(created);
        onLiveStarted?.(created);
      } catch {
        // Fallback smoothly to studio view
      }
    }
    setScreen('creator_live');
    onShowToast(
      hasUserPickedFilter
        ? `You are LIVE with ${activeFilter.name}! (Viewers see natural HD)`
        : 'You are LIVE with Auto Silk Beauty! (Viewers see natural HD)'
    );
  };

  const handleSafeExit = () => {
    setConfirmState({
      title: isViewerMode ? 'Leave Live Stream?' : 'Safe Exit Live Stream?',
      message: isViewerMode
        ? `Leave ${watchingRoom?.hostName || 'creator'}'s live room?`
        : 'End the current live broadcast and return to MEEi?',
      confirmText: isViewerMode ? 'Leave' : 'End & Exit',
      danger: true,
      onConfirm: async () => {
        await stopLiveIfHosting();
        onShowToast('Exited live studio safely');
        onClose();
      },
    });
  };

  const handleSendChatMessage = async () => {
    const clean = messageInput.trim();
    if (!clean) return;
    setMessageInput('');
    setShowEmojiPicker(false);

    if (activeRoom && user) {
      await sendLiveRoomMessage({
        roomId: activeRoom.roomId,
        senderUid: user.uid,
        senderName: effectiveName,
        text: clean,
        msgType: 'chat',
      }).catch(() => {});
    } else {
      setLocalMessages((prev) => [
        ...prev,
        {
          id: `lm_${Date.now()}`,
          user: effectiveName,
          publicId: effectivePublicId,
          kind: 'REAL_USER',
          text: clean,
        },
      ]);
    }
  };

  const handleSendGift = async (giftName: string, giftIcon: string, points: number) => {
    setActiveSheet({ type: 'none' });
    onShowToast(`Sent ${giftIcon} ${giftName}!`);

    if (activeRoom && user) {
      sendLiveRoomMessage({
        roomId: activeRoom.roomId,
        senderUid: user.uid,
        senderName: effectiveName,
        text: `sent ${giftIcon} ${giftName} (+${points} pts)`,
        msgType: 'gift',
      }).catch(() => {});
    } else {
      setLocalMessages((prev) => [
        ...prev,
        {
          id: `lg_${Date.now()}`,
          user: effectiveName,
          publicId: effectivePublicId,
          kind: 'REAL_USER',
          text: `sent ${giftIcon} ${giftName}!`,
        },
      ]);
    }

    if (activePkBattle && !activePkBattle.ended) {
      const nextMine = activePkBattle.myScore + points;
      setActivePkBattle((prev) => (prev ? { ...prev, myScore: prev.myScore + points } : prev));
      if (activePkBattle.isReal && activePkBattle.inviteId && user) {
        const inviteObj = pkInvites.find((i) => i.inviteId === activePkBattle.inviteId);
        if (inviteObj) {
          const iAmFrom = inviteObj.fromUid === user.uid;
          boostPkInviteScore({
            inviteId: inviteObj.inviteId,
            fromScore: iAmFrom ? nextMine : inviteObj.fromScore,
            toScore: iAmFrom ? inviteObj.toScore : nextMine,
          }).catch(() => {});
        }
      }
    }
  };

  // Merge live chat messages from Firestore + local starter messages
  const displayMessages: LocalLiveChatItem[] = useMemo(() => {
    if (activeRoom && user && remoteMessages.length > 0) {
      return remoteMessages.map((m) => ({
        id: m.id,
        user: m.senderName,
        publicId: m.senderPublicId,
        kind: m.msgType === 'system' ? 'BOT_SYS' : 'REAL_USER',
        text: m.text,
      }));
    }
    return localMessages;
  }, [activeRoom, user, remoteMessages, localMessages]);

  // Real Creators + Directory Users + Sample Creators available for 1V1 PK
  const pkChallengerList = useMemo(() => {
    const map = new Map<
      string,
      { id: string; uid: string; name: string; publicId: string; meta: string; isReal: boolean }
    >();
    remoteLiveRooms.forEach((r) => {
      if (r.hostUid !== effectiveUid) {
        map.set(r.hostUid, {
          id: r.roomId,
          uid: r.hostUid,
          name: r.hostName,
          publicId: r.hostPublicId,
          meta: `LIVE · ${r.viewerCount} viewers`,
          isReal: true,
        });
      }
    });
    directoryUsers.forEach((u) => {
      if (u.uid !== effectiveUid && !map.has(u.uid)) {
        map.set(u.uid, {
          id: `dir_${u.uid}`,
          uid: u.uid,
          name: u.displayName,
          publicId: getMeeiPublicId(u.uid),
          meta: u.isOnline ? 'Online MEEi Creator' : 'MEEi Creator',
          isReal: true,
        });
      }
    });
    SAMPLE_CREATORS_POOL.forEach((c) => {
      map.set(c.uid, {
        id: c.id,
        uid: c.uid,
        name: c.name,
        publicId: c.publicId,
        meta: `${c.viewers} viewers`,
        isReal: false,
      });
    });
    return Array.from(map.values());
  }, [remoteLiveRooms, directoryUsers, effectiveUid]);

  // Incoming real pending PK invites for current user
  const realIncomingPkInvites = useMemo(
    () =>
      pkInvites.filter(
        (inv) =>
          user &&
          inv.toUid === user.uid &&
          inv.status === 'pending' &&
          inv.expiresAtMs > Date.now()
      ),
    [pkInvites, user]
  );

  // Merge Team A & B score for Multi PK
  const multiTeamAScore = useMemo(
    () =>
      multiParticipants
        .slice(0, multiSlotLimit)
        .filter((p) => p.team === 'Team A')
        .reduce((sum, p) => sum + p.score, 0),
    [multiParticipants, multiSlotLimit]
  );
  const multiTeamBScore = useMemo(
    () =>
      multiParticipants
        .slice(0, multiSlotLimit)
        .filter((p) => p.team === 'Team B')
        .reduce((sum, p) => sum + p.score, 0),
    [multiParticipants, multiSlotLimit]
  );

  const initials = effectiveName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'ME';

  // =====================================================================
  // RENDER CAMERA / STUDIO STAGE BACKDROP
  // Creator sees selected or auto-default Beauty Filters; Viewers always see Natural video
  // =====================================================================
  const renderCameraStage = (compactBottomPadding: string) => {
    const isFront = cameraFacing === 'Front';
    // Strictly bypass all beauty filters & overlays when in viewer mode so viewers see natural normal video
    const applyBeautyForCreator = !isViewerMode;
    const beautyFilterCss = applyBeautyForCreator
      ? [
          activeFilter.avatarFilter !== 'none' ? activeFilter.avatarFilter : '',
          `brightness(${(faceBrightness / 100).toFixed(2)})`,
          `contrast(${(contrast / 100).toFixed(2)})`,
          warmth > 0 ? `sepia(${(warmth / 100).toFixed(2)})` : '',
        ]
          .filter(Boolean)
          .join(' ')
      : 'none';

    if (!cameraOn) {
      return (
        <div
          className={`absolute inset-0 bg-[#090503] flex flex-col items-center justify-center text-center p-6 pointer-events-none ${compactBottomPadding}`}
        >
          <div className="w-16 h-16 rounded-3xl bg-[#1D120C] border border-rose-500/40 flex items-center justify-center text-2xl mb-2.5 shadow-xl">
            📷
          </div>
          <div className="text-sm font-extrabold text-[#FFF6EB]">Cam Off · Standby Mode</div>
          <div className="text-[11px] font-mono text-rose-300 mt-1">
            Video paused · Audio {micOn ? 'Mic ON' : 'Mic OFF'}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`absolute inset-0 overflow-hidden ${
          isFront ? 'studio-cam-front' : 'studio-cam-back'
        } ${
          isFront
            ? 'bg-gradient-to-b from-[#3E2314] via-[#1C110B] to-[#080503]'
            : 'bg-gradient-to-br from-[#2B1B12] via-[#150E0A] to-[#080503]'
        }`}
      >
        {useRealCamera && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 w-full h-full object-cover ${
              isFront && mirrorFrontCam ? '-scale-x-100' : ''
            }`}
            style={{ filter: beautyFilterCss }}
          />
        )}

        {applyBeautyForCreator && activeFilter.overlayStyle !== 'none' && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: activeFilter.overlayStyle }}
          />
        )}

        {applyBeautyForCreator && skinSmooth > 0 && (
          <div
            className="absolute inset-0 pointer-events-none backdrop-saturate-110"
            style={{
              backdropFilter: `blur(${(skinSmooth / 115).toFixed(2)}px)`,
              opacity: Math.min(0.45, skinSmooth / 160),
              background:
                'radial-gradient(circle at 50% 40%, rgba(255, 240, 230, 0.16), transparent 68%)',
            }}
          />
        )}

        {applyBeautyForCreator && beautyGlow && (
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_42%,rgba(255,246,235,0.14),transparent_62%)]" />
        )}

        {applyBeautyForCreator && faceRingLight && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              boxShadow: 'inset 0 0 65px rgba(255, 238, 204, 0.22)',
            }}
          />
        )}

        {!useRealCamera && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-none ${compactBottomPadding}`}
          >
            <div className="relative">
              <div className="studio-aura-ring absolute -inset-3 rounded-full border border-[#E5B95C]/40" />
              <div
                className="w-28 h-28 rounded-full bg-gradient-to-br from-[#F5D680] via-[#E5B95C] to-amber-900 p-[2.5px] shadow-[0_0_46px_rgba(229,185,92,0.34)] overflow-hidden"
                style={{ filter: beautyFilterCss }}
              >
                {effectiveAvatar ? (
                  <ResilientImage
                    src={watchingRoom?.hostAvatar || effectiveAvatar}
                    alt={watchingRoom?.hostName || effectiveName}
                    fallbackLabel={watchingRoom?.hostName || effectiveName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#110A07] flex items-center justify-center text-2xl font-extrabold text-[#FCE9B2]">
                    {initials}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-[#E5B95C]/30 text-[10px] font-mono text-[#FCE9B2]">
              {cameraFacing} {hdStream ? '1080p HD' : '720p'} ·{' '}
              {isViewerMode ? 'Natural Live View' : `${activeFilter.name} Beauty`} ·{' '}
              {micOn ? 'Mic Live' : 'Mic Muted'}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =====================================================================
  // SCREEN 1: PRE-LIVE SETUP ("BEFORE GOING LIVE")
  // =====================================================================
  const renderPreLiveSetup = () => (
    <div className="relative flex-1 w-full h-full flex flex-col justify-between overflow-hidden bg-[#090503] text-[#FFF6EB] select-none">
      {renderCameraStage('pb-24')}

      {/* Top Pre-Live Controls */}
      <div className="relative z-20 px-3 pt-10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-[#E5B95C]/30 flex items-center justify-center text-[#F5D680] text-xs cursor-pointer"
            title="Back to App"
          >
            ←
          </button>
          <div className="flex-1 bg-black/55 backdrop-blur-md border border-[#E5B95C]/30 rounded-xl px-3 py-1.5 flex items-center gap-2">
            <span className="text-[10px] font-mono text-[#E5B95C] font-bold shrink-0">
              TITLE
            </span>
            <input
              type="text"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              maxLength={60}
              placeholder="Enter live title..."
              className="w-full bg-transparent text-xs font-semibold text-[#FFF6EB] placeholder:text-[#FFF6EB]/50 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setActiveSheet({ type: 'preLiveSettings' })}
            className="w-8 h-8 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-[#E5B95C]/30 flex items-center justify-center text-[#F5D680] text-xs cursor-pointer"
            title="Live Settings"
          >
            ⚙️
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {LIVE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setLiveCategory(cat)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-md border transition cursor-pointer ${
                liveCategory === cat
                  ? 'studio-gold-btn border-[#FCE9B2]'
                  : 'bg-black/55 text-[#FFF6EB]/85 border-[#E5B95C]/25 hover:border-[#E5B95C]/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Camera / Mic / Device Cam Quick Row */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="px-2.5 py-1 rounded-xl bg-black/55 backdrop-blur-md border border-[#E5B95C]/25 text-[10px] font-mono text-[#F5D680] truncate">
            {effectiveName} · {effectivePublicId}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setUseRealCamera((v) => !v)}
              className={`px-2 py-1 rounded-xl backdrop-blur-md border text-[10px] font-bold cursor-pointer ${
                useRealCamera
                  ? 'studio-gold-btn border-[#FCE9B2]'
                  : 'bg-black/60 border-[#E5B95C]/30 text-[#FFF6EB]/85'
              }`}
              title="Toggle device webcam"
            >
              {useRealCamera ? 'Webcam ON' : 'Use Webcam'}
            </button>
            <button
              type="button"
              onClick={() => setCameraFacing((f) => (f === 'Front' ? 'Back' : 'Front'))}
              className="px-2 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-[#E5B95C]/30 text-[10px] font-bold text-[#FFF6EB] cursor-pointer"
            >
              🔄 {cameraFacing}
            </button>
            <button
              type="button"
              onClick={() => setCameraOn((v) => !v)}
              className={`px-2 py-1 rounded-xl backdrop-blur-md border text-[10px] font-bold cursor-pointer ${
                cameraOn
                  ? 'bg-black/60 border-[#E5B95C]/30 text-[#F5D680]'
                  : 'bg-rose-950/80 border-rose-500/45 text-rose-200'
              }`}
            >
              📹 {cameraOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              className={`px-2 py-1 rounded-xl backdrop-blur-md border text-[10px] font-bold cursor-pointer ${
                micOn
                  ? 'bg-black/60 border-[#E5B95C]/30 text-[#F5D680]'
                  : 'bg-rose-950/80 border-rose-500/45 text-rose-200'
              }`}
            >
              🎙️ {micOn ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Dock: Beauty Studio + Filters right above Go Live */}
      <div className="relative z-20 px-3 pb-3 pt-5 bg-gradient-to-t from-black/95 via-black/84 to-transparent space-y-2">
        <div className="rounded-2xl bg-[#110A07]/92 backdrop-blur-md border border-[#E5B95C]/35 p-2 space-y-1.5">
          <div className="flex items-center justify-between px-1 gap-2">
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-lg bg-[#E5B95C]/20 border border-[#E5B95C]/40 flex items-center justify-center text-[#F5D680] text-[10px]">
                ✦
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#F5D680]">
                Beauty Filters
              </span>
              <span className="text-[9px] text-emerald-300 font-semibold">
                · Viewers see Natural
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowBeautyTray((v) => !v)}
              className={`px-2 py-0.5 rounded-lg text-[9.5px] font-bold border cursor-pointer ${
                showBeautyTray
                  ? 'studio-gold-btn border-[#FCE9B2]'
                  : 'bg-[#1D120C] text-[#F5D680] border-[#E5B95C]/30'
              }`}
            >
              {showBeautyTray ? 'Hide Retouch' : `Retouch (${skinSmooth}%)`}
            </button>
          </div>

          {showBeautyTray && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-1.5 py-2 rounded-xl bg-black/55 border border-[#E5B95C]/20 text-[10px]">
              <label className="space-y-0.5">
                <div className="flex justify-between text-[#FCE9B2]">
                  <span>Skin Smooth</span>
                  <span className="font-mono">{skinSmooth}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={skinSmooth}
                  onChange={(e) => {
                    setSkinSmooth(Number(e.target.value));
                    setHasUserPickedFilter(true);
                  }}
                  className="w-full accent-[#E5B95C] h-1.5"
                />
              </label>
              <label className="space-y-0.5">
                <div className="flex justify-between text-[#FCE9B2]">
                  <span>Face Bright</span>
                  <span className="font-mono">{faceBrightness}%</span>
                </div>
                <input
                  type="range"
                  min={90}
                  max={130}
                  value={faceBrightness}
                  onChange={(e) => {
                    setFaceBrightness(Number(e.target.value));
                    setHasUserPickedFilter(true);
                  }}
                  className="w-full accent-[#E5B95C] h-1.5"
                />
              </label>
              <label className="space-y-0.5">
                <div className="flex justify-between text-[#FCE9B2]">
                  <span>Warm Glow</span>
                  <span className="font-mono">{warmth}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={warmth}
                  onChange={(e) => {
                    setWarmth(Number(e.target.value));
                    setHasUserPickedFilter(true);
                  }}
                  className="w-full accent-[#E5B95C] h-1.5"
                />
              </label>
              <div className="flex items-center justify-between gap-1.5 pt-1">
                <span className="text-[#FCE9B2]">Ring Light</span>
                <button
                  type="button"
                  onClick={() => {
                    setFaceRingLight((v) => !v);
                    setHasUserPickedFilter(true);
                  }}
                  className={`px-2 py-0.5 rounded-md font-mono font-bold text-[9.5px] cursor-pointer ${
                    faceRingLight ? 'studio-gold-btn' : 'bg-[#1D120C] text-zinc-400'
                  }`}
                >
                  {faceRingLight ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CAMERA_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  applyFilterPreset(f, true);
                  onShowToast(`Beauty filter: ${f.name} (Creator view only)`);
                }}
                className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-bold border transition flex items-center gap-1 cursor-pointer ${
                  selectedFilterId === f.id
                    ? 'studio-gold-btn border-[#FCE9B2]'
                    : 'bg-[#1D120C] hover:bg-[#2A1A11] text-[#FFF6EB]/85 border-[#E5B95C]/20'
                }`}
              >
                <span>✦</span>
                <span>{f.name}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleGoLive('live')}
          className="relative overflow-hidden w-full py-3.5 rounded-2xl studio-gold-btn font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="studio-gold-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
          <span>Go Live</span>
        </button>

        {/* 4-Mode Bar right below Go Live + quick 1V1 PK / Audio Room trigger */}
        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => handleGoLive('live')}
            className="py-2 px-1 rounded-xl bg-[#E5B95C]/20 border border-[#E5B95C]/50 text-[10px] font-extrabold text-[#FCE9B2] flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span>📹</span>
            <span>Live</span>
          </button>
          <button
            type="button"
            onClick={() => setScreen('pk_1v1')}
            className="py-2 px-1 rounded-xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/25 text-[10px] font-bold text-[#FFF6EB]/90 flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span>⚡</span>
            <span>1V1 PK</span>
          </button>
          <button
            type="button"
            onClick={() => setScreen('multi_pk')}
            className="py-2 px-1 rounded-xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/25 text-[10px] font-bold text-[#FFF6EB]/90 flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span>⚔️</span>
            <span>Multi PK</span>
          </button>
          <button
            type="button"
            onClick={() => setScreen('private_room')}
            className="py-2 px-1 rounded-xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/25 text-[10px] font-bold text-[#FFF6EB]/90 flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span>🔒</span>
            <span>Private Room</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setScreen('punishment_pk')}
            className="py-1.5 rounded-xl bg-[#1D120C]/90 border border-[#E5B95C]/20 text-[10px] font-bold text-[#F5D680] cursor-pointer"
          >
            ⚡ Punishment PK
          </button>
          <button
            type="button"
            onClick={() => setScreen('audio_room')}
            className="py-1.5 rounded-xl bg-[#1D120C]/90 border border-[#E5B95C]/20 text-[10px] font-bold text-[#FFF6EB]/85 cursor-pointer"
          >
            🎙️ Audio Room (Audio-Only)
          </button>
        </div>
      </div>
    </div>
  );

  // =====================================================================
  // SCREEN 2: FULL-SCREEN CREATOR LIVE (AFTER GOING LIVE)
  // =====================================================================
  const renderCreatorLive = () => {
    const displayHostName = watchingRoom?.hostName || effectiveName;
    const displayHostAvatar = watchingRoom?.hostAvatar || effectiveAvatar;
    const emojis = EMOJI_CATEGORIES[activeEmojiTab] || EMOJI_CATEGORIES.Popular;

    const pkTotal = Math.max(
      1,
      (activePkBattle?.myScore || 0) + (activePkBattle?.opponentScore || 0)
    );
    const pkLeftPct = activePkBattle
      ? Math.round((activePkBattle.myScore / pkTotal) * 100)
      : 50;

    return (
      <div className="relative flex-1 w-full h-full flex flex-col justify-between overflow-hidden bg-[#090503] text-[#FFF6EB] select-none">
        {renderCameraStage('pb-16')}

        {/* Floating Reactions */}
        <div className="pointer-events-none absolute right-5 bottom-36 flex flex-col items-center z-10">
          <span className="studio-rise-1 text-base">💛</span>
          <span className="studio-rise-2 text-sm">✨</span>
          <span className="studio-rise-3 text-base">❤️</span>
        </div>

        {/* Top Bar: Creator Name + Follow pill (~3px gap, NO "LIVE" word), Top-right dynamic viewer count + Safe Exit */}
        <div className="relative z-20 px-3 pt-10 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 bg-black/55 backdrop-blur-md border border-[#E5B95C]/30 rounded-2xl p-1.5 pr-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F5D680] to-[#AD7F22] text-[#110A07] font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                {displayHostAvatar ? (
                  <ResilientImage
                    src={displayHostAvatar}
                    alt={displayHostName}
                    fallbackLabel={displayHostName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="flex flex-col items-start">
                <span className="text-xs font-extrabold text-[#FFF6EB] leading-tight max-w-[140px] truncate">
                  {displayHostName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFollowing((f) => !f);
                    onShowToast(
                      isFollowing
                        ? `Unfollowed ${displayHostName}`
                        : `Followed ${displayHostName}`
                    );
                  }}
                  className={`mt-[3px] px-2.5 py-[2px] rounded-full text-[10px] font-extrabold leading-tight transition cursor-pointer ${
                    isFollowing
                      ? 'bg-[#1D120C] text-[#F5D680] border border-[#E5B95C]/45'
                      : 'studio-gold-btn'
                  }`}
                >
                  {isFollowing ? 'Following ✓' : '+ Follow'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!isViewerMode && (
                <span className="px-2 py-1 rounded-xl bg-black/55 backdrop-blur-md border border-[#E5B95C]/30 text-[9px] font-bold text-[#F5D680]">
                  ✦ {activeFilter.name} · {hdStream ? '1080p' : '720p'}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setActiveSheet({ type: 'viewerBreakdown', tab: 'All' })
                }
                className="px-3 py-1.5 rounded-2xl bg-black/60 hover:bg-black/80 backdrop-blur-md border border-[#E5B95C]/35 flex items-center gap-1.5 transition cursor-pointer"
                title="View Real User IDs & System Bot IDs"
              >
                <span className="w-2 h-2 rounded-full bg-[#E5B95C]" />
                <span className="text-xs font-extrabold font-mono text-[#FFF6EB]">
                  {totalViewers}
                </span>
                <span className="text-[9px] font-mono text-[#F5D680]">▾</span>
              </button>
              <button
                type="button"
                onClick={handleSafeExit}
                className="w-8 h-8 rounded-2xl bg-black/60 hover:bg-rose-950/85 backdrop-blur-md border border-[#E5B95C]/25 flex items-center justify-center text-xs text-[#FFF6EB] cursor-pointer"
                title="Safe Exit"
              >
                ✕
              </button>
            </div>
          </div>

          {saMarquee?.active && saMarquee.text && (
            <div className="rounded-full bg-black/75 border border-[#E5B95C]/55 px-3 py-1 overflow-hidden whitespace-nowrap shadow">
              <span className="meei-marquee-medium text-[10.5px] font-extrabold text-[#FCE9B2]">
                📣 {saMarquee.text} · ({saMarquee.scopeCountry})
              </span>
            </div>
          )}

          {activeHostWarning && !isViewerMode && (
            <div className="p-2.5 rounded-2xl bg-rose-950/90 border border-rose-400/75 shadow-2xl flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase text-amber-300">
                  ⚠ SA Admin Screen Warning (Host Only)
                </div>
                <div className="text-[11px] font-bold text-white leading-snug mt-0.5">
                  {activeHostWarning.warningText}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDismissedWarningTs(
                    `${activeHostWarning.targetId}:${activeHostWarning.warningText}`
                  )
                }
                className="px-2 py-1 rounded-lg bg-white/15 text-[10px] font-bold text-white shrink-0 cursor-pointer"
              >
                Acknowledge
              </button>
            </div>
          )}

          {/* Incoming Real PK Invite Banner */}
          {realIncomingPkInvites.length > 0 && !activePkBattle && (
            <div className="studio-glass-card rounded-2xl p-2.5 border-[#E5B95C]/60 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[9px] font-mono uppercase text-[#F5D680] font-bold">
                  Incoming PK Challenge
                </div>
                <div className="text-xs font-bold text-[#FFF6EB] truncate">
                  {realIncomingPkInvites[0].fromName} ({realIncomingPkInvites[0].durationMin}m)
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const inv = realIncomingPkInvites[0];
                    respondPkInvite({
                      inviteId: inv.inviteId,
                      status: 'accepted',
                      durationMin: inv.durationMin,
                    }).catch(() => {});
                    onShowToast(`PK Battle accepted vs ${inv.fromName}!`);
                  }}
                  className="px-2.5 py-1 rounded-xl studio-gold-btn text-[10px] font-extrabold cursor-pointer"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const inv = realIncomingPkInvites[0];
                    respondPkInvite({
                      inviteId: inv.inviteId,
                      status: 'declined',
                    }).catch(() => {});
                  }}
                  className="px-2 py-1 rounded-xl bg-rose-950/80 text-rose-200 text-[10px] font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Active Split-Screen PK Battle HUD */}
          {activePkBattle && (
            <div className="studio-glass-card rounded-2xl p-2.5 border-[#E5B95C]/55 space-y-2 shadow-2xl">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-mono uppercase font-bold text-[#F5D680]">
                  ⚔️ {activePkBattle.modeLabel}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-black/60 font-mono font-bold text-[#FCE9B2]">
                  {activePkBattle.ended
                    ? 'RESULT'
                    : formatTimer(activePkBattle.remainingSec)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-xl bg-[#1D120C]/90 border border-[#E5B95C]/40 p-2 text-center">
                  <div className="text-[10px] font-bold text-[#FFF6EB] truncate">
                    {displayHostName}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-[#F5D680] mt-0.5">
                    {activePkBattle.myScore.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-[#110A07]/90 border border-[#E5B95C]/25 p-2 text-center">
                  <div className="text-[10px] font-bold text-[#FFF6EB] truncate">
                    {activePkBattle.opponentName}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-rose-300 mt-0.5">
                    {activePkBattle.opponentScore.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="h-2 rounded-full bg-black/60 overflow-hidden flex">
                <div
                  className="h-full bg-gradient-to-r from-[#E5B95C] to-[#FCE9B2] transition-all duration-300"
                  style={{ width: `${pkLeftPct}%` }}
                />
                <div className="h-full bg-rose-500/80 flex-1" />
              </div>

              {activePkBattle.punishmentRule && (
                <div className="text-[9.5px] font-mono text-[#FCE9B2]/85 truncate">
                  Rule: {activePkBattle.punishmentRule}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                {!activePkBattle.ended ? (
                  <button
                    type="button"
                    onClick={() => handleSendGift('PK Power Cheer', '⚡', 120)}
                    className="flex-1 py-1.5 rounded-xl studio-gold-btn text-[10px] font-extrabold cursor-pointer"
                  >
                    ⚡ Cheer +120 Pts
                  </button>
                ) : (
                  <div className="flex-1 text-center text-[11px] font-extrabold text-[#FCE9B2]">
                    {activePkBattle.myScore >= activePkBattle.opponentScore
                      ? `🏆 ${displayHostName} Wins!`
                      : `🏆 ${activePkBattle.opponentName} Wins!`}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (activePkBattle.isReal && activePkBattle.inviteId) {
                      respondPkInvite({
                        inviteId: activePkBattle.inviteId,
                        status: 'ended',
                      }).catch(() => {});
                    }
                    setActivePkBattle(null);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-black/60 border border-[#E5B95C]/30 text-[10px] font-bold text-rose-200 cursor-pointer"
                >
                  Close PK
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Active Guest Live Card */}
        {activeGuests.length > 0 && (
          <div className="relative z-20 px-3 mt-1 flex justify-end">
            <div className="w-36 rounded-2xl bg-[#110A07]/90 backdrop-blur-md border border-[#E5B95C]/45 p-2.5 shadow-xl space-y-1">
              <div className="flex items-center justify-between text-[9px] font-mono text-[#F5D680]">
                <span>GUEST · {guestLayout === 'Split Grid' ? 'GRID' : 'PIP'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGuests([]);
                    onShowToast('Guest Live ended');
                  }}
                  className="text-rose-300 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="text-xs font-bold text-[#FFF6EB] truncate">
                {activeGuests[0].name}
              </div>
              <div className="text-[9px] font-mono text-[#FFF6EB]/65">
                {activeGuests[0].publicId}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Chat Overlay + Exact 5-item Creator Live Controls */}
        <div className="relative z-20 px-3 pb-3 pt-8 bg-gradient-to-t from-black/95 via-black/70 to-transparent space-y-2 mt-auto">
          <div className="max-w-[90%] max-h-[140px] overflow-y-auto no-scrollbar space-y-1.5 pr-1">
            {displayMessages.map((m) => (
              <div
                key={m.id}
                className="inline-flex items-baseline gap-1.5 bg-black/55 backdrop-blur-sm border border-[#E5B95C]/15 rounded-xl px-2.5 py-1 max-w-full mr-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    const found = viewers.find((v) => v.publicId === m.publicId);
                    setActiveSheet({
                      type: 'viewerProfile',
                      viewer: found || {
                        name: m.user,
                        publicId: m.publicId,
                        kind: m.kind,
                        muted: false,
                        isAdmin: false,
                      },
                      showManage: false,
                    });
                  }}
                  className={`text-[11px] font-bold shrink-0 hover:underline cursor-pointer ${
                    m.kind === 'BOT_SYS' ? 'text-amber-300/80 font-mono' : 'text-[#F5D680]'
                  }`}
                >
                  {m.user}
                </button>
                <span className="text-[11px] text-[#FFF6EB]/95 break-words">
                  {m.text}
                </span>
              </div>
            ))}
          </div>

          {showEmojiPicker && (
            <div className="rounded-2xl bg-[#1D120C]/95 border border-[#E5B95C]/40 p-2.5 space-y-2 backdrop-blur-md shadow-2xl">
              <div className="flex items-center gap-1.5 border-b border-[#E5B95C]/15 pb-1.5">
                {Object.keys(EMOJI_CATEGORIES).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveEmojiTab(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      activeEmojiTab === cat
                        ? 'studio-gold-btn'
                        : 'bg-[#110A07] text-[#FFF6EB]/70'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {emojis.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setMessageInput((v) => v + em)}
                    className="py-1 text-base hover:bg-[#E5B95C]/20 rounded-lg cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* EXACT Bottom Nav Order: 1. Write a message + Emoji, 2. Three-line menu, 3. Guest Live, 4. PK, 5. Gift */}
          <div className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0 flex items-center bg-[#090503]/92 border border-[#E5B95C]/35 rounded-2xl px-2.5 py-1.5 backdrop-blur-md">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendChatMessage();
                }}
                placeholder="Write a message..."
                className="flex-1 min-w-0 bg-transparent text-xs text-[#FFF6EB] placeholder:text-[#FFF6EB]/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowEmojiPicker((v) => !v)}
                className="px-1 text-sm shrink-0 cursor-pointer"
                title="Emoji Collection"
              >
                😊
              </button>
              <button
                type="button"
                onClick={handleSendChatMessage}
                className="text-[11px] font-extrabold text-[#F5D680] pl-1 shrink-0 cursor-pointer"
                title="Send"
              >
                ➤
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSheet({ type: 'threeLineMenu' })}
              className="w-9 h-9 rounded-2xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/30 flex items-center justify-center text-[#FFF6EB] shrink-0 cursor-pointer"
              title="Creator Menu"
            >
              ☰
            </button>

            <button
              type="button"
              onClick={() => {
                if (isViewerMode && activeRoom && user) {
                  sendLiveRoomJoinRequest({
                    roomId: activeRoom.roomId,
                    requesterUid: user.uid,
                    requesterName: effectiveName,
                    requestKind: 'guest_live',
                  })
                    .then(() => onShowToast('Guest Live request sent to host!'))
                    .catch(() => {});
                } else {
                  setActiveSheet({ type: 'guestLive' });
                }
              }}
              className="relative w-9 h-9 rounded-2xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/30 flex items-center justify-center text-[#F5D680] text-xs shrink-0 cursor-pointer"
              title="Guest Live"
            >
              👥
              {!isViewerMode && guestRequests.length + remoteRequests.filter((r) => r.status === 'pending').length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full studio-gold-btn text-[9px] font-extrabold flex items-center justify-center">
                  {guestRequests.length + remoteRequests.filter((r) => r.status === 'pending').length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet({ type: 'pkMenu' })}
              className="w-9 h-9 rounded-2xl bg-[#110A07]/95 hover:bg-[#1D120C] border border-[#E5B95C]/45 flex items-center justify-center text-[#F5D680] text-[11px] font-extrabold shrink-0 cursor-pointer"
              title="PK Menu"
            >
              PK
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveSheet({ type: 'gifts', tab: 'free', contextLabel: 'Creator Live' })
              }
              className="w-9 h-9 rounded-2xl studio-gold-btn flex items-center justify-center text-sm shrink-0 cursor-pointer"
              title="Gift"
            >
              🎁
            </button>
          </div>
        </div>
      </div>
    );
  };

  // =====================================================================
  // SCREEN 3: 1V1 PK SCREEN (NORMAL PK + OFFICIAL PK + COUNTRY & TIMEZONE)
  // =====================================================================
  const render1v1Pk = () => {
    const countryObj =
      OFFICIAL_COUNTRIES.find((c) => c.code === selectedCountry) ||
      OFFICIAL_COUNTRIES[1];
    const countryHosts = OFFICIAL_HOSTS_BY_COUNTRY[selectedCountry] || [];
    const selectedHost =
      countryHosts.find((h) => h.id === selectedOfficialHostId) || countryHosts[0];

    return (
      <div className="flex-1 flex flex-col bg-[#110A07] text-xs text-[#FFF6EB] overflow-hidden">
        <div className="px-4 pt-10 pb-3 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#090503]/90 shrink-0">
          <button
            type="button"
            onClick={() => setScreen(activeRoom ? 'creator_live' : 'live_setup')}
            className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] font-semibold cursor-pointer"
          >
            ← Back
          </button>
          <h2 className="text-sm font-extrabold text-[#FFF6EB]">1V1 PK</h2>
          <button
            type="button"
            onClick={() => setScreen('multi_pk')}
            className="px-2.5 py-1.5 rounded-xl bg-[#E5B95C]/15 border border-[#E5B95C]/35 text-[11px] font-bold text-[#F5D680] cursor-pointer"
          >
            Multi PK
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3.5">
          {/* Request Toggles */}
          <div className="studio-glass-card rounded-2xl p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
              Incoming PK Request Toggles
            </div>
            <button
              type="button"
              onClick={() => setReceiveNormalPk((v) => !v)}
              className="w-full p-2.5 rounded-xl bg-[#090503]/85 border border-[#E5B95C]/20 flex items-center justify-between cursor-pointer"
            >
              <span className="font-semibold text-[#FFF6EB]">
                Receive Normal 1V1 PK Requests
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg font-mono text-[10px] font-bold ${
                  receiveNormalPk ? 'studio-gold-btn' : 'bg-[#1D120C] text-[#FFF6EB]/55'
                }`}
              >
                {receiveNormalPk ? 'ON' : 'OFF'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setReceiveOfficialPk((v) => !v)}
              className="w-full p-2.5 rounded-xl bg-[#090503]/85 border border-[#E5B95C]/20 flex items-center justify-between cursor-pointer"
            >
              <span className="font-semibold text-[#FFF6EB]">
                Receive Official PK Requests
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg font-mono text-[10px] font-bold ${
                  receiveOfficialPk ? 'studio-gold-btn' : 'bg-[#1D120C] text-[#FFF6EB]/55'
                }`}
              >
                {receiveOfficialPk ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#090503] border border-[#E5B95C]/20">
            <button
              type="button"
              onClick={() => setPkTab('normal')}
              className={`py-2 rounded-xl font-bold cursor-pointer ${
                pkTab === 'normal' ? 'studio-gold-btn' : 'text-[#FFF6EB]/70'
              }`}
            >
              Normal PK
            </button>
            <button
              type="button"
              onClick={() => setPkTab('official')}
              className={`py-2 rounded-xl font-bold cursor-pointer ${
                pkTab === 'official' ? 'studio-gold-btn' : 'text-[#FFF6EB]/70'
              }`}
            >
              Official PK
            </button>
          </div>

          {pkTab === 'normal' ? (
            <>
              {/* Real Firestore incoming challenges */}
              {receiveNormalPk &&
                realIncomingPkInvites.map((inv) => (
                  <div
                    key={inv.inviteId}
                    className="studio-glass-card rounded-2xl p-3.5 border-[#E5B95C]/55 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-[#F5D680] font-bold">
                        Live User PK Challenge
                      </span>
                      <span className="text-[10px] font-mono text-[#FFF6EB]/65">
                        {inv.durationMin}m match
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#FFF6EB]">{inv.fromName}</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {inv.fromPublicId}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            respondPkInvite({
                              inviteId: inv.inviteId,
                              status: 'accepted',
                              durationMin: inv.durationMin,
                            }).catch(() => {});
                            setScreen('creator_live');
                            onShowToast(`Accepted 1V1 PK with ${inv.fromName}!`);
                          }}
                          className="px-3 py-1.5 rounded-xl studio-gold-btn text-[11px] font-bold cursor-pointer"
                        >
                          Accept &amp; Play
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            respondPkInvite({
                              inviteId: inv.inviteId,
                              status: 'declined',
                            }).catch(() => {})
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

              {/* Interactive Sample Incoming Normal PK */}
              {receiveNormalPk && sampleIncomingStatus === 'pending' && (
                <div className="studio-glass-card rounded-2xl p-3.5 border-[#E5B95C]/45 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-[#F5D680] font-bold">
                      Incoming Normal PK
                    </span>
                    <span className="text-[10px] font-mono text-[#FFF6EB]/65">10m match</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-[#FFF6EB]">Maya Sterling</div>
                      <div className="text-[10px] font-mono text-[#F5D680]">MEEI-519044</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSampleIncomingStatus('accepted');
                          setActivePkBattle({
                            isReal: false,
                            opponentName: 'Maya Sterling',
                            opponentPublicId: 'MEEI-519044',
                            modeLabel: '1V1 PK',
                            myScore: 420,
                            opponentScore: 380,
                            remainingSec: 10 * 60,
                            ended: false,
                          });
                          setScreen('creator_live');
                          onShowToast('Accepted 1V1 PK with Maya Sterling!');
                        }}
                        className="px-3 py-1.5 rounded-xl studio-gold-btn text-[11px] font-bold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSampleIncomingStatus('declined');
                          onShowToast('Declined Normal PK request');
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="studio-glass-card rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                    Match Duration
                  </span>
                  <span className="text-[10px] font-mono text-[#FFF6EB]/65">
                    Expires in 1 min
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([5, 10, 15] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setNormalDuration(d)}
                      className={`py-2 rounded-xl font-mono font-bold border cursor-pointer ${
                        normalDuration === d
                          ? 'studio-gold-btn border-[#FCE9B2]'
                          : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                      }`}
                    >
                      {d} mins
                    </button>
                  ))}
                </div>

                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold pt-1">
                  Live &amp; Online Creators
                </div>
                <div className="space-y-2">
                  {pkChallengerList.map((c) => {
                    const isSent = sentNormalTargetId === c.id && normalExpirySec > 0;
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-[#090503]/85 border border-[#E5B95C]/20 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#FFF6EB] truncate flex items-center gap-1.5">
                            <span>{c.name}</span>
                            {c.isReal && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-mono">
                                REAL
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-[#F5D680] truncate">
                            {c.publicId} · {c.meta}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              setSentNormalTargetId(c.id);
                              setNormalExpirySec(60);
                              if (c.isReal && user) {
                                await sendPkInvite({
                                  fromUid: user.uid,
                                  fromName: effectiveName,
                                  fromAvatar: effectiveAvatar,
                                  toUid: c.uid,
                                  toName: c.name,
                                  toPublicId: c.publicId,
                                  pkMode: 'normal_1v1',
                                  durationMin: normalDuration,
                                  expirySec: 60,
                                }).catch(() => {});
                                onShowToast(`1V1 PK invite sent to ${c.name}!`);
                              } else {
                                setActivePkBattle({
                                  isReal: false,
                                  opponentName: c.name,
                                  opponentPublicId: c.publicId,
                                  modeLabel: '1V1 PK',
                                  myScore: 0,
                                  opponentScore: 0,
                                  remainingSec: normalDuration * 60,
                                  ended: false,
                                });
                                setScreen('creator_live');
                                onShowToast(`Started 1V1 PK vs ${c.name}!`);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                              isSent
                                ? 'bg-[#2A1A11] border border-[#E5B95C]/45 text-[#F5D680] font-mono'
                                : 'studio-gold-btn'
                            }`}
                          >
                            {isSent ? `Sent (${formatTimer(normalExpirySec)})` : 'Send PK'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="studio-glass-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                  Country &amp; Timezone
                </span>
                <span className="text-[10px] font-mono text-[#F5D680]">
                  {countryObj.tzLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {OFFICIAL_COUNTRIES.map((ct) => (
                  <button
                    key={ct.code}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(ct.code);
                      const first = OFFICIAL_HOSTS_BY_COUNTRY[ct.code]?.[0];
                      if (first) setSelectedOfficialHostId(first.id);
                    }}
                    className={`shrink-0 px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                      selectedCountry === ct.code
                        ? 'studio-gold-btn border-[#FCE9B2]'
                        : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                    }`}
                  >
                    {ct.name}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                  Official Host ({countryObj.name})
                </div>
                {countryHosts.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedOfficialHostId(h.id)}
                    className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                      selectedHost?.id === h.id
                        ? 'bg-[#E5B95C]/15 border-[#E5B95C]'
                        : 'bg-[#090503]/85 border-[#E5B95C]/20'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-[#FFF6EB]">{h.name}</div>
                      <div className="text-[10px] font-mono text-[#F5D680]">
                        {h.publicId} · {h.tier}
                      </div>
                    </div>
                    <span className="text-[#F5D680] font-bold">
                      {selectedHost?.id === h.id ? '✓' : '›'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[#FFF6EB]/65 mb-1">
                    Schedule Date
                  </label>
                  <input
                    type="date"
                    value={officialDate}
                    onChange={(e) => setOfficialDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/25 text-xs text-[#FFF6EB]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[#FFF6EB]/65 mb-1">
                    Time ({countryObj.tzLabel})
                  </label>
                  <input
                    type="time"
                    value={officialTime}
                    onChange={(e) => setOfficialTime(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/25 text-xs text-[#FFF6EB]"
                  />
                </div>
              </div>

              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold mb-1.5">
                  Duration
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([10, 15, 20] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setOfficialDuration(d)}
                      className={`py-1.5 rounded-xl font-mono font-bold border cursor-pointer ${
                        officialDuration === d
                          ? 'studio-gold-btn border-[#FCE9B2]'
                          : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                      }`}
                    >
                      {d} mins
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOfficialSent(true);
                  setOfficialExpirySec(4 * 3600);
                  onShowToast(
                    `Official PK scheduled with ${selectedHost?.name || 'Host'} (${countryObj.tzLabel}, 4h expiry)`
                  );
                }}
                className="w-full py-3 rounded-2xl studio-gold-btn font-extrabold text-xs cursor-pointer"
              >
                {officialSent && officialExpirySec > 0
                  ? `Official PK Sent · Expires ${formatTimer(officialExpirySec)}`
                  : 'Send Official PK Request (4h Expiry)'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // =====================================================================
  // SCREEN 4: MULTI PK SCREEN
  // =====================================================================
  const renderMultiPk = () => {
    const visibleParts = multiParticipants.slice(0, multiSlotLimit);

    return (
      <div className="flex-1 flex flex-col bg-[#110A07] text-xs text-[#FFF6EB] overflow-hidden">
        <div className="px-4 pt-10 pb-3 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#090503]/90 shrink-0">
          <button
            type="button"
            onClick={() => setScreen(activeRoom ? 'creator_live' : 'live_setup')}
            className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] font-semibold cursor-pointer"
          >
            ← Back
          </button>
          <h2 className="text-sm font-extrabold text-[#FFF6EB]">Multi PK</h2>
          <button
            type="button"
            onClick={() => setMultiShowResult((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-[#E5B95C]/15 border border-[#E5B95C]/35 text-[11px] font-bold text-[#F5D680] cursor-pointer"
          >
            Result
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
          {multiShowResult ? (
            <div className="studio-glass-card rounded-2xl p-4 border-[#E5B95C]/50 space-y-3 text-center">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                Multi PK Result Summary
              </div>
              <div className="text-lg font-extrabold text-[#FCE9B2]">
                {multiTeamAScore >= multiTeamBScore ? 'Team A Wins!' : 'Team B Wins!'}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-xl bg-[#090503] border border-[#E5B95C]/25">
                  <div className="text-[10px] font-mono text-[#F5D680]">Team A</div>
                  <div className="text-sm font-extrabold text-[#FFF6EB]">
                    {multiTeamAScore.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#090503] border border-[#E5B95C]/25">
                  <div className="text-[10px] font-mono text-[#FFF6EB]/65">Team B</div>
                  <div className="text-sm font-extrabold text-[#FFF6EB]">
                    {multiTeamBScore.toLocaleString()}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMultiShowResult(false)}
                className="w-full py-2.5 rounded-xl studio-gold-btn font-bold cursor-pointer"
              >
                Back to Multi PK Stage
              </button>
            </div>
          ) : (
            <>
              <div className="studio-glass-card rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C] font-bold">
                    Participant Slots &amp; Arrangement
                  </span>
                  <span className="font-mono text-xs font-extrabold text-[#F5D680]">
                    {formatTimer(multiTimerSec)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([2, 4, 6] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setMultiSlotLimit(s)}
                      className={`py-1.5 rounded-xl font-mono font-bold border cursor-pointer ${
                        multiSlotLimit === s
                          ? 'studio-gold-btn border-[#FCE9B2]'
                          : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                      }`}
                    >
                      {s} Slots
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['Team A vs Team B', 'Solo Free-For-All'] as const).map((arr) => (
                    <button
                      key={arr}
                      type="button"
                      onClick={() => setMultiArrangement(arr)}
                      className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        multiArrangement === arr
                          ? 'studio-gold-btn border-[#FCE9B2]'
                          : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                      }`}
                    >
                      {arr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="studio-glass-card rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#F5D680]">
                    Team A: {multiTeamAScore.toLocaleString()}
                  </span>
                  <span className="text-[#FFF6EB]/85">
                    Team B: {multiTeamBScore.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#090503] overflow-hidden flex">
                  <div
                    className="h-full bg-gradient-to-r from-[#CFA03E] to-[#F5D680]"
                    style={{
                      width: `${Math.round(
                        (multiTeamAScore /
                          Math.max(1, multiTeamAScore + multiTeamBScore)) *
                          100
                      )}%`,
                    }}
                  />
                  <div className="h-full bg-[#3C2518] flex-1" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {visibleParts.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-2xl bg-[#1D120C] border border-[#E5B95C]/25 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#E5B95C]/15 text-[#F5D680]">
                        {p.team}
                      </span>
                      <span className="text-[9px] font-mono text-[#FFF6EB]/65">
                        {p.status}
                      </span>
                    </div>
                    <div className="font-bold text-[#FFF6EB] truncate">{p.name}</div>
                    <div className="text-[10px] font-mono text-[#FFF6EB]/65">
                      {p.publicId} · {p.score.toLocaleString()}
                    </div>
                    <div className="flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setMultiParticipants((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, mic: !x.mic } : x
                            )
                          )
                        }
                        className="flex-1 py-1 rounded-lg bg-[#090503] border border-[#E5B95C]/20 text-[10px] font-bold cursor-pointer"
                      >
                        {p.mic ? '🎙️ On' : '🔇 Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMultiParticipants((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, score: x.score + 250 } : x
                            )
                          );
                          onShowToast(`+250 pts to ${p.name}`);
                        }}
                        className="px-2 py-1 rounded-lg bg-[#E5B95C]/20 text-[#F5D680] text-[10px] font-bold cursor-pointer"
                      >
                        +250
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMultiBattleRunning((v) => !v);
                    onShowToast(
                      multiBattleRunning
                        ? 'Multi PK battle paused'
                        : 'Multi PK battle started!'
                    );
                  }}
                  className="py-2.5 rounded-2xl studio-gold-btn font-extrabold cursor-pointer"
                >
                  {multiBattleRunning ? 'Pause Battle' : 'Start Battle'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMultiBattleRunning(false);
                    setMultiShowResult(true);
                  }}
                  className="py-2.5 rounded-2xl bg-[#1D120C] border border-[#E5B95C]/35 font-bold text-[#F5D680] cursor-pointer"
                >
                  Finish &amp; Result
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  // =====================================================================
  // SCREEN 5: PUNISHMENT PK SCREEN
  // =====================================================================
  const renderPunishmentPk = () => {
    const opp =
      pkChallengerList.find((c) => c.id === punishOpponentId) || pkChallengerList[0];
    const presets = [
      {
        id: 'preset_a',
        title: 'Configurable Rule Slot A',
        desc: 'Song or acoustic performance challenge.',
      },
      {
        id: 'preset_b',
        title: 'Configurable Rule Slot B',
        desc: 'Funny face / filter dare on camera.',
      },
      {
        id: 'preset_c',
        title: 'Custom Host Rule (Draft)',
        desc: 'Host-defined friendly challenge; zero financial consequences.',
      },
    ];
    const selectedPreset = presets.find((p) => p.id === punishPresetId) || presets[0];

    return (
      <div className="flex-1 flex flex-col bg-[#110A07] text-xs text-[#FFF6EB] overflow-hidden">
        <div className="px-4 pt-10 pb-3 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#090503]/90 shrink-0">
          <button
            type="button"
            onClick={() => setScreen(activeRoom ? 'creator_live' : 'live_setup')}
            className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] font-semibold cursor-pointer"
          >
            ← Back
          </button>
          <h2 className="text-sm font-extrabold text-[#FFF6EB]">Punishment PK</h2>
          <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-[#E5B95C]/15 text-[#F5D680] border border-[#E5B95C]/30">
            Configurable
          </span>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
          {punishShowResult ? (
            <div className="studio-glass-card rounded-2xl p-4 border-[#E5B95C]/50 space-y-3 text-center">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                Punishment PK Result
              </div>
              <div className="text-base font-extrabold text-[#FFF6EB]">
                Session Complete · {opp?.name}
              </div>
              <p className="text-[11px] text-[#FFF6EB]/75">
                {selectedPreset.title} — {punishCustomNote}
              </p>
              <button
                type="button"
                onClick={() => setPunishShowResult(false)}
                className="w-full py-2.5 rounded-xl studio-gold-btn font-bold cursor-pointer"
              >
                Configure Another
              </button>
            </div>
          ) : (
            <>
              <div className="studio-glass-card rounded-2xl p-3.5 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                  1. Select Opponent
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto no-scrollbar">
                  {pkChallengerList.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPunishOpponentId(c.id)}
                      className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between cursor-pointer ${
                        opp?.id === c.id
                          ? 'bg-[#E5B95C]/15 border-[#E5B95C]'
                          : 'bg-[#090503]/85 border-[#E5B95C]/20'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[#FFF6EB]">{c.name}</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {c.publicId}
                        </div>
                      </div>
                      <span className="text-[#F5D680] font-bold">
                        {opp?.id === c.id ? '✓' : '›'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="studio-glass-card rounded-2xl p-3.5 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                  2. Timing Settings
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([3, 5, 10] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPunishTimingMin(m)}
                      className={`py-1.5 rounded-xl font-mono font-bold border cursor-pointer ${
                        punishTimingMin === m
                          ? 'studio-gold-btn border-[#FCE9B2]'
                          : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                      }`}
                    >
                      {m} mins
                    </button>
                  ))}
                </div>
              </div>

              <div className="studio-glass-card rounded-2xl p-3.5 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                  3. Configurable Rule Slots
                </div>
                {presets.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setPunishPresetId(pr.id)}
                    className={`w-full text-left p-2.5 rounded-xl border cursor-pointer ${
                      punishPresetId === pr.id
                        ? 'bg-[#E5B95C]/15 border-[#E5B95C]'
                        : 'bg-[#090503]/85 border-[#E5B95C]/20'
                    }`}
                  >
                    <div className="font-bold text-[#FFF6EB]">{pr.title}</div>
                    <div className="text-[10px] text-[#FFF6EB]/65">{pr.desc}</div>
                  </button>
                ))}
                <input
                  type="text"
                  value={punishCustomNote}
                  onChange={(e) => setPunishCustomNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/25 text-xs text-[#FFF6EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!opp) return;
                    setConfirmState({
                      title: 'Confirm Punishment PK?',
                      message: `Start ${punishTimingMin}-minute Punishment PK with ${opp.name} using "${selectedPreset.title}"?`,
                      confirmText: 'Confirm & Start',
                      danger: false,
                      onConfirm: async () => {
                        if (opp.isReal && user) {
                          await sendPkInvite({
                            fromUid: user.uid,
                            fromName: effectiveName,
                            fromAvatar: effectiveAvatar,
                            toUid: opp.uid,
                            toName: opp.name,
                            toPublicId: opp.publicId,
                            pkMode: 'punishment_pk',
                            durationMin: punishTimingMin,
                            expirySec: 120,
                            punishmentRule: punishCustomNote,
                          }).catch(() => {});
                        }
                        setActivePkBattle({
                          isReal: false,
                          opponentName: opp.name,
                          opponentPublicId: opp.publicId,
                          modeLabel: 'Punishment PK',
                          myScore: 0,
                          opponentScore: 0,
                          remainingSec: punishTimingMin * 60,
                          punishmentRule: punishCustomNote,
                          ended: false,
                        });
                        setScreen('creator_live');
                        onShowToast(`Punishment PK started (${punishTimingMin}m)`);
                      },
                    });
                  }}
                  className="py-3 rounded-2xl studio-gold-btn font-extrabold cursor-pointer"
                >
                  Confirm &amp; Start
                </button>
                <button
                  type="button"
                  onClick={() => setPunishShowResult(true)}
                  className="py-3 rounded-2xl bg-[#1D120C] border border-[#E5B95C]/35 font-bold text-[#F5D680] cursor-pointer"
                >
                  View Result
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  // =====================================================================
  // SCREEN 6: PUBLIC AUDIO ROOM (STRICTLY AUDIO-ONLY, ZERO VIDEO CONTROLS)
  // =====================================================================
  const renderAudioRoom = () => (
    <div className="flex-1 flex flex-col bg-[#110A07] text-xs text-[#FFF6EB] overflow-hidden">
      <div className="px-4 pt-10 pb-3 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#090503]/90 shrink-0">
        <button
          type="button"
          onClick={() => setScreen('live_setup')}
          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] font-semibold cursor-pointer"
        >
          ← Back
        </button>
        <div className="text-center">
          <h2 className="text-sm font-extrabold text-[#FFF6EB]">Audio Room</h2>
          <div className="text-[9px] font-mono text-[#F5D680]">
            Audio-Only · 342 Listeners
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveSheet({ type: 'audioRequests' })}
          className="px-2.5 py-1.5 rounded-xl bg-[#E5B95C]/15 border border-[#E5B95C]/35 text-[10px] font-bold text-[#F5D680] cursor-pointer"
        >
          Requests ({audioSeatRequests.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3">
        <div className="studio-glass-card rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase text-[#E5B95C] font-bold">
              Public Audio Stage
            </div>
            <div className="font-bold text-[#FFF6EB] truncate">{audioTitle}</div>
          </div>
          <button
            type="button"
            onClick={() => setAudioHostMuted((v) => !v)}
            className={`px-3 py-1.5 rounded-xl font-bold shrink-0 cursor-pointer ${
              audioHostMuted
                ? 'bg-rose-950/80 text-rose-200 border border-rose-500/40'
                : 'studio-gold-btn'
            }`}
          >
            {audioHostMuted ? '🔇 Muted' : '🎙️ Live'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {audioSeats.map((s) => (
            <div
              key={s.seatNo}
              className={`p-2.5 rounded-2xl bg-[#1D120C] border ${
                s.name ? 'border-[#E5B95C]/35' : 'border-[#E5B95C]/15 border-dashed'
              } flex flex-col items-center text-center gap-1`}
            >
              <div
                className={`w-11 h-11 rounded-full ${
                  s.name
                    ? 'bg-gradient-to-br from-[#F5D680] to-[#AD7F22] text-[#110A07]'
                    : 'bg-[#090503] text-[#FFF6EB]/40'
                } font-extrabold text-xs flex items-center justify-center`}
              >
                {s.name ? s.name.slice(0, 2).toUpperCase() : `#${s.seatNo}`}
              </div>
              <div className="text-[10px] font-bold text-[#FFF6EB] truncate w-full">
                {s.name || `Open Seat ${s.seatNo}`}
              </div>
              {s.name && !s.isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    setAudioSeats((prev) =>
                      prev.map((x) =>
                        x.seatNo === s.seatNo ? { ...x, name: null, publicId: null } : x
                      )
                    );
                    onShowToast(`Seat #${s.seatNo} vacated`);
                  }}
                  className="text-[9px] font-mono text-rose-300 cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <span className="text-[9px] font-mono text-[#F5D680]/75">
                  {s.isHost ? 'Host' : 'Available'}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="studio-glass-card rounded-2xl p-3 space-y-1.5 max-h-[135px] overflow-y-auto no-scrollbar">
          {audioComments.map((c) => (
            <div key={c.id} className="text-[11px]">
              <span className="font-bold text-[#F5D680]">{c.user}:</span>
              <span className="text-[#FFF6EB]/90"> {c.text}</span>
            </div>
          ))}
        </div>

        {audioEmojiOpen && (
          <div className="rounded-2xl bg-[#1D120C] border border-[#E5B95C]/35 p-2 grid grid-cols-6 gap-1">
            {EMOJI_CATEGORIES.Popular.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setAudioCommentInput((v) => v + em)}
                className="py-1 text-base hover:bg-[#E5B95C]/20 rounded-lg cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 bg-[#090503]/95 border-t border-[#E5B95C]/15 flex items-center gap-1.5 shrink-0">
        <div className="flex-1 flex items-center bg-[#110A07] border border-[#E5B95C]/30 rounded-2xl px-2.5 py-1.5">
          <input
            type="text"
            value={audioCommentInput}
            onChange={(e) => setAudioCommentInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && audioCommentInput.trim()) {
                setAudioComments((prev) => [
                  ...prev,
                  {
                    id: `ac_${Date.now()}`,
                    user: effectiveName,
                    publicId: effectivePublicId,
                    text: audioCommentInput.trim(),
                  },
                ]);
                setAudioCommentInput('');
                setAudioEmojiOpen(false);
              }
            }}
            placeholder="Write a comment..."
            className="flex-1 min-w-0 bg-transparent text-xs text-[#FFF6EB] placeholder:text-[#FFF6EB]/50 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setAudioEmojiOpen((v) => !v)}
            className="px-1 text-sm cursor-pointer"
          >
            😊
          </button>
          <button
            type="button"
            onClick={() => {
              if (!audioCommentInput.trim()) return;
              setAudioComments((prev) => [
                ...prev,
                {
                  id: `ac_${Date.now()}`,
                  user: effectiveName,
                  publicId: effectivePublicId,
                  text: audioCommentInput.trim(),
                },
              ]);
              setAudioCommentInput('');
              setAudioEmojiOpen(false);
            }}
            className="text-[11px] font-extrabold text-[#F5D680] pl-1 cursor-pointer"
          >
            ➤
          </button>
        </div>
        <button
          type="button"
          onClick={() =>
            setActiveSheet({ type: 'gifts', tab: 'free', contextLabel: 'Audio Room' })
          }
          className="w-9 h-9 rounded-2xl studio-gold-btn flex items-center justify-center text-sm shrink-0 cursor-pointer"
          title="Gift"
        >
          🎁
        </button>
      </div>
    </div>
  );

  // =====================================================================
  // SCREEN 7: PRIVATE AUDIO ROOM (MANUAL 5-DIGIT CODE, ZERO VIDEO)
  // =====================================================================
  const renderPrivateRoom = () => {
    const currentCode = privateDigits.join('');
    const isValid5Digits = /^\d{5}$/.test(currentCode);

    return (
      <div className="flex-1 flex flex-col bg-[#110A07] text-xs text-[#FFF6EB] overflow-hidden">
        <div className="px-4 pt-10 pb-3 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#090503]/90 shrink-0">
          <button
            type="button"
            onClick={() => setScreen('live_setup')}
            className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] font-semibold cursor-pointer"
          >
            ← Back
          </button>
          <div className="text-center">
            <h2 className="text-sm font-extrabold text-[#FFF6EB]">Private Room</h2>
            <div className="text-[9px] font-mono text-[#F5D680]">
              Audio-Only · Hidden · Manual 5-Digit Code
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSheet({ type: 'privateRequests' })}
            className="px-2.5 py-1.5 rounded-xl bg-[#E5B95C]/15 border border-[#E5B95C]/35 text-[10px] font-bold text-[#F5D680] cursor-pointer"
          >
            Join ({privateJoinRequests.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3">
          <div className="studio-glass-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                Manual 5-Digit Code (Host Chosen)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-mono text-[10px] ${
                  privateOpen && !privateExpired
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-[#090503] text-[#F5D680] border border-[#E5B95C]/25'
                }`}
              >
                {privateExpired ? 'Expired' : privateOpen ? 'Active' : 'Setup'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    privateDigitRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={privateDigits[idx]}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 1);
                    setPrivateDigits((prev) => {
                      const next = [...prev];
                      next[idx] = clean;
                      return next;
                    });
                    if (clean && idx < 4) {
                      privateDigitRefs.current[idx + 1]?.focus();
                    }
                  }}
                  placeholder="•"
                  className="h-11 rounded-xl bg-[#090503] border border-[#E5B95C]/40 text-center font-mono text-base font-extrabold text-[#FCE9B2] focus:outline-none focus:border-[#F5D680]"
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[#FFF6EB]/65">Seats:</span>
              <div className="flex gap-1">
                {([4, 8, 12] as const).map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setPrivateCapacity(cap)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer ${
                      privateCapacity === cap
                        ? 'studio-gold-btn border-[#FCE9B2]'
                        : 'bg-[#090503] text-[#FFF6EB]/75 border-[#E5B95C]/20'
                    }`}
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={async () => {
                  if (!isValid5Digits) {
                    onShowToast('Enter a manual 5-digit numeric code first');
                    return;
                  }
                  setPrivateOpen(true);
                  setPrivateExpired(false);
                  if (user) {
                    const hashed = await hashPrivateRoomCode(currentCode);
                    startLiveRoomSession({
                      hostUid: user.uid,
                      hostName: effectiveName,
                      hostAvatar: effectiveAvatar,
                      title: `${effectiveName}'s Private Lounge`,
                      category: 'Audio',
                      mode: 'private_room',
                      isPrivate: true,
                      privateCodeHash: hashed,
                      cameraOn: false,
                      micOn: true,
                      filterId: 'natural',
                    }).catch(() => {});
                  }
                  onShowToast(`Private Audio Room opened (Code: ${currentCode})`);
                }}
                className="py-2 rounded-xl studio-gold-btn font-bold text-[11px] cursor-pointer"
              >
                {privateOpen ? 'Room Open ✓' : 'Open Room'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrivateLocked((v) => !v);
                  onShowToast(
                    privateLocked ? 'Private room unlocked' : 'Private room locked'
                  );
                }}
                className="py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/30 font-bold text-[11px] text-[#FFF6EB] cursor-pointer"
              >
                {privateLocked ? 'Unlock' : 'Lock'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrivateExpired((v) => !v);
                  onShowToast(
                    privateExpired
                      ? '5-digit code re-enabled'
                      : '5-digit code marked expired'
                  );
                }}
                className="py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/30 font-bold text-[11px] text-[#F5D680] cursor-pointer"
              >
                {privateExpired ? 'Re-enable' : 'Expire Code'}
              </button>
            </div>
          </div>

          <div className="studio-glass-card rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                Friend Code Check (Rate-Limited)
              </span>
              {privateCooldownSec > 0 ? (
                <span className="text-[10px] font-mono text-rose-300">
                  Cooldown {privateCooldownSec}s
                </span>
              ) : (
                <span className="text-[10px] font-mono text-[#FFF6EB]/60">
                  {privateWrongAttempts}/3 tries
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={privateFriendCode}
                onChange={(e) =>
                  setPrivateFriendCode(e.target.value.replace(/\D/g, '').slice(0, 5))
                }
                placeholder="Enter 5-digit code"
                className="flex-1 px-3 py-2 rounded-xl bg-[#090503] border border-[#E5B95C]/25 font-mono text-xs text-[#FFF6EB]"
              />
              <button
                type="button"
                onClick={() => {
                  if (privateCooldownSec > 0) {
                    onShowToast(`Rate-limited. Wait ${privateCooldownSec}s`);
                    return;
                  }
                  if (privateExpired) {
                    onShowToast('Code expired');
                    return;
                  }
                  if (isValid5Digits && privateFriendCode === currentCode) {
                    setPrivateWrongAttempts(0);
                    onShowToast('5-digit code verified! Seat request eligible.');
                  } else {
                    const nextWrong = privateWrongAttempts + 1;
                    setPrivateWrongAttempts(nextWrong);
                    if (nextWrong >= 3) {
                      setPrivateCooldownSec(30);
                      onShowToast('Too many wrong attempts. 30s cooldown active.');
                    } else {
                      onShowToast(`Invalid 5-digit code (${nextWrong}/3)`);
                    }
                  }
                }}
                className="px-3.5 py-2 rounded-xl studio-gold-btn font-bold text-[11px] cursor-pointer"
              >
                Verify
              </button>
            </div>
          </div>

          <div className="studio-glass-card rounded-2xl p-3 space-y-1.5 max-h-[120px] overflow-y-auto no-scrollbar">
            {privateComments.map((c) => (
              <div key={c.id} className="text-[11px]">
                <span className="font-bold text-[#F5D680]">{c.user}:</span>
                <span className="text-[#FFF6EB]/90"> {c.text}</span>
              </div>
            ))}
          </div>

          {privateEmojiOpen && (
            <div className="rounded-2xl bg-[#1D120C] border border-[#E5B95C]/35 p-2 grid grid-cols-6 gap-1">
              {EMOJI_CATEGORIES.Popular.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setPrivateCommentInput((v) => v + em)}
                  className="py-1 text-base hover:bg-[#E5B95C]/20 rounded-lg cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 bg-[#090503]/95 border-t border-[#E5B95C]/15 flex items-center gap-1.5 shrink-0">
          <div className="flex-1 flex items-center bg-[#110A07] border border-[#E5B95C]/30 rounded-2xl px-2.5 py-1.5">
            <input
              type="text"
              value={privateCommentInput}
              onChange={(e) => setPrivateCommentInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && privateCommentInput.trim()) {
                  setPrivateComments((prev) => [
                    ...prev,
                    {
                      id: `pc_${Date.now()}`,
                      user: effectiveName,
                      publicId: effectivePublicId,
                      text: privateCommentInput.trim(),
                    },
                  ]);
                  setPrivateCommentInput('');
                  setPrivateEmojiOpen(false);
                }
              }}
              placeholder="Write a comment..."
              className="flex-1 min-w-0 bg-transparent text-xs text-[#FFF6EB] placeholder:text-[#FFF6EB]/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setPrivateEmojiOpen((v) => !v)}
              className="px-1 text-sm cursor-pointer"
            >
              😊
            </button>
            <button
              type="button"
              onClick={() => {
                if (!privateCommentInput.trim()) return;
                setPrivateComments((prev) => [
                  ...prev,
                  {
                    id: `pc_${Date.now()}`,
                    user: effectiveName,
                    publicId: effectivePublicId,
                    text: privateCommentInput.trim(),
                  },
                ]);
                setPrivateCommentInput('');
                setPrivateEmojiOpen(false);
              }}
              className="text-[11px] font-extrabold text-[#F5D680] pl-1 cursor-pointer"
            >
              ➤
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              setActiveSheet({ type: 'gifts', tab: 'free', contextLabel: 'Private Room' })
            }
            className="w-9 h-9 rounded-2xl studio-gold-btn flex items-center justify-center text-sm shrink-0 cursor-pointer"
            title="Gift"
          >
            🎁
          </button>
        </div>
      </div>
    );
  };

  // =====================================================================
  // BOTTOM SHEETS & CONFIRMATION OVERLAYS
  // =====================================================================
  const renderBottomSheet = () => {
    if (activeSheet.type === 'none') return null;

    return (
      <div
        className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end"
        onClick={(e) => {
          if (e.target === e.currentTarget) setActiveSheet({ type: 'none' });
        }}
      >
        <div className="studio-sheet-up w-full max-h-[86%] rounded-t-[28px] bg-[#1D120C] border-t border-x border-[#E5B95C]/40 shadow-2xl flex flex-col overflow-hidden text-[#FFF6EB]">
          {activeSheet.type === 'preLiveSettings' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    Live Settings
                  </span>
                  <h3 className="text-sm font-bold text-[#FFF6EB]">
                    Broadcast Preferences
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setBeautyGlow((v) => !v)}
                  className="w-full p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold">Beauty Skin Glow</span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold ${
                      beautyGlow
                        ? 'studio-gold-btn'
                        : 'bg-[#1D120C] text-[#FFF6EB]/60'
                    }`}
                  >
                    {beautyGlow ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMirrorFrontCam((v) => !v)}
                  className="w-full p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold">Mirror Front Camera</span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold ${
                      mirrorFrontCam
                        ? 'studio-gold-btn'
                        : 'bg-[#1D120C] text-[#FFF6EB]/60'
                    }`}
                  >
                    {mirrorFrontCam ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setHdStream((v) => !v)}
                  className="w-full p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold">HD Camera Resolution</span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold ${
                      hdStream
                        ? 'studio-gold-btn'
                        : 'bg-[#1D120C] text-[#FFF6EB]/60'
                    }`}
                  >
                    {hdStream ? '1080p HD' : '720p HD'}
                  </span>
                </button>
                <div className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F5D680]">Creator Beauty Retouch</span>
                    <span className="text-[10px] text-emerald-300">Viewers see Natural</span>
                  </div>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Skin Smoothness</span>
                      <span className="font-mono text-[#F5D680]">{skinSmooth}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={skinSmooth}
                      onChange={(e) => {
                        setSkinSmooth(Number(e.target.value));
                        setHasUserPickedFilter(true);
                      }}
                      className="w-full accent-[#E5B95C]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Face Brightness</span>
                      <span className="font-mono text-[#F5D680]">{faceBrightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={90}
                      max={130}
                      value={faceBrightness}
                      onChange={(e) => {
                        setFaceBrightness(Number(e.target.value));
                        setHasUserPickedFilter(true);
                      }}
                      className="w-full accent-[#E5B95C]"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet({ type: 'none' });
                    setScreen('pk_1v1');
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/30 text-xs font-bold text-[#F5D680] cursor-pointer"
                >
                  Open 1V1 PK Setup ›
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet({ type: 'none' });
                    setScreen('audio_room');
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#1D120C] border border-[#E5B95C]/30 text-xs font-bold text-[#FFF6EB]/85 cursor-pointer"
                >
                  Open Public Audio Room ›
                </button>
              </div>
            </>
          )}

          {activeSheet.type === 'viewerBreakdown' && (() => {
            const reals = viewers.filter((v) => v.kind === 'REAL_USER');
            const bots = viewers.filter((v) => v.kind === 'BOT_SYS');
            const list =
              activeSheet.tab === 'Real Users'
                ? reals
                : activeSheet.tab === 'System Bots'
                ? bots
                : viewers;
            return (
              <>
                <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                      Viewer Breakdown
                    </span>
                    <h3 className="text-sm font-bold">
                      Total Viewers: {totalViewers}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSheet({ type: 'none' })}
                    className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-4 overflow-y-auto space-y-3 text-xs">
                  <div className="rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 p-2.5 flex items-center justify-between">
                    <span className="text-[11px] text-[#FFF6EB]/75">
                      Dynamic Viewer Count:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTotalViewers((v) => Math.max(1, v - 10))}
                        className="px-2.5 py-1 rounded-lg bg-[#1D120C] border border-[#E5B95C]/25 font-mono font-bold text-[#F5D680] cursor-pointer"
                      >
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() => setTotalViewers((v) => v + 15)}
                        className="px-2.5 py-1 rounded-lg studio-gold-btn font-mono font-bold cursor-pointer"
                      >
                        +15
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20">
                    {(['All', 'Real Users', 'System Bots'] as const).map((tb) => (
                      <button
                        key={tb}
                        type="button"
                        onClick={() =>
                          setActiveSheet({ type: 'viewerBreakdown', tab: tb })
                        }
                        className={`py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                          activeSheet.tab === tb
                            ? 'studio-gold-btn'
                            : 'text-[#FFF6EB]/70'
                        }`}
                      >
                        {tb === 'All' ? `All (${totalViewers})` : tb}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {list.map((u) => (
                      <button
                        key={u.publicId}
                        type="button"
                        onClick={() =>
                          setActiveSheet({
                            type: 'viewerProfile',
                            viewer: u,
                            showManage: false,
                          })
                        }
                        className={`w-full text-left p-2.5 rounded-xl bg-[#110A07] hover:bg-[#2A1A11] border ${
                          u.kind === 'BOT_SYS'
                            ? 'border-amber-500/20'
                            : 'border-emerald-500/25'
                        } flex items-center justify-between cursor-pointer`}
                      >
                        <div>
                          <div className="font-bold flex items-center gap-1.5">
                            <span>{u.name}</span>
                            {u.isAdmin && (
                              <span className="px-1.5 py-0.2 rounded bg-[#E5B95C]/20 text-[#F5D680] text-[9px] font-mono">
                                ADMIN
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-[10px] font-mono ${
                              u.kind === 'BOT_SYS'
                                ? 'text-amber-300/75'
                                : 'text-emerald-300'
                            }`}
                          >
                            {u.publicId} ·{' '}
                            {u.kind === 'BOT_SYS' ? 'System Bot ID' : 'Real User ID'}
                          </div>
                        </div>
                        <span className="text-[#F5D680] text-xs font-semibold">
                          Profile ›
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}

          {activeSheet.type === 'viewerProfile' && (() => {
            const { viewer, showManage } = activeSheet;
            return (
              <>
                <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                    Viewer Profile
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSheet({ type: 'none' })}
                    className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-5 space-y-4 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#F5D680] via-[#E5B95C] to-amber-800 p-[2px] shrink-0">
                        <div className="w-full h-full rounded-full bg-[#110A07] flex items-center justify-center text-base font-extrabold text-[#FCE9B2]">
                          {viewer.name.slice(0, 2).toUpperCase()}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-extrabold truncate">
                            {viewer.name}
                          </h4>
                          {viewer.isAdmin && (
                            <span className="px-1.5 py-0.2 rounded bg-[#E5B95C]/20 text-[#F5D680] text-[9px] font-mono">
                              ADMIN
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#F5D680] mt-0.5">
                          {viewer.publicId}
                        </div>
                        <div className="text-[10px] font-mono text-[#FFF6EB]/60 mt-0.5">
                          {viewer.kind === 'BOT_SYS'
                            ? 'System Bot ID'
                            : 'MEEi Public User ID'}{' '}
                          · {viewer.muted ? 'Muted' : 'Active'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveSheet({
                          type: 'viewerProfile',
                          viewer,
                          showManage: !showManage,
                        })
                      }
                      className="px-3.5 py-2 rounded-xl studio-gold-btn text-xs font-extrabold shrink-0 cursor-pointer"
                    >
                      {showManage ? 'Hide Manage' : 'Manage'}
                    </button>
                  </div>

                  {showManage && (
                    <div className="pt-3 border-t border-[#E5B95C]/20 space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                        Manage Actions
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: `Kick Out ${viewer.name}?`,
                              message: `Confirm kicking out ${viewer.name} (${viewer.publicId})?`,
                              confirmText: 'Kick Out',
                              danger: true,
                              onConfirm: () => {
                                setViewers((prev) =>
                                  prev.filter((x) => x.publicId !== viewer.publicId)
                                );
                                setTotalViewers((n) => Math.max(0, n - 1));
                                setActiveSheet({ type: 'none' });
                                onShowToast(`${viewer.name} kicked out`);
                              },
                            })
                          }
                          className="p-3 rounded-2xl bg-rose-950/75 hover:bg-rose-900/85 border border-rose-500/40 text-left flex items-center gap-2 cursor-pointer"
                        >
                          <span>🚫</span>
                          <div>
                            <div className="font-bold text-rose-200">Kick Out</div>
                            <div className="text-[9px] text-rose-200/70">
                              Remove viewer
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...viewer, muted: !viewer.muted };
                            setViewers((prev) =>
                              prev.map((x) =>
                                x.publicId === viewer.publicId ? updated : x
                              )
                            );
                            setActiveSheet({
                              type: 'viewerProfile',
                              viewer: updated,
                              showManage: true,
                            });
                            onShowToast(
                              `${viewer.name} ${updated.muted ? 'muted' : 'unmuted'}`
                            );
                          }}
                          className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 text-left flex items-center gap-2 cursor-pointer"
                        >
                          <span>{viewer.muted ? '🔊' : '🔇'}</span>
                          <div>
                            <div className="font-bold">
                              {viewer.muted ? 'Unmute' : 'Mute'}
                            </div>
                            <div className="text-[9px] text-[#FFF6EB]/65">
                              Toggle mute
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = {
                              ...viewer,
                              isAdmin: !viewer.isAdmin,
                            };
                            setViewers((prev) =>
                              prev.map((x) =>
                                x.publicId === viewer.publicId ? updated : x
                              )
                            );
                            setActiveSheet({
                              type: 'viewerProfile',
                              viewer: updated,
                              showManage: true,
                            });
                            onShowToast(
                              `${viewer.name} ${
                                updated.isAdmin
                                  ? 'promoted to Admin'
                                  : 'Admin removed'
                              }`
                            );
                          }}
                          className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 text-left flex items-center gap-2 cursor-pointer"
                        >
                          <span>🛡️</span>
                          <div>
                            <div className="font-bold text-[#F5D680]">
                              {viewer.isAdmin ? 'Remove Admin' : 'Make Admin'}
                            </div>
                            <div className="text-[9px] text-[#FFF6EB]/65">
                              Admin access
                            </div>
                          </div>
                        </button>

                        <div className="p-3 rounded-2xl bg-[#090503]/80 border border-[#E5B95C]/20 border-dashed text-left flex items-center gap-2 opacity-70">
                          <span>⏳</span>
                          <div>
                            <div className="font-semibold text-[#FFF6EB]/75">
                              Slot 4
                            </div>
                            <div className="text-[9px] font-mono text-[#E5B95C]">
                              Pending Confirmation
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {activeSheet.type === 'threeLineMenu' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    Creator Menu
                  </span>
                  <h3 className="text-sm font-bold">Organized Studio Controls</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                    Camera &amp; Audio Controls
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = cameraFacing === 'Front' ? 'Back' : 'Front';
                        setCameraFacing(next);
                        onShowToast(`Camera switched to ${next}`);
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center gap-2 cursor-pointer"
                    >
                      <span>🔄</span>
                      <div className="text-left">
                        <div className="font-bold">Front / Back Cam</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {cameraFacing}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !cameraOn;
                        setCameraOn(next);
                        if (activeRoom && user) {
                          updateLiveRoomSession(activeRoom.roomId, {
                            cameraOn: next,
                          }).catch(() => {});
                        }
                        onShowToast(`Camera ${next ? 'ON' : 'OFF'}`);
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center gap-2 cursor-pointer"
                    >
                      <span>📹</span>
                      <div className="text-left">
                        <div className="font-bold">Cam On / Off</div>
                        <div
                          className={`text-[10px] font-mono ${
                            cameraOn ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {cameraOn ? 'ON' : 'OFF'}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !micOn;
                        setMicOn(next);
                        if (activeRoom && user) {
                          updateLiveRoomSession(activeRoom.roomId, {
                            micOn: next,
                          }).catch(() => {});
                        }
                        onShowToast(`Microphone ${next ? 'ON' : 'OFF'}`);
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center gap-2 cursor-pointer"
                    >
                      <span>{micOn ? '🎙️' : '🔇'}</span>
                      <div className="text-left">
                        <div className="font-bold">Mic On / Off</div>
                        <div
                          className={`text-[10px] font-mono ${
                            micOn ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {micOn ? 'ON' : 'OFF'}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = CAMERA_FILTERS.findIndex(
                          (f) => f.id === selectedFilterId
                        );
                        const next =
                          CAMERA_FILTERS[(idx + 1) % CAMERA_FILTERS.length];
                        applyFilterPreset(next, true);
                        onShowToast(`Beauty filter: ${next.name} (Creator view only)`);
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center gap-2 cursor-pointer"
                    >
                      <span>✦</span>
                      <div className="text-left">
                        <div className="font-bold">Beauty Filter</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {activeFilter.name}
                        </div>
                      </div>
                    </button>
                  </div>
                  {!isViewerMode && (
                    <div className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 space-y-2 mt-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#F5D680]">
                          Live Beauty Studio (Creator Only)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFaceRingLight((v) => !v);
                            setHasUserPickedFilter(true);
                          }}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold cursor-pointer ${
                            faceRingLight ? 'studio-gold-btn' : 'bg-[#1D120C] text-zinc-400'
                          }`}
                        >
                          Ring {faceRingLight ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 text-[10.5px]">
                        <label className="space-y-0.5">
                          <div className="flex justify-between">
                            <span>Smooth</span>
                            <span className="font-mono text-[#F5D680]">{skinSmooth}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={skinSmooth}
                            onChange={(e) => {
                              setSkinSmooth(Number(e.target.value));
                              setHasUserPickedFilter(true);
                            }}
                            className="w-full accent-[#E5B95C]"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <div className="flex justify-between">
                            <span>Bright</span>
                            <span className="font-mono text-[#F5D680]">{faceBrightness}%</span>
                          </div>
                          <input
                            type="range"
                            min={90}
                            max={130}
                            value={faceBrightness}
                            onChange={(e) => {
                              setFaceBrightness(Number(e.target.value));
                              setHasUserPickedFilter(true);
                            }}
                            className="w-full accent-[#E5B95C]"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                    PK &amp; Room
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSheet({ type: 'none' });
                        setScreen('punishment_pk');
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/35 flex items-center gap-2 cursor-pointer"
                    >
                      <span>⚡</span>
                      <span className="font-bold text-[#F5D680]">
                        Punishment PK
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSheet({ type: 'none' });
                        onShowToast(`Notice: ${roomNotice}`);
                      }}
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 flex items-center gap-2 cursor-pointer"
                    >
                      <span>📌</span>
                      <span className="font-bold">Room Notice</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C] font-bold">
                    Moderation &amp; Exit
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSheet({
                          type: 'viewerBreakdown',
                          tab: 'Real Users',
                        })
                      }
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20 flex items-center gap-2 cursor-pointer"
                    >
                      <span>🛡️</span>
                      <span className="font-bold">Viewers &amp; Block</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSheet({ type: 'none' });
                        handleSafeExit();
                      }}
                      className="p-3 rounded-2xl bg-rose-950/75 border border-rose-500/40 flex items-center gap-2 cursor-pointer"
                    >
                      <span>⏹️</span>
                      <span className="font-bold text-rose-200">Safe Exit</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeSheet.type === 'guestLive' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    Guest Live
                  </span>
                  <h3 className="text-sm font-bold">
                    Co-Host Seats &amp; Layout
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs overflow-y-auto">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#110A07] border border-[#E5B95C]/20">
                  <span className="text-[#FFF6EB]/80">Guest Layout:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setGuestLayout((l) =>
                        l === 'Picture-in-Picture'
                          ? 'Split Grid'
                          : 'Picture-in-Picture'
                      )
                    }
                    className="px-3 py-1 rounded-lg studio-gold-btn text-[11px] font-bold cursor-pointer"
                  >
                    {guestLayout}
                  </button>
                </div>

                {remoteRequests
                  .filter((r) => r.status === 'pending')
                  .map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-[#110A07] border border-emerald-500/35 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold">{r.requesterName} (Live)</div>
                        <div className="text-[10px] font-mono text-emerald-300">
                          {r.requesterPublicId}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (activeRoom) {
                              respondLiveRoomJoinRequest({
                                roomId: activeRoom.roomId,
                                requestId: r.id,
                                status: 'approved',
                              }).catch(() => {});
                            }
                            setActiveGuests([
                              {
                                id: r.id,
                                name: r.requesterName,
                                publicId: r.requesterPublicId,
                              },
                            ]);
                            setActiveSheet({ type: 'none' });
                            onShowToast(`${r.requesterName} joined Guest Live`);
                          }}
                          className="px-3 py-1.5 rounded-xl studio-gold-btn text-[11px] font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeRoom) {
                              respondLiveRoomJoinRequest({
                                roomId: activeRoom.roomId,
                                requestId: r.id,
                                status: 'rejected',
                              }).catch(() => {});
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}

                {guestRequests.length === 0 &&
                remoteRequests.filter((r) => r.status === 'pending').length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#110A07] text-center text-[#FFF6EB]/60">
                    No pending guest requests.
                  </div>
                ) : (
                  guestRequests.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold">{g.name}</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {g.publicId}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveGuests([g]);
                            setGuestRequests((prev) =>
                              prev.filter((x) => x.id !== g.id)
                            );
                            setActiveSheet({ type: 'none' });
                            onShowToast(`${g.name} joined Guest Live`);
                          }}
                          className="px-3 py-1.5 rounded-xl studio-gold-btn text-[11px] font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setGuestRequests((prev) =>
                              prev.filter((x) => x.id !== g.id)
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeSheet.type === 'pkMenu' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    PK Functions
                  </span>
                  <h3 className="text-sm font-bold">Select PK Mode</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet({ type: 'none' });
                    setScreen('pk_1v1');
                  }}
                  className="w-full p-3.5 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center justify-between cursor-pointer"
                >
                  <div className="text-left">
                    <div className="font-bold">1V1 PK</div>
                    <div className="text-[11px] text-[#FFF6EB]/65">
                      Normal PK (1m expiry) &amp; Official PK (4h expiry)
                    </div>
                  </div>
                  <span className="text-[#F5D680] font-bold">›</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet({ type: 'none' });
                    setScreen('multi_pk');
                  }}
                  className="w-full p-3.5 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex items-center justify-between cursor-pointer"
                >
                  <div className="text-left">
                    <div className="font-bold">Multi PK</div>
                    <div className="text-[11px] text-[#FFF6EB]/65">
                      Configurable slots, teams, timer &amp; scores
                    </div>
                  </div>
                  <span className="text-[#F5D680] font-bold">›</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet({ type: 'none' });
                    setScreen('punishment_pk');
                  }}
                  className="w-full p-3.5 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/35 flex items-center justify-between cursor-pointer"
                >
                  <div className="text-left">
                    <div className="font-bold text-[#F5D680]">Punishment PK</div>
                    <div className="text-[11px] text-[#FFF6EB]/65">
                      Configurable rules, confirmation &amp; result
                    </div>
                  </div>
                  <span className="text-[#F5D680] font-bold">›</span>
                </button>
                <div className="p-3.5 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">PK Timing Settings</span>
                    <span className="text-[10px] font-mono text-[#F5D680]">
                      {normalDuration} mins
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([5, 10, 15] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setNormalDuration(d);
                          onShowToast(`PK timing set to ${d} mins`);
                        }}
                        className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          normalDuration === d
                            ? 'studio-gold-btn border-[#FCE9B2]'
                            : 'bg-[#090503] text-[#FFF6EB]/70 border-[#E5B95C]/20'
                        }`}
                      >
                        {d}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeSheet.type === 'gifts' && (() => {
            const giftItems =
              activeSheet.tab === 'free' ? mergedFreeGifts : mergedPaidGifts;
            return (
              <>
                <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                      {activeSheet.contextLabel}
                    </span>
                    <h3 className="text-sm font-bold">Send Gift</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSheet({ type: 'none' })}
                    className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#110A07] border border-[#E5B95C]/20">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSheet({
                          ...activeSheet,
                          tab: 'free',
                        })
                      }
                      className={`py-2 rounded-xl font-bold cursor-pointer ${
                        activeSheet.tab === 'free'
                          ? 'studio-gold-btn'
                          : 'text-[#FFF6EB]/70'
                      }`}
                    >
                      Free Gifts 🎁
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSheet({
                          ...activeSheet,
                          tab: 'paid',
                        })
                      }
                      className={`py-2 rounded-xl font-bold cursor-pointer ${
                        activeSheet.tab === 'paid'
                          ? 'studio-gold-btn'
                          : 'text-[#FFF6EB]/70'
                      }`}
                    >
                      VIP Gifts 💎🎁
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {giftItems.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => handleSendGift(g.name, g.icon, g.points)}
                        className="p-3 rounded-2xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <span className="text-2xl">{g.icon}</span>
                        <span className="font-bold">{g.name}</span>
                        <span
                          className={`text-[10px] font-mono ${
                            activeSheet.tab === 'free'
                              ? 'text-emerald-300'
                              : 'text-[#F5D680]'
                          }`}
                        >
                          {g.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}

          {activeSheet.type === 'audioRequests' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    Audio Seats
                  </span>
                  <h3 className="text-sm font-bold">
                    Seat Requests ({audioSeatRequests.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                {audioSeatRequests.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#110A07] text-center text-[#FFF6EB]/60">
                    No pending seat requests.
                  </div>
                ) : (
                  audioSeatRequests.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold">{r.name}</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {r.publicId}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const openIdx = audioSeats.findIndex((s) => !s.name);
                            if (openIdx === -1) {
                              onShowToast('No open seat available');
                              return;
                            }
                            const seatNo = audioSeats[openIdx].seatNo;
                            setAudioSeats((prev) =>
                              prev.map((s) =>
                                s.seatNo === seatNo
                                  ? { ...s, name: r.name, publicId: r.publicId }
                                  : s
                              )
                            );
                            setAudioSeatRequests((prev) =>
                              prev.filter((x) => x.id !== r.id)
                            );
                            setActiveSheet({ type: 'none' });
                            onShowToast(`${r.name} seated at #${seatNo}`);
                          }}
                          className="px-3 py-1.5 rounded-xl studio-gold-btn font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAudioSeatRequests((prev) =>
                              prev.filter((x) => x.id !== r.id)
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeSheet.type === 'privateRequests' && (
            <>
              <div className="px-5 py-4 border-b border-[#E5B95C]/20 flex items-center justify-between bg-[#110A07]">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#E5B95C]">
                    Private Approval
                  </span>
                  <h3 className="text-sm font-bold">
                    Join Requests ({privateJoinRequests.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet({ type: 'none' })}
                  className="w-8 h-8 rounded-full bg-[#1D120C] border border-[#E5B95C]/25 text-[#F5D680] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                {privateJoinRequests.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[#110A07] text-center text-[#FFF6EB]/60">
                    No pending join requests.
                  </div>
                ) : (
                  privateJoinRequests.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-[#110A07] border border-[#E5B95C]/25 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold">{r.name}</div>
                        <div className="text-[10px] font-mono text-[#F5D680]">
                          {r.publicId}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPrivateJoinRequests((prev) =>
                              prev.filter((x) => x.id !== r.id)
                            );
                            setActiveSheet({ type: 'none' });
                            onShowToast(`${r.name} approved into Private Room`);
                          }}
                          className="px-3 py-1.5 rounded-xl studio-gold-btn font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPrivateJoinRequests((prev) =>
                              prev.filter((x) => x.id !== r.id)
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#1D120C] text-rose-200 font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#090503] text-[#FFF6EB] overflow-hidden">
      {screen === 'live_setup' && renderPreLiveSetup()}
      {screen === 'creator_live' && renderCreatorLive()}
      {screen === 'pk_1v1' && render1v1Pk()}
      {screen === 'multi_pk' && renderMultiPk()}
      {screen === 'punishment_pk' && renderPunishmentPk()}
      {screen === 'audio_room' && renderAudioRoom()}
      {screen === 'private_room' && renderPrivateRoom()}

      {renderBottomSheet()}

      {confirmState && (
        <div
          className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmState(null);
          }}
        >
          <div className="studio-sheet-up w-full max-w-[330px] rounded-3xl bg-[#1D120C] border border-[#E5B95C]/50 p-5 shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#E5B95C]">
                Confirmation Dialog
              </div>
              <h3 className="text-base font-bold text-[#FFF6EB]">
                {confirmState.title}
              </h3>
              <p className="text-xs text-[#FFF6EB]/75 leading-relaxed">
                {confirmState.message}
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#110A07] hover:bg-[#2A1A11] border border-[#E5B95C]/25 text-xs font-semibold text-[#FFF6EB]/85 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                  confirmState.danger
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25'
                    : 'studio-gold-btn'
                }`}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
