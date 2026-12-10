import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Flame, Gift, MoreHorizontal, Radio, Search, Shield, Sparkles, X } from 'lucide-react';
import {
  AdminBannerConfigRecord,
  LiveRoomRecord,
  OWN_COUNTRY_CODE,
  SaMarqueeConfig,
  SharedGiftRecord,
} from '../firebase';
import { LiveStreamItem } from './AppTabsContent';
import { ResilientImage } from './ResilientImage';

interface MeeiLiveViewProps {
  publicLiveRooms: LiveRoomRecord[];
  activeStream?: LiveStreamItem | null;
  onClearActiveStream?: () => void;
  adminBanner: AdminBannerConfigRecord;
  isAdmin: boolean;
  onOpenAdminBanner?: () => void;
  onOpenSvipPanel?: () => void;
  onOpenSaAdminPanel?: (tab?: 'sa_hub' | 'gift_box' | 'stealth_live' | 'ads_banners') => void;
  sharedGifts?: SharedGiftRecord[];
  saMarquee?: SaMarqueeConfig;
  onOpenGoLive: () => void;
  onJoinLiveRoom: (room: LiveRoomRecord) => void;
  onShowToast: (msg: string) => void;
}

interface LiveHouseHostCard {
  id: string;
  name: string;
  flag: string;
  countryCode: string;
  ribbon: 'Premier' | 'Hourly';
  level: number;
  has3v3: boolean;
  caption: string;
  viewers: string;
  colors: [string, string, string];
  hair: string;
  outfit: string;
  avatarUrl?: string;
  realRoom?: LiveRoomRecord;
}

interface GiftItemDef {
  id: string;
  name: string;
  artType: string;
  emoji?: string;
  price: number;
  xp: string;
  badge?: string;
  badgeType?: 'music' | 'effect' | 'r' | 'svip' | 'lv';
  sub?: string;
  range?: string;
  owner?: string;
}

const GIFT_CATALOG: Record<'Event' | 'Hot' | 'Lucky' | 'SVIP' | 'Customized', GiftItemDef[]> = {
  Event: [
    { id: 'ev_1', name: 'Royal Scepter', artType: 'scepter', price: 10, xp: '300XP', badge: '🎵', badgeType: 'music', sub: 'THE GRAND LEGACY' },
    { id: 'ev_2', name: 'Golden Crest', artType: 'crest', price: 300, xp: '3000XP', badge: '🎵', badgeType: 'music', sub: 'THE GRAND LEGACY' },
    { id: 'ev_3', name: 'Legacy Throne', artType: 'throne', price: 900, xp: '9000XP', badge: '🎵', badgeType: 'music', sub: 'THE GRAND LEGACY' },
    { id: 'ev_4', name: 'Imperial Lion', artType: 'lion', price: 2500, xp: '25000XP', badge: '🎵', badgeType: 'music', sub: 'THE GRAND LEGACY' },
    { id: 'ev_5', name: 'Star Bow', artType: 'bow', price: 10, xp: '100XP', badge: '🎵', badgeType: 'music', sub: 'Constellation Sagittarius' },
    { id: 'ev_6', name: 'Zodiac Crown', artType: 'crown', price: 65, xp: '650XP', badge: '✨', badgeType: 'effect', sub: 'Constellation Sagittarius' },
    { id: 'ev_7', name: 'Astral Pegasus', artType: 'pegasus', price: 2000, xp: '20000XP', badge: '🎵', badgeType: 'music', sub: 'Constellation Sagittarius' },
    { id: 'ev_8', name: 'Disco Neon', artType: 'disco', price: 10, xp: '100XP', badge: '🎵', badgeType: 'music', sub: 'Dance Party' },
    { id: 'ev_9', name: 'DJ Turntable', artType: 'dj', price: 100, xp: '1000XP', badge: '✨', badgeType: 'effect', sub: 'Dance Party' },
    { id: 'ev_10', name: 'Cyber Stage', artType: 'stage', price: 2688, xp: '26880XP', badge: '🎵', badgeType: 'music', sub: 'Dance Party' },
    { id: 'ev_11', name: 'Grand Castle', artType: 'castle', price: 10000, xp: '100000XP', badge: '✨', badgeType: 'effect', sub: 'THE GRAND LEGACY' },
    { id: 'ev_12', name: 'Galaxy Empire', artType: 'galaxy', price: 18000, xp: '180000XP', badge: '✨', badgeType: 'effect', sub: 'THE GRAND LEGACY' },
  ],
  Hot: [
    { id: 'hot_1', name: 'Golden Sports Car', artType: 'car', price: 15000, xp: '150000XP', badge: '🎵', badgeType: 'music', range: '10000-40000' },
    { id: 'hot_2', name: 'Royal Lion King', artType: 'lion', price: 15000, xp: '150000XP', badge: '🎵', badgeType: 'music', range: '10000-40000' },
    { id: 'hot_3', name: 'Flaming Tiger', artType: 'tiger', price: 20000, xp: '200000XP', badge: '🎵', badgeType: 'music', range: '10000-40000' },
    { id: 'hot_4', name: 'Diamond Castle', artType: 'castle', price: 25000, xp: '250000XP', badge: '🎵', badgeType: 'music', range: '10000-40000' },
    { id: 'hot_5', name: 'Ocean Superyacht', artType: 'yacht', price: 35000, xp: '350000XP', badge: '✨', badgeType: 'effect', range: '10000-40000' },
    { id: 'hot_6', name: 'Private Jet', artType: 'jet', price: 40000, xp: '400000XP', badge: '✨', badgeType: 'effect', range: '40000-200000' },
    { id: 'hot_7', name: 'Celestial Phoenix', artType: 'phoenix', price: 50000, xp: '500000XP', badge: '✨', badgeType: 'effect', range: '40000-200000' },
    { id: 'hot_8', name: 'Emperor Dragon', artType: 'dragon', price: 75000, xp: '750000XP', badge: '✨', badgeType: 'effect', range: '40000-200000' },
    { id: 'hot_9', name: 'Rose Bouquet', artType: 'rose', price: 299, xp: '2990XP', badge: '🎵', badgeType: 'music', range: '1-10000' },
    { id: 'hot_10', name: 'Universe Throne', artType: 'throne', price: 250000, xp: '2500000XP', badge: '✨', badgeType: 'effect', range: '200000+' },
  ],
  Lucky: [
    { id: 'lk_1', name: 'Lucky Gift Box', artType: 'box', price: 1, xp: '0.2XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_2', name: 'Diamond Ring', artType: 'ring', price: 10, xp: '2XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_3', name: 'Crystal Heart', artType: 'heart', price: 20, xp: '4XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_4', name: 'Amethyst Gem', artType: 'gem', price: 50, xp: '10XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_5', name: 'Magic Atom', artType: 'atom', price: 100, xp: '20XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_6', name: 'Neon Shades', artType: 'glasses', price: 200, xp: '40XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_7', name: 'Star Wand', artType: 'scepter', price: 300, xp: '60XP', badge: 'R', badgeType: 'r' },
    { id: 'lk_8', name: 'Crystal Orb', artType: 'orb', price: 400, xp: '80XP', badge: 'R', badgeType: 'r' },
  ],
  SVIP: [
    { id: 'sv_1', name: 'Golden Pegasus', artType: 'pegasus', price: 1000, xp: '10000XP', badge: 'SVIP1', badgeType: 'svip' },
    { id: 'sv_2', name: 'Solar Phoenix', artType: 'phoenix', price: 2000, xp: '20000XP', badge: 'SVIP2', badgeType: 'svip' },
    { id: 'sv_3', name: 'Dragon Throne', artType: 'dragon', price: 3000, xp: '30000XP', badge: 'SVIP3', badgeType: 'svip' },
    { id: 'sv_4', name: 'Fire Lion', artType: 'lion', price: 4000, xp: '40000XP', badge: 'SVIP4', badgeType: 'svip' },
    { id: 'sv_5', name: 'Royal Galaxy', artType: 'galaxy', price: 5000, xp: '50000XP', badge: 'SVIP5', badgeType: 'svip' },
    { id: 'sv_6', name: 'Cosmic Palace', artType: 'castle', price: 6000, xp: '60000XP', badge: 'SVIP6', badgeType: 'svip' },
    { id: 'sv_7', name: 'Golden Angel', artType: 'wings', price: 7000, xp: '70000XP', badge: 'SVIP7', badgeType: 'svip' },
    { id: 'sv_8', name: 'Emperor Crown', artType: 'crown', price: 8000, xp: '80000XP', badge: 'SVIP8', badgeType: 'svip' },
  ],
  Customized: [
    { id: 'cu_1', name: 'Priyanka VIP', artType: 'crown', owner: 'Priyanka', price: 1500, xp: '15000XP', badge: 'LV.1', badgeType: 'lv' },
    { id: 'cu_2', name: 'Mystic Aura', artType: 'orb', owner: 'RUCHIRA', price: 1500, xp: '15000XP', badge: 'LV.2', badgeType: 'lv' },
    { id: 'cu_3', name: 'King RDX', artType: 'lion', owner: 'RDX_99', price: 1500, xp: '15000XP', badge: 'LV.1', badgeType: 'lv' },
    { id: 'cu_4', name: 'Royal Emblem', artType: 'crest', owner: 'MARISA', price: 1500, xp: '15000XP', badge: 'LV.1', badgeType: 'lv' },
    { id: 'cu_5', name: 'Riya Queen', artType: 'gem', owner: 'Riya', price: 1500, xp: '15000XP', badge: 'LV.3', badgeType: 'lv' },
    { id: 'cu_6', name: 'Neha Star', artType: 'scepter', owner: 'Neha', price: 1500, xp: '15000XP', badge: 'LV.1', badgeType: 'lv' },
    { id: 'cu_7', name: 'Shankar Boss', artType: 'throne', owner: 'Shankar', price: 1500, xp: '15000XP', badge: 'LV.2', badgeType: 'lv' },
    { id: 'cu_8', name: 'Saif Legend', artType: 'box', owner: 'Saif', price: 1500, xp: '15000XP', badge: 'LV.1', badgeType: 'lv' },
  ],
};

const SEEDED_GLOBAL_HOSTS: LiveHouseHostCard[] = [
  {
    id: 'seed_in_daizy',
    name: 'Daizy Sharma',
    flag: '🇮🇳',
    countryCode: 'IN',
    ribbon: 'Premier',
    level: 15,
    has3v3: false,
    caption: 'Mumbai Late Night Acoustic ✨',
    viewers: '52.1K',
    colors: ['#FBBF24', '#6B21A8', '#1E102E'],
    hair: '#1A110B',
    outfit: '#18181B',
  },
  {
    id: 'seed_in_raha',
    name: 'RAHA 🍀',
    flag: '🇮🇳',
    countryCode: 'IN',
    ribbon: 'Hourly',
    level: 12,
    has3v3: true,
    caption: 'Delhi PK Championship 🔥',
    viewers: '117K',
    colors: ['#FDE68A', '#B45309', '#241309'],
    hair: '#1F140E',
    outfit: '#EAB308',
  },
  {
    id: 'seed_in_aarohi',
    name: 'Aarohi Live',
    flag: '🇮🇳',
    countryCode: 'IN',
    ribbon: 'Hourly',
    level: 16,
    has3v3: false,
    caption: 'Golden Gift Battle Round 2 🔥',
    viewers: '84.9K',
    colors: ['#FDE68A', '#92400E', '#211108'],
    hair: '#1C120C',
    outfit: '#D97706',
  },
  {
    id: 'seed_in_kabir',
    name: 'Kabir Unplugged',
    flag: '🇮🇳',
    countryCode: 'IN',
    ribbon: 'Premier',
    level: 14,
    has3v3: true,
    caption: 'Bengaluru Unplugged Jam 🎸',
    viewers: '41.3K',
    colors: ['#F59E0B', '#7C2D12', '#1C110C'],
    hair: '#17100C',
    outfit: '#92400E',
  },
  {
    id: 'seed_us_prada',
    name: 'PRADA',
    flag: '🇺🇸',
    countryCode: 'US',
    ribbon: 'Premier',
    level: 12,
    has3v3: true,
    caption: 'Come say 👋 to PRADA💕',
    viewers: '22.2K',
    colors: ['#F59E0B', '#9D174D', '#2A0E1B'],
    hair: '#271710',
    outfit: '#BE185D',
  },
  {
    id: 'seed_bd_kashu',
    name: 'Kashu',
    flag: '🇧🇩',
    countryCode: 'BD',
    ribbon: 'Premier',
    level: 10,
    has3v3: false,
    caption: 'Dhaka Midnight Chill 🎶',
    viewers: '14.1K',
    colors: ['#D97706', '#78350F', '#1F1109'],
    hair: '#3B1F12',
    outfit: '#111827',
  },
  {
    id: 'seed_ph_tala',
    name: 'Tala Queen',
    flag: '🇵🇭',
    countryCode: 'PH',
    ribbon: 'Premier',
    level: 18,
    has3v3: true,
    caption: 'Manila Music & PK ✨',
    viewers: '68.4K',
    colors: ['#FBBF24', '#881337', '#260A13'],
    hair: '#17100C',
    outfit: '#9F1239',
  },
];

const UPCOMING_HOSTS = [
  { name: 'Aarohi', flag: '🇮🇳', countryCode: 'IN', eta: 'In 2m', viewers: '24.8K', colors: ['#FBBF24', '#92400E', '#2D1910'] as [string, string, string] },
  { name: 'Sophia', flag: '🇺🇸', countryCode: 'US', eta: 'In 5m', viewers: '19.4K', colors: ['#F59E0B', '#9D174D', '#2A0E1B'] as [string, string, string] },
  { name: 'Yuki', flag: '🇯🇵', countryCode: 'JP', eta: 'In 7m', viewers: '16.2K', colors: ['#FDE68A', '#6B21A8', '#1E102E'] as [string, string, string] },
  { name: 'Mateo', flag: '🇧🇷', countryCode: 'BR', eta: 'In 9m', viewers: '14.9K', colors: ['#D97706', '#78350F', '#1F1109'] as [string, string, string] },
];

const HostPortraitSvg: React.FC<{
  seedKey: string;
  colors: [string, string, string];
  hair?: string;
  outfit?: string;
}> = ({ seedKey, colors, hair = '#1C120C', outfit = '#B45309' }) => {
  const [c1, c2, c3] = colors;
  const uid = seedKey.replace(/[^a-zA-Z0-9]/g, '') || 'host';
  return (
    <svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
      <defs>
        <linearGradient id={`bg_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={c2} />
          <stop offset="55%" stopColor={c3} />
          <stop offset="100%" stopColor="#0D0705" />
        </linearGradient>
        <radialGradient id={`glow_${uid}`} cx="50%" cy="32%" r="55%">
          <stop offset="0%" stopColor={c1} stopOpacity="0.48" />
          <stop offset="100%" stopColor={c1} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`skin_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F7C9A9" />
          <stop offset="100%" stopColor="#DC9D78" />
        </linearGradient>
      </defs>
      <rect width="200" height="260" fill={`url(#bg_${uid})`} />
      <circle cx="100" cy="88" r="95" fill={`url(#glow_${uid})`} />
      <circle cx="34" cy="48" r="3" fill={c1} opacity="0.55" />
      <circle cx="166" cy="62" r="4" fill={c1} opacity="0.45" />
      <circle cx="154" cy="128" r="2.5" fill="#FFFBEB" opacity="0.5" />
      <path d="M52 105 C48 52, 152 52, 148 105 L158 195 L42 195 Z" fill={hair} />
      <path d="M36 260 C42 194, 72 178, 100 178 C128 178, 158 194, 164 260 Z" fill={outfit} />
      <path d="M74 182 Q100 206 126 182" fill="none" stroke={c1} strokeWidth="2.5" />
      <rect x="88" y="142" width="24" height="40" rx="10" fill={`url(#skin_${uid})`} />
      <ellipse cx="100" cy="112" rx="34" ry="41" fill={`url(#skin_${uid})`} />
      <ellipse cx="87" cy="109" rx="4.2" ry="3" fill="#1F1209" />
      <ellipse cx="113" cy="109" rx="4.2" ry="3" fill="#1F1209" />
      <circle cx="88" cy="108" r="1.2" fill="#FFFBEB" />
      <circle cx="114" cy="108" r="1.2" fill="#FFFBEB" />
      <path d="M91 127 Q100 135 109 127" fill="none" stroke="#B91C1C" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M64 104 C66 64, 134 64, 136 104 C124 84, 96 82, 64 104 Z" fill={hair} />
      <path d="M78 74 L90 64 L100 72 L110 64 L122 74" fill="none" stroke={c1} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
};

const GiftVisualSvg: React.FC<{ gift: GiftItemDef; size?: number }> = ({ gift, size = 44 }) => {
  if (gift.emoji) {
    return (
      <span
        style={{ fontSize: `${Math.round(size * 0.72)}px`, lineHeight: 1 }}
        className="inline-flex items-center justify-center drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]"
      >
        {gift.emoji}
      </span>
    );
  }
  const uid = gift.id;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]">
      <defs>
        <linearGradient id={`g3d_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="30%" stopColor="#FDE68A" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id={`ggem_${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="35%" stopColor="#F472B6" />
          <stop offset="75%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#3B0764" />
        </radialGradient>
        <linearGradient id={`gruby_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="45%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#4C0519" />
        </linearGradient>
        <radialGradient id={`gaura_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill={`url(#gaura_${uid})`} />
      {gift.artType === 'crown' && (
        <>
          <path d="M9 34 L6 16 L17 24 L24 11 L31 24 L42 16 L39 34 Z" fill={`url(#g3d_${uid})`} stroke="#FFFBEB" strokeWidth="1.2" />
          <rect x="9" y="34" width="30" height="5" rx="2.5" fill={`url(#g3d_${uid})`} />
          <circle cx="24" cy="26" r="3" fill={`url(#gruby_${uid})`} />
        </>
      )}
      {gift.artType === 'scepter' && (
        <>
          <line x1="12" y1="38" x2="32" y2="18" stroke={`url(#g3d_${uid})`} strokeWidth="4" strokeLinecap="round" />
          <circle cx="35" cy="14" r="7.5" fill={`url(#ggem_${uid})`} stroke="#FDE68A" strokeWidth="1.5" />
        </>
      )}
      {gift.artType === 'castle' && (
        <>
          <rect x="11" y="22" width="26" height="16" rx="2" fill={`url(#g3d_${uid})`} />
          <rect x="8" y="15" width="7" height="23" rx="1.5" fill={`url(#g3d_${uid})`} />
          <rect x="33" y="15" width="7" height="23" rx="1.5" fill={`url(#g3d_${uid})`} />
          <polygon points="18,22 24,10 30,22" fill={`url(#gruby_${uid})`} stroke="#FDE68A" strokeWidth="1" />
        </>
      )}
      {gift.artType === 'car' && (
        <>
          <path d="M7 29 L12 21 L24 20 L33 22 L41 26 L41 32 L7 32 Z" fill={`url(#g3d_${uid})`} stroke="#FFFBEB" strokeWidth="1" />
          <path d="M15 21 L19 16 L29 16 L33 22 Z" fill={`url(#ggem_${uid})`} opacity="0.92" />
          <circle cx="14" cy="32" r="5" fill="#18181B" stroke="#FDE68A" strokeWidth="2" />
          <circle cx="34" cy="32" r="5" fill="#18181B" stroke="#FDE68A" strokeWidth="2" />
        </>
      )}
      {gift.artType === 'ring' && (
        <>
          <circle cx="24" cy="28" r="10" fill="none" stroke={`url(#g3d_${uid})`} strokeWidth="4" />
          <polygon points="18,16 24,9 30,16 24,20" fill={`url(#ggem_${uid})`} stroke="#FFFBEB" strokeWidth="1.2" />
        </>
      )}
      {gift.artType === 'heart' && (
        <path
          d="M24 38 C24 38 9 28 9 18 C9 12.5 14 9 19 12 C21.5 13.5 23 16 24 17.5 C25 16 26.5 13.5 29 12 C34 9 39 12.5 39 18 C39 28 24 38 24 38 Z"
          fill={`url(#gruby_${uid})`}
          stroke="#FDE68A"
          strokeWidth="1.4"
        />
      )}
      {gift.artType === 'box' && (
        <>
          <rect x="11" y="21" width="26" height="17" rx="3" fill={`url(#gruby_${uid})`} stroke="#FDE68A" strokeWidth="1.2" />
          <rect x="9" y="16" width="30" height="6" rx="2.5" fill={`url(#g3d_${uid})`} />
          <rect x="22" y="16" width="4" height="22" fill={`url(#g3d_${uid})`} />
        </>
      )}
      {(gift.artType === 'lion' ||
        gift.artType === 'tiger' ||
        gift.artType === 'dragon' ||
        gift.artType === 'phoenix' ||
        gift.artType === 'pegasus') && (
        <>
          <circle cx="24" cy="24" r="14" fill={`url(#g3d_${uid})`} opacity="0.35" />
          <path
            d="M12 28 C12 16, 20 11, 28 13 L37 18 L31 24 L35 33 C27 37, 16 36, 12 28 Z"
            fill={`url(#g3d_${uid})`}
            stroke="#FFFBEB"
            strokeWidth="1.2"
          />
          <circle cx="28" cy="19" r="2.2" fill="#1A0E07" />
        </>
      )}
      {!['crown', 'scepter', 'castle', 'car', 'ring', 'heart', 'box', 'lion', 'tiger', 'dragon', 'phoenix', 'pegasus'].includes(gift.artType) && (
        <>
          <polygon points="24,8 37,20 24,40 11,20" fill={`url(#ggem_${uid})`} stroke="#FDE68A" strokeWidth="1.5" />
          <line x1="11" y1="20" x2="37" y2="20" stroke="#FFFBEB" strokeWidth="1.2" opacity="0.8" />
        </>
      )}
    </svg>
  );
};

export const MeeiLiveView: React.FC<MeeiLiveViewProps> = ({
  publicLiveRooms,
  activeStream = null,
  onClearActiveStream,
  adminBanner,
  isAdmin,
  onOpenAdminBanner,
  onOpenSvipPanel,
  onOpenSaAdminPanel,
  sharedGifts = [],
  saMarquee,
  onOpenGoLive,
  onJoinLiveRoom,
  onShowToast,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [exploreMode, setExploreMode] = useState(false);
  const [subTab, setSubTab] = useState<'Nearby' | 'Popular' | 'Hot Live' | 'Explore'>('Hot Live');
  const [stageHost, setStageHost] = useState<{
    name: string;
    flag: string;
    viewers: string;
    colors: [string, string, string];
    avatarUrl?: string;
    realRoom?: LiveRoomRecord;
  }>({
    name: activeStream?.hostName || 'Aarohi',
    flag: '🇮🇳',
    viewers: activeStream ? String(activeStream.viewers) : '24.8K',
    colors: ['#FBBF24', '#92400E', '#2D1910'],
    avatarUrl: activeStream?.hostAvatar,
  });

  useEffect(() => {
    if (activeStream) {
      setStageHost({
        name: activeStream.hostName,
        flag: '🇮🇳',
        viewers: activeStream.viewers >= 1000 ? `${(activeStream.viewers / 1000).toFixed(1)}K` : String(activeStream.viewers),
        colors: ['#FBBF24', '#92400E', '#2D1910'],
        avatarUrl: activeStream.hostAvatar,
      });
    }
  }, [activeStream]);

  const [following, setFollowing] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);

  const [coinBalance, setCoinBalance] = useState(2500);
  const [roomXp, setRoomXp] = useState(3200);
  const [roomLevel, setRoomLevel] = useState(0);
  const roomXpGoal = 10800;
  const [xpBoostToggle, setXpBoostToggle] = useState(true);
  const [giftTab, setGiftTab] = useState<'Event' | 'Hot' | 'Lucky' | 'SVIP' | 'Customized'>('Event');
  const [eventSubTab, setEventSubTab] = useState('All');
  const [hotSubTab, setHotSubTab] = useState('All');
  const [customGiftQuery, setCustomGiftQuery] = useState('');
  const [selectedGiftId, setSelectedGiftId] = useState('ev_1');
  const [giftQty, setGiftQty] = useState(1);
  const [customQtyOpen, setCustomQtyOpen] = useState(false);
  const [customQtyInput, setCustomQtyInput] = useState('1');

  const [chatInput, setChatInput] = useState('');
  const [comments, setComments] = useState([
    { id: 'c1', flag: '🇺🇸', sender: 'Chloe', text: 'Hello from LA! 👋' },
    { id: 'c2', flag: '🇯🇵', sender: 'Yuki', text: 'Konnichiwa MEEi! 🌸' },
    { id: 'c3', flag: '🇮🇳', sender: 'Aarav', text: 'Send gifts to boost the room 💎' },
  ]);

  const [celebrationBanner, setCelebrationBanner] = useState('');
  const [particles, setParticles] = useState<{ id: number; emoji: string; leftPx: number }[]>([]);
  const [cashRain, setCashRain] = useState<{ id: number; icon: string; leftPct: number; duration: number }[]>([]);
  const [giftBlast, setGiftBlast] = useState<{ gift: GiftItemDef; qty: number; target: string } | null>(null);

  const pushComment = (flag: string, sender: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setComments((prev) => [...prev.slice(-3), { id: `m_${Date.now()}_${Math.random()}`, flag, sender, text: clean }]);
  };

  const spawnFloatingEmoji = (emoji: string) => {
    pushComment(stageHost.flag, 'You', emoji);
    const created = Array.from({ length: 4 }, (_, i) => ({
      id: Date.now() + i,
      emoji,
      leftPx: Math.round(Math.random() * 34),
    }));
    setParticles((prev) => [...prev.slice(-10), ...created]);
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !created.some((c) => c.id === p.id)));
    }, 2200);
  };

  const triggerLuckyCashRain = () => {
    const icons = ['💵', '🪙', '💰', '✨', '💎'];
    const batch = Array.from({ length: 18 }, (_, i) => ({
      id: Date.now() + i,
      icon: icons[i % icons.length],
      leftPct: 4 + Math.random() * 90,
      duration: 1.8 + Math.random() * 0.9,
    }));
    setCashRain(batch);
    setTimeout(() => setCashRain([]), 2600);
  };

  // Merge real Firestore live rooms (strictly own-country IN below the banner) with India live hosts
  const ownCountryLiveCards = useMemo<LiveHouseHostCard[]>(() => {
    const firestoreIndiaRooms: LiveHouseHostCard[] = publicLiveRooms
      .filter((r) => r.status === 'live' && (r.countryCode || OWN_COUNTRY_CODE) === OWN_COUNTRY_CODE)
      .map((r) => ({
        id: r.roomId,
        name: r.hostName,
        flag: '🇮🇳',
        countryCode: OWN_COUNTRY_CODE,
        ribbon: r.mode === 'pk_1v1' || r.mode === 'multi_pk' ? 'Hourly' : 'Premier',
        level: 18,
        has3v3: r.mode === 'multi_pk',
        caption: r.title,
        viewers: String(Math.max(1, r.viewerCount || 1)),
        colors: ['#FBBF24', '#92400E', '#1C110C'],
        hair: '#1A110B',
        outfit: '#B45309',
        avatarUrl: r.hostAvatar,
        realRoom: r,
      }));

    const indiaSeeded = SEEDED_GLOBAL_HOSTS.filter(
      (h) => h.countryCode === OWN_COUNTRY_CODE
    );
    return [...firestoreIndiaRooms, ...indiaSeeded];
  }, [publicLiveRooms]);

  const mergedCatalog = useMemo(() => {
    const next: Record<'Event' | 'Hot' | 'Lucky' | 'SVIP' | 'Customized', GiftItemDef[]> = {
      Event: [...GIFT_CATALOG.Event],
      Hot: [...GIFT_CATALOG.Hot],
      Lucky: [...GIFT_CATALOG.Lucky],
      SVIP: [...GIFT_CATALOG.SVIP],
      Customized: [...GIFT_CATALOG.Customized],
    };

    sharedGifts
      .filter((sg) => sg.enabled !== false)
      .forEach((sg) => {
        const targetBucket: keyof typeof next =
          sg.category === 'Free' ? 'Event' : sg.category;
        const mapped: GiftItemDef = {
          id: sg.giftId,
          name: sg.name,
          artType: 'gem',
          emoji: sg.emoji,
          price: sg.price,
          xp: sg.xp || '500XP',
          badge: sg.price === 0 ? 'FREE' : 'ADMIN',
          badgeType: sg.category === 'SVIP' ? 'svip' : 'effect',
          sub: 'All',
          range: 'All',
        };
        next[targetBucket].unshift(mapped);
      });

    return next;
  }, [sharedGifts]);

  const allGifts = useMemo(() => Object.values(mergedCatalog).flat(), [mergedCatalog]);
  const selectedGift = useMemo(
    () => allGifts.find((g) => g.id === selectedGiftId) || mergedCatalog[giftTab][0] || GIFT_CATALOG[giftTab][0],
    [allGifts, giftTab, mergedCatalog, selectedGiftId]
  );

  const visibleGifts = useMemo(() => {
    let list = mergedCatalog[giftTab] || [];
    if (giftTab === 'Event' && eventSubTab !== 'All') {
      list = list.filter((g) => g.sub === eventSubTab || g.sub === 'All');
    } else if (giftTab === 'Hot' && hotSubTab !== 'All') {
      list = list.filter((g) => g.range === hotSubTab || g.range === 'All');
    } else if (giftTab === 'Customized' && customGiftQuery.trim()) {
      const q = customGiftQuery.trim().toLowerCase();
      list = list.filter(
        (g) => g.name.toLowerCase().includes(q) || (g.owner && g.owner.toLowerCase().includes(q))
      );
    }
    return list;
  }, [mergedCatalog, giftTab, eventSubTab, hotSubTab, customGiftQuery]);

  const handleSendGift = () => {
    const totalCost = selectedGift.price * giftQty;
    if (coinBalance < totalCost) {
      setCelebrationBanner(`Low Coins (${coinBalance.toLocaleString()} 🪙)! Tap wallet to +5,000.`);
      setTimeout(() => setCelebrationBanner(''), 2800);
      return;
    }
    setCoinBalance((c) => c - totalCost);
    const xpGain = Math.max(100, Math.round(totalCost * 10));
    setRoomXp((prev) => {
      let next = prev + xpGain;
      let levelBump = 0;
      while (next >= roomXpGoal) {
        next -= roomXpGoal;
        levelBump += 1;
      }
      if (levelBump > 0) setRoomLevel((l) => l + levelBump);
      return next;
    });

    const targetName = `${stageHost.flag} ${stageHost.name}`;
    setCelebrationBanner(`You x${giftQty} sent ${selectedGift.name} to ${targetName}! (+${xpGain}XP)`);
    pushComment('🎁', 'You', `x${giftQty} ${selectedGift.name} → ${targetName} (${totalCost.toLocaleString()} 🪙)`);
    setGiftBlast({ gift: selectedGift, qty: giftQty, target: targetName });
    setTimeout(() => setGiftBlast(null), 2200);
    setTimeout(() => setCelebrationBanner(''), 3400);

    if (giftTab === 'Lucky' || selectedGift.badgeType === 'r') {
      triggerLuckyCashRain();
    } else {
      spawnFloatingEmoji('💎');
    }
  };

  const handleSelectHostCard = (host: LiveHouseHostCard) => {
    if (host.realRoom) {
      onJoinLiveRoom(host.realRoom);
      return;
    }
    onClearActiveStream?.();
    setStageHost({
      name: host.name,
      flag: host.flag,
      viewers: host.viewers,
      colors: host.colors,
      avatarUrl: host.avatarUrl,
    });
    setFollowing(false);
    setExploreMode(false);
    setGiftDrawerOpen(false);
    setUpcomingOpen(false);
    setComments([
      { id: `h_${Date.now()}_1`, flag: host.flag, sender: host.name, text: `Welcome to my Global Live House! ✨` },
      { id: `h_${Date.now()}_2`, flag: '🇮🇳', sender: 'You', text: `Joined ${host.name}'s Live Room 🔥` },
    ]);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const xpPct = Math.min(100, Math.round((roomXp / roomXpGoal) * 100));

  if (exploreMode) {
    return (
      <div className="flex-1 h-full overflow-y-auto no-scrollbar bg-[#120B08] text-[#FFFBEB] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setExploreMode(false)}
            className="px-3 py-1.5 rounded-full bg-[#1C110C] border border-amber-400/50 text-amber-200 text-xs font-extrabold cursor-pointer"
          >
            ‹ Back to Live
          </button>
          <h2 className="text-sm font-black text-amber-100">Global Top Hosts</h2>
          <button
            type="button"
            onClick={onOpenGoLive}
            className="px-2.5 py-1.5 rounded-full golden-shine-btn text-[11px] font-black cursor-pointer"
          >
            + Go Live
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {SEEDED_GLOBAL_HOSTS.map((host) => (
            <button
              key={host.id}
              type="button"
              onClick={() => handleSelectHostCard(host)}
              className="relative h-[212px] rounded-2xl overflow-hidden border border-amber-400/25 bg-[#22140E] flex flex-col justify-between text-left cursor-pointer hover:border-amber-400 transition"
            >
              <div className="absolute inset-0">
                <HostPortraitSvg seedKey={host.id} colors={host.colors} hair={host.hair} outfit={host.outfit} />
              </div>
              <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-[#0A0604]/95" />
              <div
                className={`relative z-10 self-start px-2.5 py-1 rounded-br-xl text-[10px] font-black flex items-center gap-1 ${
                  host.ribbon === 'Hourly'
                    ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white'
                    : 'bg-gradient-to-r from-[#3B1228] to-[#631D42] text-amber-50 border-r border-b border-amber-400/40'
                }`}
              >
                <span>{host.ribbon === 'Hourly' ? '📊' : '👑'}</span>
                <span>{host.ribbon}</span>
              </div>
              <div className="relative z-10 p-2 space-y-1">
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-b from-amber-200 to-amber-600 text-[#1A0E07] text-[9px] font-black">
                    {host.level}
                  </span>
                  {host.has3v3 && (
                    <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-blue-600 to-rose-600 text-white text-[9px] font-black italic border border-white/50">
                      3v3
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-extrabold">
                  <span className="text-amber-50 truncate">{host.flag} {host.name}</span>
                  <span className="text-amber-200 shrink-0">🔥 {host.viewers}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="relative flex-1 h-full overflow-y-auto overflow-x-hidden no-scrollbar bg-[#120B08] text-[#FFFBEB] select-none"
    >
      {/* Falling Lucky Cash / Coin Celebration Layer */}
      {cashRain.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
          {cashRain.map((c) => (
            <span
              key={c.id}
              className="meei-falling-cash-item"
              style={{ left: `${c.leftPct}%`, animationDuration: `${c.duration}s` }}
            >
              {c.icon}
            </span>
          ))}
        </div>
      )}

      {/* ==================================================================
           SECTION 1: FULL-SCREEN GLOBAL LIVE HOUSE STAGE
           ================================================================== */}
      <section className="meei-live-stage relative min-h-[545px] flex flex-col justify-between p-3 overflow-hidden">
        <div className="meei-live-rays" />
        <div className="meei-live-floor-glow" />

        {/* Stage Header Group */}
        <div className="relative z-10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h1
                className="text-lg font-black tracking-tight"
                style={{
                  background: 'linear-gradient(180deg, #FFFBEB 15%, #FDE68A 65%, #F59E0B 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                MEEi Live
              </h1>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-black text-amber-200 bg-amber-400/15 border border-amber-400 rounded-full px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_#EF4444] animate-pulse" />
                LIVE
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={onOpenSvipPanel}
                  className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Crown className="w-3 h-3" />
                  <span>SVIP</span>
                </button>
              )}
              {isAdmin && onOpenSaAdminPanel && (
                <button
                  type="button"
                  onClick={() => onOpenSaAdminPanel('sa_hub')}
                  className="px-2 py-1 rounded-full bg-[#1C110C]/90 border border-amber-400/60 text-amber-200 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Shield className="w-3 h-3" />
                  <span>SA</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenGoLive}
                className="px-2.5 py-1 rounded-full golden-shine-btn text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Radio className="w-3 h-3" />
                <span>+ Go Live</span>
              </button>
              <button
                type="button"
                onClick={() => setExploreMode(true)}
                className="px-2 py-1 rounded-full bg-[#1C110C]/85 text-amber-200 border border-amber-400/50 text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <MoreHorizontal className="w-3 h-3" />
              </button>
            </div>
          </div>

          {saMarquee?.active && saMarquee.text && (
            <div className="rounded-full bg-[#140C08]/90 border border-amber-400/50 px-3 py-1 overflow-hidden whitespace-nowrap shadow-md">
              <span className="meei-marquee-medium text-[10.5px] font-extrabold text-amber-200">
                📣 {saMarquee.text} · ({saMarquee.scopeCountry})
              </span>
            </div>
          )}

          {/* 4 Subtabs */}
          <div className="grid grid-cols-4 gap-1 bg-[#120B08]/65 p-1 rounded-full border border-amber-400/20">
            {(['Nearby', 'Popular', 'Hot Live', 'Explore'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setSubTab(tab);
                  if (tab === 'Explore') setExploreMode(true);
                }}
                className={`py-1 px-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  subTab === tab
                    ? 'bg-gradient-to-b from-[#331D14] to-[#1C110C] text-amber-200 shadow-inner'
                    : 'text-[#B89F82]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Global Live House + Active Host Row */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="inline-flex items-center gap-1.5 bg-[#140C08]/85 border border-amber-400/60 rounded-full px-2.5 py-1 text-[10px] font-extrabold text-amber-200 shadow-md">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_#FBBF24]" />
              <span>GLOBAL LIVE HOUSE • {stageHost.viewers}</span>
            </div>

            <div className="inline-flex items-center gap-1.5 bg-[#140C08]/85 border border-amber-400/25 rounded-full pl-2.5 pr-1 py-0.5 text-[10.5px] font-extrabold">
              <span className="truncate max-w-[90px]">
                {stageHost.flag} {stageHost.name}
              </span>
              <button
                type="button"
                onClick={() => setFollowing((f) => !f)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-black cursor-pointer ${
                  following
                    ? 'bg-amber-400/15 text-amber-200 border border-amber-400'
                    : 'bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 text-[#1A0E07]'
                }`}
              >
                {following ? 'Following' : '+ Follow'}
              </button>
            </div>
          </div>
        </div>

        {/* Gift Celebration Toast */}
        {celebrationBanner && (
          <div className="relative z-20 mx-auto px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-900/95 via-amber-600/95 to-amber-900/95 border border-amber-200 text-[11px] font-black text-amber-50 shadow-xl flex items-center gap-1.5">
            <span>🎉</span>
            <span>{celebrationBanner}</span>
          </div>
        )}

        {/* Stage Gift Blast Overlay */}
        {giftBlast && (
          <div className="absolute inset-0 z-20 pointer-events-none flex flex-col items-center justify-center bg-black/45">
            <div className="meei-gift-blast-pop drop-shadow-[0_0_24px_rgba(251,191,36,0.9)]">
              <GiftVisualSvg gift={giftBlast.gift} size={96} />
            </div>
            <div className="mt-2 px-3.5 py-1 rounded-full bg-[#1C110C]/90 border border-amber-200 text-amber-50 font-black text-xs shadow-lg">
              {giftBlast.gift.name} ×{giftBlast.qty}
            </div>
            <div className="mt-1 text-[11px] font-extrabold text-amber-200">
              → {giftBlast.target}
            </div>
          </div>
        )}

        {/* Centerpiece Medallion & Equalizer */}
        <div className="relative z-10 flex flex-col items-center justify-center my-auto py-4 gap-2">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <div className="meei-aura-ring-outer" />
            <div className="meei-aura-ring-pulse" />
            <span className="absolute -top-2 z-10 bg-gradient-to-b from-amber-200 to-amber-600 text-[#1A0E07] text-[9.5px] font-black px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Crown className="w-2.5 h-2.5" />
              VIP #1
            </span>
            <div className="w-[88px] h-[88px] rounded-full p-[3px] bg-gradient-to-br from-[#FFFBEB] via-[#FBBF24] to-[#92400E] shadow-[0_0_26px_rgba(251,191,36,0.45)] overflow-hidden relative z-10">
              {stageHost.avatarUrl ? (
                <ResilientImage
                  src={stageHost.avatarUrl}
                  alt={stageHost.name}
                  fallbackLabel={stageHost.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <HostPortraitSvg seedKey={`stage_${stageHost.name}`} colors={stageHost.colors} />
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 drop-shadow">
            <span>{stageHost.flag} {stageHost.name} • Global Stage</span>
            <span className="inline-flex items-end gap-0.5 h-3.5">
              <span className="w-0.5 h-2.5 bg-amber-200 rounded eq-active" />
              <span className="w-0.5 h-3.5 bg-amber-200 rounded eq-active" />
              <span className="w-0.5 h-2 bg-amber-200 rounded eq-active" />
              <span className="w-0.5 h-3 bg-amber-200 rounded eq-active" />
            </span>
          </div>
        </div>

        {/* Floating Reaction Particles */}
        {particles.length > 0 && (
          <div className="pointer-events-none absolute right-4 bottom-36 w-14 h-44 z-10">
            {particles.map((p) => (
              <span key={p.id} className="meei-particle-emoji" style={{ left: `${p.leftPx}px` }}>
                {p.emoji}
              </span>
            ))}
          </div>
        )}

        {/* Stage Bottom Chat + Reactions + Gift + Upcoming */}
        <div className="relative z-10 space-y-2">
          <div className="space-y-1 max-h-24 overflow-hidden">
            {comments.map((c) => (
              <div
                key={c.id}
                className="inline-block max-w-[92%] bg-[#120B08]/85 border border-amber-400/20 rounded-full px-2.5 py-1 text-[11px] backdrop-blur-sm mr-2"
              >
                <span>{c.flag} </span>
                <strong className="text-amber-200">{c.sender}:</strong>{' '}
                <span className="text-amber-50">{c.text}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && chatInput.trim()) {
                  pushComment('🇮🇳', 'You', chatInput);
                  setChatInput('');
                }
              }}
              placeholder="Comment in Live House..."
              className="flex-1 min-w-0 bg-[#190F0B]/90 border border-amber-400/25 rounded-full px-3 py-1.5 text-[11.5px] text-amber-50 placeholder:text-[#B89F82] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!chatInput.trim()) return;
                pushComment('🇮🇳', 'You', chatInput);
                setChatInput('');
              }}
              className="px-3 py-1.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 text-[#1A0E07] text-[11px] font-black cursor-pointer"
            >
              Send
            </button>
            <button
              type="button"
              onClick={() => spawnFloatingEmoji('❤️')}
              className="w-8 h-8 rounded-full bg-[#190F0B]/90 border border-amber-400/25 text-sm flex items-center justify-center cursor-pointer"
            >
              ❤️
            </button>
            <button
              type="button"
              onClick={() => spawnFloatingEmoji('🔥')}
              className="w-8 h-8 rounded-full bg-[#190F0B]/90 border border-amber-400/25 text-sm flex items-center justify-center cursor-pointer"
            >
              🔥
            </button>
            <button
              type="button"
              onClick={() => spawnFloatingEmoji('🤩')}
              className="w-8 h-8 rounded-full bg-[#190F0B]/90 border border-amber-400/25 text-sm flex items-center justify-center cursor-pointer"
            >
              🤩
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGiftDrawerOpen(true);
                setUpcomingOpen(false);
              }}
              className="px-3 py-1.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 text-[#1A0E07] text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Gift</span>
              <Gift className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setUpcomingOpen((v) => !v);
                setGiftDrawerOpen(false);
              }}
              className="flex-1 flex items-center justify-between bg-[#1C110C]/90 border border-amber-400/25 rounded-full px-3 py-1.5 text-[10.5px] font-bold text-amber-50 cursor-pointer"
            >
              <span>🎙️ Upcoming Hosts (in 10m)</span>
              <span className="text-amber-200">4 Hosts {upcomingOpen ? '▲' : '▼'}</span>
            </button>
          </div>

          {upcomingOpen && (
            <div className="rounded-2xl bg-[#160D09]/95 border border-amber-400/50 p-2.5 space-y-1.5 shadow-2xl">
              <div className="flex items-center justify-between text-[11px] font-black text-amber-200">
                <span>Upcoming Live House Hosts (Next 10m)</span>
                <button
                  type="button"
                  onClick={() => setUpcomingOpen(false)}
                  className="text-amber-200 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {UPCOMING_HOSTS.map((u) => (
                <button
                  key={u.name}
                  type="button"
                  onClick={() =>
                    handleSelectHostCard({
                      id: `up_${u.name}`,
                      name: u.name,
                      flag: u.flag,
                      countryCode: u.countryCode,
                      ribbon: 'Premier',
                      level: 14,
                      has3v3: false,
                      caption: 'Starting Global Live House',
                      viewers: u.viewers,
                      colors: u.colors,
                      hair: '#1A110B',
                      outfit: '#B45309',
                    })
                  }
                  className="w-full flex items-center justify-between text-[11px] py-1 px-1.5 rounded-lg hover:bg-amber-400/10 cursor-pointer"
                >
                  <span>{u.flag} <strong>{u.name}</strong></span>
                  <span className="text-amber-200 font-extrabold">{u.eta} • Tap to Join</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================================================================
           SECTION 2: ~202PX ROYAL GOLDEN SHINE ADMIN BANNER + OWN-COUNTRY LIVE CARDS
           ================================================================== */}
      <section className="bg-[#120B08] p-3 pb-7 space-y-3.5 border-t border-amber-400/25">
        {/* ~202px Royal Golden Shine Event Banner (Admin Controlled Only) */}
        <div className="meei-golden-banner-shell">
          <div
            onClick={() => {
              pushComment('🏆', 'Event', `Joined ${adminBanner.title}!`);
              onShowToast(`Joined event: ${adminBanner.title}`);
            }}
            className="relative w-full h-[202px] rounded-[17px] overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#6B1414_0%,#330808_58%,#140404_100%)] flex flex-col items-center justify-center text-center cursor-pointer"
          >
            {isAdmin && onOpenAdminBanner && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAdminBanner();
                }}
                className="absolute top-2.5 right-2.5 z-20 bg-[#0A0604]/85 text-amber-200 border border-amber-400/60 rounded-full px-2.5 py-1 text-[10px] font-extrabold backdrop-blur-md flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                <span>Admin Edit</span>
              </button>
            )}

            {adminBanner.imageUrl ? (
              <>
                <ResilientImage
                  src={adminBanner.imageUrl}
                  alt={adminBanner.title}
                  fallbackLabel={adminBanner.title}
                  className="absolute inset-0 w-full h-full object-cover z-0"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/45 z-[1]" />
              </>
            ) : (
              <svg
                className="absolute inset-0 w-full h-full z-0 pointer-events-none"
                viewBox="0 0 400 202"
                preserveAspectRatio="none"
              >
                <defs>
                  <radialGradient id="meeiBannerCenterGlow" cx="50%" cy="46%" r="54%">
                    <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.44" />
                    <stop offset="100%" stopColor="#450A0A" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="400" height="202" fill="url(#meeiBannerCenterGlow)" />
                <path d="M0 0 L78 0 C60 72, 38 136, 0 202 Z" fill="#7F1D1D" opacity="0.78" />
                <path d="M400 0 L322 0 C340 72, 362 136, 400 202 Z" fill="#7F1D1D" opacity="0.78" />
                <circle cx="200" cy="101" r="105" fill="none" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="5 5" opacity="0.5" />
                <circle cx="200" cy="101" r="145" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.38" />
              </svg>
            )}

            <div className="relative z-10 px-4 py-3 flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-black tracking-wider uppercase text-[#1A0E07] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] px-3 py-0.5 rounded-full shadow-md">
                {adminBanner.tag || '👑 MEEi Official Event'}
              </span>
              <h2
                className="text-[22px] font-black leading-tight"
                style={{
                  background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE68A 48%, #F59E0B 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.92))',
                }}
              >
                {adminBanner.title}
              </h2>
              <span className="text-[10px] font-extrabold text-amber-200 bg-[#0A0604]/85 border border-amber-400/55 rounded-full px-3 py-1">
                {adminBanner.scheduleText}
              </span>
            </div>
          </div>
        </div>

        {/* Own-Country (IN) Live Hosts Grid Directly Below Banner */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-amber-50 flex items-center gap-1.5">
              <span>🇮🇳 India Live Hosts</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200">
                Own Country · {ownCountryLiveCards.length} Live
              </span>
            </h3>
            <span className="text-[10px] text-[#B89F82] font-semibold flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-400" />
              IN Only
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {ownCountryLiveCards.map((host) => (
              <button
                key={host.id}
                type="button"
                onClick={() => handleSelectHostCard(host)}
                className="relative h-[215px] rounded-2xl overflow-hidden border border-amber-400/25 bg-[#22140E] shadow-lg flex flex-col justify-between text-left cursor-pointer hover:border-amber-400 transition"
              >
                <div className="absolute inset-0">
                  {host.avatarUrl ? (
                    <ResilientImage
                      src={host.avatarUrl}
                      alt={host.name}
                      fallbackLabel={host.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <HostPortraitSvg seedKey={host.id} colors={host.colors} hair={host.hair} outfit={host.outfit} />
                  )}
                </div>
                <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-[#0A0604]/95" />

                <div
                  className={`relative z-10 self-start px-2.5 py-1 rounded-br-xl text-[10px] font-black flex items-center gap-1 shadow-md ${
                    host.ribbon === 'Hourly'
                      ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white'
                      : 'bg-gradient-to-r from-[#3B1228] to-[#631D42] text-amber-50 border-r border-b border-amber-400/45'
                  }`}
                >
                  <span>{host.ribbon === 'Hourly' ? '📊' : '👑'}</span>
                  <span>{host.ribbon}</span>
                </div>

                <div className="relative z-10 p-2 space-y-1 w-full">
                  <div className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-b from-amber-200 to-amber-600 text-[#1A0E07] text-[9px] font-black">
                      {host.level}
                    </span>
                    {host.has3v3 && (
                      <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-blue-600 to-rose-600 text-white text-[9px] font-black italic border border-white/50">
                        3v3
                      </span>
                    )}
                    {host.realRoom && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black text-[8.5px] font-black uppercase">
                        LIVE NOW
                      </span>
                    )}
                  </div>
                  {host.caption && (
                    <div className="text-[10.5px] font-bold text-amber-50 truncate drop-shadow">
                      {host.caption}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-1 text-[10.5px] font-extrabold">
                    <span className="text-amber-50/95 truncate">{host.flag} {host.name}</span>
                    <span className="text-amber-200 shrink-0">🔥 {host.viewers}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================
           BIGO-STYLE INTERACTIVE GIFT DRAWER MODAL
           ================================================================== */}
      {giftDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex flex-col justify-end max-w-[430px] mx-auto"
          onClick={() => setGiftDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[22px] bg-gradient-to-b from-[#160D09] to-[#0E0806] border-t border-amber-400/60 shadow-2xl overflow-hidden text-[#FFFBEB]"
          >
            {/* Context Strip */}
            <div className="bg-gradient-to-r from-[#2C180F] to-[#1C100B] border-b border-amber-400/20 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
              {giftTab === 'Event' && (
                <>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-extrabold">
                      <span className="text-amber-200">
                        LV.{roomLevel} <span className="text-pink-400 ml-1">+{selectedGift.xp}</span>
                      </span>
                      <span className="text-[#B89F82]">XP goal: {roomXpGoal.toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-500 via-amber-500 to-amber-200 transition-all"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setXpBoostToggle((v) => !v)}
                    className={`w-8 h-4 rounded-full relative transition cursor-pointer ${
                      xpBoostToggle ? 'bg-emerald-500' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-3 h-3 rounded-full bg-amber-50 transition-transform ${
                        xpBoostToggle ? 'left-4' : 'left-0.5'
                      }`}
                    />
                  </button>
                </>
              )}
              {giftTab === 'Hot' && (
                <>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-600 to-amber-500 text-[9.5px] font-black shrink-0">
                    🌍 Global Gift
                  </span>
                  <span className="truncate font-bold">
                    Send a global gift and other live rooms celebrate too!
                  </span>
                </>
              )}
              {giftTab === 'Lucky' && (
                <>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-600 text-[#1A0E07] text-[9.5px] font-black shrink-0">
                    🍀 RTP 98%
                  </span>
                  <span className="flex-1 font-bold text-amber-200 truncate">
                    Host earns 2% · Triggers Coin Rain!
                  </span>
                </>
              )}
              {giftTab === 'SVIP' && (
                <>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-600 to-amber-500 text-[9.5px] font-black shrink-0">
                    👑 SVIP Gift
                  </span>
                  <span className="flex-1 font-bold text-amber-200 truncate">
                    Exclusive VIP Sovereign Effects
                  </span>
                </>
              )}
              {giftTab === 'Customized' && (
                <>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-700 to-amber-400 text-[#1A0E07] text-[9.5px] font-black shrink-0">
                    🎖️ Custom
                  </span>
                  <div className="flex-1 overflow-hidden whitespace-nowrap">
                    <span className="meei-marquee-text text-amber-200 font-bold">
                      Higher Customized Gift level unlocks extra showcase privileges ✨
                    </span>
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={() => setGiftDrawerOpen(false)}
                className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Recipient Chip */}
            <div className="px-3 py-1.5 border-b border-amber-400/10 flex items-center justify-between text-[10.5px]">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-pink-500/15 border border-pink-500 text-amber-50 font-extrabold">
                <span className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-500 to-amber-900 flex items-center justify-center text-[10px]">
                  {stageHost.name[0]}
                </span>
                <span>{stageHost.flag} {stageHost.name}</span>
              </div>
              <span className="text-[#B89F82] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-400" />
                Live Mic 1
              </span>
            </div>

            {/* Gift Category Tabs */}
            <div className="flex items-center justify-between px-3 pt-1.5">
              {(['Event', 'Hot', 'Lucky', 'SVIP', 'Customized'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setGiftTab(t);
                    const first = mergedCatalog[t][0];
                    if (first) setSelectedGiftId(first.id);
                  }}
                  className={`pb-1.5 px-1.5 text-xs font-extrabold cursor-pointer border-b-2 transition ${
                    giftTab === t ? 'text-amber-50 border-pink-500' : 'text-[#B89F82] border-transparent'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Subfilters */}
            {giftTab === 'Event' && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 overflow-x-auto no-scrollbar">
                {['All', 'THE GRAND LEGACY', 'Constellation Sagittarius', 'Dance Party'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setEventSubTab(s)}
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer ${
                      eventSubTab === s
                        ? 'bg-amber-400/20 text-amber-200 border-amber-400'
                        : 'bg-white/5 text-[#B89F82] border-transparent'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {giftTab === 'Hot' && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 overflow-x-auto no-scrollbar">
                {['All', '1-10000', '10000-40000', '40000-200000', '200000+'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setHotSubTab(r)}
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer ${
                      hotSubTab === r
                        ? 'bg-amber-400/20 text-amber-200 border-amber-400'
                        : 'bg-white/5 text-[#B89F82] border-transparent'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
            {giftTab === 'Customized' && (
              <div className="px-3 py-1.5">
                <div className="flex items-center gap-1.5 bg-white/5 border border-amber-400/25 rounded-full px-3 py-1">
                  <Search className="w-3 h-3 text-[#B89F82]" />
                  <input
                    type="text"
                    value={customGiftQuery}
                    onChange={(e) => setCustomGiftQuery(e.target.value)}
                    placeholder="Search by custom gift owner nickname..."
                    className="flex-1 bg-transparent text-[11px] text-amber-50 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 4-Column Gift Grid */}
            <div className="grid grid-cols-4 gap-1.5 px-3 py-2 max-h-[210px] overflow-y-auto no-scrollbar">
              {visibleGifts.map((gift) => {
                const selected = selectedGiftId === gift.id;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => setSelectedGiftId(gift.id)}
                    className={`relative rounded-xl p-1.5 min-h-[90px] flex flex-col items-center justify-between border transition cursor-pointer ${
                      selected
                        ? 'bg-[radial-gradient(circle_at_50%_35%,rgba(236,72,153,0.25),rgba(34,20,14,0.96))] border-pink-500 shadow-[0_0_12px_rgba(236,72,153,0.4)]'
                        : 'bg-[#22140E]/75 border-amber-400/15'
                    }`}
                  >
                    {gift.badge && (
                      <span className="absolute top-1 left-1 text-[8px] font-black px-1 py-0.5 rounded bg-amber-500/85 text-[#1A0E07]">
                        {gift.badge}
                      </span>
                    )}
                    {selected && (
                      <span className="absolute top-0 right-0 bg-gradient-to-r from-pink-500 to-amber-500 text-[7.5px] font-black px-1 py-0.5 rounded-tr-xl rounded-bl-lg">
                        {gift.xp}
                      </span>
                    )}
                    <div className="mt-2">
                      <GiftVisualSvg gift={gift} size={42} />
                    </div>
                    <div className="w-full text-[9px] font-bold text-amber-50/90 truncate">
                      {gift.name}
                    </div>
                    <div className="text-[9.5px] font-black text-amber-200">
                      {gift.price === 0 ? '🎁 FREE' : `🪙 ${gift.price}`}
                    </div>
                  </button>
                );
              })}
            </div>

            {customQtyOpen && (
              <div className="px-3 py-1.5 bg-[#160D09] border-t border-amber-400/20 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={customQtyInput}
                  onChange={(e) => setCustomQtyInput(e.target.value)}
                  className="flex-1 bg-[#22140E] border border-amber-400/30 rounded-full px-3 py-1 text-xs text-amber-50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = parseInt(customQtyInput || '1', 10);
                    if (!Number.isNaN(n) && n > 0) setGiftQty(Math.min(9999, n));
                    setCustomQtyOpen(false);
                  }}
                  className="px-3 py-1 rounded-full golden-shine-btn text-[11px] font-black cursor-pointer"
                >
                  Set Qty
                </button>
              </div>
            )}

            {/* Bottom Action Bar */}
            <div className="bg-[#0D0705] border-t border-amber-400/20 px-3 py-2.5 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCoinBalance((c) => c + 5000);
                  pushComment('🪙', 'Wallet', 'Recharged +5,000 Gold Coins!');
                }}
                className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/60 text-[10.5px] font-black text-amber-200 shrink-0 cursor-pointer"
                title="Tap to +5,000 Gold Coins"
              >
                🪙 {coinBalance.toLocaleString()} ›
              </button>

              <div className="flex items-center bg-white/5 border border-amber-400/25 rounded-full p-0.5 overflow-x-auto no-scrollbar">
                {[1, 10, 20, 50, 99].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setGiftQty(q)}
                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold cursor-pointer ${
                      giftQty === q ? 'bg-pink-500/35 text-amber-50' : 'text-[#B89F82]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCustomQtyOpen((v) => !v)}
                  className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold cursor-pointer ${
                    ![1, 10, 20, 50, 99].includes(giftQty) ? 'bg-pink-500/35 text-amber-50' : 'text-[#B89F82]'
                  }`}
                >
                  {![1, 10, 20, 50, 99].includes(giftQty) ? giftQty : 'Other'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleSendGift}
                className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 text-amber-50 border border-amber-200/70 text-[11px] font-black shadow-lg shrink-0 cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
