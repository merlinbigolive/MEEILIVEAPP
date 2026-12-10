import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup, User } from 'firebase/auth';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Globe,
  Hash,
  MessageSquare,
  Send,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CreatorTheme } from '../types/creator';
import {
  auth,
  cancelWaitingMatch,
  fillMatchWithBotsAndStart,
  findOrCreateOnlineMatch,
  googleProvider,
  joinOnlineMatchById,
  OnlineGameMatchRecord,
  OnlineMatchMessageRecord,
  removeGamePresence,
  sendMatchMessage,
  sendPublicLobbyMessage,
  setGamePresence,
  subscribeToGameMatch,
  subscribeToLivePlayerCount,
  subscribeToMatchMessages,
  subscribeToPublicLobbyChat,
  syncUserProfile,
  updateGameMatchState,
} from '../firebase';

type GameType = 'ludo' | 'chess';
type HubView = 'home' | 'matchmaking' | 'game';

interface ChatMsg {
  id: string;
  sender: string;
  time: string;
  text: string;
  system: boolean;
}

// =====================================================================
// LUDO CONSTANTS & HELPERS
// =====================================================================
const LUDO_MAIN_PATH: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const LUDO_SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const LUDO_COLORS = [
  {
    id: 'green',
    name: 'Green',
    hex: '#089C44',
    lightHex: '#4ADE80',
    startOffset: 0,
    homeLane: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] as [number, number][],
    yardCells: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]] as [number, number][],
  },
  {
    id: 'yellow',
    name: 'Yellow',
    hex: '#F4DC1E',
    lightHex: '#FEF08A',
    startOffset: 13,
    homeLane: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]] as [number, number][],
    yardCells: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]] as [number, number][],
  },
  {
    id: 'blue',
    name: 'Blue',
    hex: '#188AE2',
    lightHex: '#60A5FA',
    startOffset: 26,
    homeLane: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]] as [number, number][],
    yardCells: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]] as [number, number][],
  },
  {
    id: 'red',
    name: 'Red',
    hex: '#E12026',
    lightHex: '#F87171',
    startOffset: 39,
    homeLane: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]] as [number, number][],
    yardCells: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]] as [number, number][],
  },
];

interface LudoPlayer {
  colorIdx: number;
  username: string;
  isHuman: boolean;
  tokens: number[];
}

interface LudoState {
  players: LudoPlayer[];
  turnIdx: number;
  diceValue: number | null;
  diceRolled: boolean;
  rollingAnim: boolean;
  instruction: string;
  gameOver: boolean;
  winnerName: string | null;
}

function createInitialLudoState(playerLabel: string): LudoState {
  return {
    players: [
      { colorIdx: 0, username: `${playerLabel} (Green)`, isHuman: true, tokens: [-1, -1, -1, -1] },
      { colorIdx: 1, username: 'Bot Nadia (Yellow)', isHuman: false, tokens: [-1, -1, -1, -1] },
      { colorIdx: 2, username: 'Bot Aarav (Blue)', isHuman: false, tokens: [-1, -1, -1, -1] },
      { colorIdx: 3, username: 'Bot Chloe (Red)', isHuman: false, tokens: [-1, -1, -1, -1] },
    ],
    turnIdx: 0,
    diceValue: null,
    diceRolled: false,
    rollingAnim: false,
    instruction: 'Roll the dice to begin. Roll 6 to bring a token out of Yard.',
    gameOver: false,
    winnerName: null,
  };
}

function ludoPlayersToFlatTokens(players: LudoPlayer[]): number[] {
  const flat: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = players[i];
    const t = p ? p.tokens : [-1, -1, -1, -1];
    flat.push(t[0] ?? -1, t[1] ?? -1, t[2] ?? -1, t[3] ?? -1);
  }
  return flat;
}

function onlineMatchToLudoState(match: OnlineGameMatchRecord): LudoState {
  const flat =
    match.ludoTokens && match.ludoTokens.length === 16
      ? match.ludoTokens
      : Array(16).fill(-1);
  const players: LudoPlayer[] = [0, 1, 2, 3].map((idx) => {
    const colorCfg = LUDO_COLORS[idx];
    const rawName = match.playerNames[idx] || `Seat ${idx + 1}`;
    const isBot =
      idx < match.playerIsBot.length ? Boolean(match.playerIsBot[idx]) : true;
    return {
      colorIdx: idx,
      username: `${rawName} (${colorCfg.name})`,
      isHuman: !isBot,
      tokens: flat.slice(idx * 4, idx * 4 + 4),
    };
  });

  const turnIdx = typeof match.turnIdx === 'number' ? match.turnIdx : 0;
  const diceVal =
    typeof match.diceValue === 'number' && match.diceValue > 0
      ? match.diceValue
      : null;

  return {
    players,
    turnIdx,
    diceValue: diceVal,
    diceRolled: Boolean(match.diceRolled),
    rollingAnim: false,
    instruction:
      match.instruction ||
      `${players[turnIdx]?.username || 'Player'}'s turn to roll.`,
    gameOver: match.status === 'finished',
    winnerName: match.winnerName || null,
  };
}

function getLudoTokenCoords(
  colorIdx: number,
  tokenIdx: number,
  progress: number
): [number, number] {
  const cfg = LUDO_COLORS[colorIdx];
  if (progress === -1) return cfg.yardCells[tokenIdx];
  if (progress >= 0 && progress <= 50) {
    const mainIdx = (cfg.startOffset + progress) % 52;
    return LUDO_MAIN_PATH[mainIdx];
  }
  if (progress >= 51 && progress <= 55) {
    return cfg.homeLane[progress - 51];
  }
  const goalOffsets: [number, number][] = [
    [7, 6.22], // Green Left triangle
    [6.22, 7], // Yellow Top triangle
    [7, 7.78], // Blue Right triangle
    [7.78, 7], // Red Bottom triangle
  ];
  const base = goalOffsets[colorIdx];
  return [
    base[0] + (tokenIdx % 2 === 0 ? -0.14 : 0.14),
    base[1] + (tokenIdx < 2 ? -0.14 : 0.14),
  ];
}

function canLudoTokenMove(progress: number, dice: number | null): boolean {
  if (!dice) return false;
  if (progress === -1) return dice === 6;
  if (progress >= 0 && progress < 56) return progress + dice <= 56;
  return false;
}

// =====================================================================
// CHESS CONSTANTS & ENGINE
// =====================================================================
type ChessColor = 'w' | 'b';
type ChessPieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

interface ChessMoveTarget {
  r: number;
  c: number;
  special: 'promo' | 'double' | 'enpassant' | 'castleK' | 'castleQ' | null;
}

interface ChessState {
  board: (ChessPiece | null)[][];
  turn: ChessColor;
  selected: [number, number] | null;
  legalTargets: ChessMoveTarget[];
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: [number, number] | null;
  halfMoveClock: number;
  history: string[];
  pendingPromotion: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    special: 'promo';
  } | null;
  gameOver: boolean;
  resultText: string | null;
}

const ChessPieceSvg: React.FC<{
  type: ChessPieceType;
  color: ChessColor;
  className?: string;
}> = ({ type, color, className = 'chess-piece-svg' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#FFFFFF' : '#232B3A';
  const stroke = '#141923';
  const innerLine = isWhite ? '#141923' : '#64748B';
  const accentFill = isWhite ? '#E2E8F0' : '#334155';

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Cast bottom shadow matching reference Staunton art */}
      <ellipse cx="34" cy="56.5" rx="18.5" ry="3.2" fill="rgba(0,0,0,0.42)" />

      {type === 'p' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="18" r="8.2" fill={fill} />
          <path d="M25 27.5 H39 C39 30.5 36 31.5 34.8 32.5 C36.5 37.5 39 42.5 41.5 47 H22.5 C25 42.5 27.5 37.5 29.2 32.5 C28 31.5 25 30.5 25 27.5 Z" fill={fill} />
          <rect x="19" y="47" width="26" height="4.5" rx="2.2" fill={fill} />
          <rect x="16.5" y="51.5" width="31" height="5" rx="2.5" fill={fill} />
          <path d="M27.5 16.5 A5.2 5.2 0 0 1 33 12.2" stroke={accentFill} strokeWidth="1.8" fill="none" />
        </g>
      )}

      {type === 'r' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18.5 12 H24.5 V16.5 H29 V12 H35 V16.5 H39.5 V12 H45.5 V22.5 L42 26 V46 H22 V26 L18.5 22.5 Z" fill={fill} />
          <rect x="18" y="46" width="28" height="4.8" rx="2" fill={fill} />
          <rect x="15.5" y="50.8" width="33" height="5.5" rx="2.5" fill={fill} />
          <line x1="22.5" y1="25.5" x2="41.5" y2="25.5" stroke={innerLine} strokeWidth="1.8" />
          <line x1="22.5" y1="42.5" x2="41.5" y2="42.5" stroke={innerLine} strokeWidth="1.8" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M23 47 C22 39 24.5 33.5 28.5 30.5 C24.5 30.5 20.5 33 17.5 33.5 C15.2 33.8 14 31.8 14.8 29.8 C16.2 26.2 20 21.8 23.8 19 L23.5 13.5 L28.5 16.5 C31.5 12.5 37.5 12 42 15.8 C47.5 20.5 49 30.5 46.5 47 Z"
            fill={fill}
          />
          <rect x="18" y="47" width="29" height="4.5" rx="2" fill={fill} />
          <rect x="15.5" y="51.5" width="34" height="5" rx="2.4" fill={fill} />
          <circle cx="23.5" cy="23.5" r="1.5" fill={innerLine} stroke="none" />
          <path d="M35.5 18 C41.5 22.5 43.2 31.5 42 42.5" stroke={innerLine} strokeWidth="1.8" fill="none" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="11.5" r="3.4" fill={fill} />
          <path
            d="M32 15 C24.5 19.5 21 26.5 23.5 33.5 C24.6 36.2 26.2 37.5 26.2 39.5 L23.5 47 H40.5 L37.8 39.5 C37.8 37.5 39.4 36.2 40.5 33.5 C43 26.5 39.5 19.5 32 15 Z"
            fill={fill}
          />
          <rect x="18.5" y="47" width="27" height="4.5" rx="2" fill={fill} />
          <rect x="16" y="51.5" width="32" height="5" rx="2.4" fill={fill} />
          <line x1="27.5" y1="24" x2="35.5" y2="30.5" stroke={innerLine} strokeWidth="2" />
          <line x1="25.5" y1="38.5" x2="38.5" y2="38.5" stroke={innerLine} strokeWidth="1.8" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="17" cy="22.5" r="2.6" fill={fill} />
          <circle cx="32" cy="15.5" r="3.1" fill={fill} />
          <circle cx="47" cy="22.5" r="2.6" fill={fill} />
          <path
            d="M17.5 25 L24 31.5 L32 19.5 L40 31.5 L46.5 25 L42.5 41.5 H21.5 Z"
            fill={fill}
          />
          <path d="M22.5 36.5 Q32 30.5 41.5 36.5" stroke={innerLine} strokeWidth="2" fill="none" />
          <rect x="19" y="42" width="26" height="4.5" rx="2" fill={fill} />
          <rect x="17.5" y="46.5" width="29" height="4.5" rx="2" fill={fill} />
          <rect x="15.5" y="51" width="33" height="5.2" rx="2.4" fill={fill} />
        </g>
      )}

      {type === 'k' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M29.5 8 H34.5 V11.5 H38 V15.5 H34.5 V19 H29.5 V15.5 H26 V11.5 H29.5 Z" fill={fill} />
          <path
            d="M32 19 C22 18.5 16.5 23.5 18 31 C19 36 22 39 22.5 42.5 H41.5 C42 39 45 36 46 31 C47.5 23.5 42 18.5 32 19 Z"
            fill={fill}
          />
          <path d="M32 20 V38" stroke={innerLine} strokeWidth="1.8" />
          <path d="M22.5 30.5 Q32 25.5 41.5 30.5" stroke={innerLine} strokeWidth="1.8" fill="none" />
          <rect x="19" y="42.5" width="26" height="4.2" rx="2" fill={fill} />
          <rect x="17.5" y="46.7" width="29" height="4.4" rx="2" fill={fill} />
          <rect x="15.5" y="51.1" width="33" height="5.2" rx="2.4" fill={fill} />
        </g>
      )}
    </svg>
  );
};

const LudoPinToken: React.FC<{
  colorHex: string;
  lightHex: string;
  label: number;
}> = ({ colorHex, lightHex, label }) => (
  <svg viewBox="0 0 40 48" className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]" aria-hidden="true">
    <ellipse cx="20" cy="44" rx="9.5" ry="2.6" fill="rgba(0,0,0,0.4)" />
    <path
      d="M20 3 C11.2 3 4.5 9.8 4.5 18.5 C4.5 27.8 14.5 37.5 20 43.2 C25.5 37.5 35.5 27.8 35.5 18.5 C35.5 9.8 28.8 3 20 3 Z"
      fill="#F8FAFC"
      stroke="#0F172A"
      strokeWidth="2.2"
    />
    <circle cx="20" cy="18.2" r="9.6" fill={colorHex} stroke="#0F172A" strokeWidth="1.4" />
    <path d="M13.5 14.5 A6.8 6.8 0 0 1 22 10.5" stroke={lightHex} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <text
      x="20"
      y="21.5"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="900"
      fill={colorHex === '#F4DC1E' ? '#0F172A' : '#FFFFFF'}
    >
      {label}
    </text>
  </svg>
);

const LudoDiceFace: React.FC<{ value: number | null; active: boolean }> = ({ value, active }) => {
  const pips: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };

  if (!value) {
    return (
      <div
        className={`w-full h-full rounded-[6px] border border-stone-400/70 flex items-center justify-center ${
          active ? 'bg-[#F7E5E5] shadow-inner' : 'bg-[#EAD3D3]'
        }`}
      >
        {active && (
          <span className="text-[8px] font-black uppercase tracking-tight text-rose-700">
            Roll
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-[#38BDF8] to-[#0284C7] border border-white/85 shadow-inner flex items-center justify-center p-0.5">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {(pips[value] || pips[1]).map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={value === 1 ? 14 : 10.5}
            fill={value === 1 ? '#FEE2E2' : '#FFFFFF'}
          />
        ))}
      </svg>
    </div>
  );
};

interface LudoHudPodProps {
  player: LudoPlayer;
  seatIdx: number;
  isTurn: boolean;
  isMine: boolean;
  align: 'left' | 'right';
  position: 'top' | 'bottom';
  diceValue: number | null;
  rollingAnim: boolean;
  canRoll: boolean;
  onRollDice: () => void;
  avatarUrl?: string | null;
  onShowChat?: () => void;
}

const LudoHudPod: React.FC<LudoHudPodProps> = ({
  player,
  seatIdx,
  isTurn,
  isMine,
  align,
  position,
  diceValue,
  rollingAnim,
  canRoll,
  onRollDice,
  avatarUrl,
  onShowChat,
}) => {
  const cfg = LUDO_COLORS[player.colorIdx];
  const homeCount = player.tokens.filter((t) => t === 56).length;
  const activeProgTokens = player.tokens.filter((t) => t >= 0).length;
  const coins = 4250 + seatIdx * 110 + homeCount * 250 + activeProgTokens * 40;
  const displayName = player.username.replace(/\s*\([^)]+\)$/, '');

  const avatarBlock = (
    <div className="relative w-11 h-11 rounded-[6px] overflow-hidden bg-slate-200 border-2 shrink-0" style={{ borderColor: isTurn ? '#22C55E' : '#CBD5E1' }}>
      {isMine && avatarUrl ? (
        <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center text-white font-black text-sm"
          style={{
            background: `linear-gradient(145deg, ${cfg.hex} 0%, #0F172A 100%)`,
          }}
        >
          {displayName.slice(0, 2).toUpperCase()}
        </div>
      )}
      <span
        className="absolute top-0.5 left-0.5 px-1 rounded text-[7.5px] leading-tight bg-slate-950/75 text-white font-bold"
        title={isMine ? 'India' : 'Global'}
      >
        {isMine ? '🇮🇳' : '🌐'}
      </span>
    </div>
  );

  const diceAndDotsBlock = (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={onRollDice}
        disabled={!isTurn}
        aria-label={`Dice tray for ${displayName}`}
        className={`w-9 h-9 rounded-[7px] p-0.5 transition-transform ${
          canRoll ? 'ring-2 ring-amber-300 cursor-pointer active:scale-95' : 'cursor-default'
        } ${isTurn && rollingAnim ? 'dice-rolling' : ''}`}
      >
        <LudoDiceFace value={isTurn ? diceValue : null} active={canRoll} />
      </button>
      <div className="flex items-center gap-[2px]">
        {[0, 1, 2, 3, 4].map((dotIdx) => (
          <span
            key={dotIdx}
            className={`w-1.5 h-1.5 rounded-full border border-black/40 ${
              isTurn
                ? dotIdx < 4
                  ? 'bg-emerald-400'
                  : 'bg-rose-500'
                : 'bg-emerald-500/80'
            }`}
          />
        ))}
      </div>
    </div>
  );

  const coinsPill = (
    <div className="inline-flex items-center gap-1 text-[10px] font-black text-amber-200 drop-shadow">
      <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-amber-400 text-amber-950 text-[8px] font-black border border-yellow-200">
        ₹
      </span>
      <span className="tabular-nums">{coins.toLocaleString()}</span>
    </div>
  );

  const crownBadge = (
    <div className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-950/70 border border-amber-400/50 text-white text-[10px] font-black">
      <Crown className="w-3 h-3 text-amber-400 fill-amber-400" />
      <span className="tabular-nums">{homeCount}</span>
    </div>
  );

  return (
    <div className={`relative flex flex-col ${align === 'right' ? 'items-end' : 'items-start'}`}>
      {position === 'top' && (
        <div className={`flex items-center justify-between w-full px-1 mb-1 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
          {coinsPill}
          {crownBadge}
        </div>
      )}

      {position === 'bottom' && (
        <div className={`flex items-center justify-between w-full px-1 mb-1 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
          {onShowChat ? (
            <button
              type="button"
              onClick={onShowChat}
              className="px-2 py-0.5 rounded-full bg-white text-slate-950 text-[10px] font-black shadow-md border border-slate-900 active:scale-95"
              title="Jump to chat"
            >
              •••
            </button>
          ) : (
            <span />
          )}
          {crownBadge}
        </div>
      )}

      <div
        className={`ludo-hud-pod rounded-xl p-1.5 w-full max-w-[146px] relative ${
          isTurn ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.55)]' : ''
        }`}
      >
        <div className={`flex items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
          {avatarBlock}
          {diceAndDotsBlock}
        </div>
        <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
          <span
            className="w-2 h-2 rounded-full border border-white/80 shrink-0"
            style={{ backgroundColor: cfg.hex }}
          />
          <p className="text-[10px] font-extrabold text-white truncate flex-1 text-center drop-shadow">
            {displayName}
            {isMine ? ' ★' : ''}
          </p>
        </div>

        {/* Gift Emblem */}
        <span
          className={`absolute ${
            position === 'top' ? '-bottom-2.5' : '-bottom-2.5'
          } ${
            align === 'left' ? 'right-2' : 'left-2'
          } w-5 h-5 rounded-full bg-slate-950 border border-amber-400 flex items-center justify-center text-[10px] shadow`}
          aria-hidden="true"
        >
          🎁
        </span>
      </div>

      {position === 'bottom' && <div className="mt-1.5 px-1">{coinsPill}</div>}
    </div>
  );
};

function createInitialChessBoard(): (ChessPiece | null)[][] {
  const back: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: back[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: back[c] };
  }
  return board;
}

function createInitialChessState(): ChessState {
  return {
    board: createInitialChessBoard(),
    turn: 'w',
    selected: null,
    legalTargets: [],
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    history: [],
    pendingPromotion: null,
    gameOver: false,
    resultText: null,
  };
}

function chessBoardToFlat(board: (ChessPiece | null)[][]): string[] {
  const flat: string[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      flat.push(p ? `${p.color}${p.type}` : '');
    }
  }
  return flat;
}

function flatToChessBoard(flat: string[]): (ChessPiece | null)[][] {
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let i = 0; i < 64; i++) {
    const code = flat[i] || '';
    if (code.length === 2) {
      const color = code[0] === 'b' ? 'b' : 'w';
      const type = code[1] as ChessPieceType;
      board[Math.floor(i / 8)][i % 8] = { color, type };
    }
  }
  return board;
}

function onlineMatchToChessState(match: OnlineGameMatchRecord): ChessState {
  const board =
    match.board && match.board.length === 64
      ? flatToChessBoard(match.board)
      : createInitialChessBoard();
  const epRow = typeof match.enPassantRow === 'number' ? match.enPassantRow : -1;
  const epCol = typeof match.enPassantCol === 'number' ? match.enPassantCol : -1;

  return {
    board,
    turn: match.turn === 'b' ? 'b' : 'w',
    selected: null,
    legalTargets: [],
    castling: match.castling || { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: epRow >= 0 && epCol >= 0 ? [epRow, epCol] : null,
    halfMoveClock:
      typeof match.halfMoveClock === 'number' ? match.halfMoveClock : 0,
    history: Array.isArray(match.history) ? match.history : [],
    pendingPromotion: null,
    gameOver: match.status === 'finished',
    resultText: match.resultText || null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(b: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function findKing(
  board: (ChessPiece | null)[][],
  color: ChessColor
): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return [r, c];
    }
  }
  return null;
}

function isSquareAttacked(
  board: (ChessPiece | null)[][],
  targetR: number,
  targetC: number,
  byColor: ChessColor
): boolean {
  const pawnDir = byColor === 'w' ? -1 : 1;
  const pr = targetR - pawnDir;
  for (const dc of [-1, 1]) {
    const pc = targetC + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr;
      const nc = targetC + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function isInCheck(board: (ChessPiece | null)[][], color: ChessColor): boolean {
  const kPos = findKing(board, color);
  if (!kPos) return false;
  return isSquareAttacked(board, kPos[0], kPos[1], color === 'w' ? 'b' : 'w');
}

function getPseudoLegalMovesForPiece(
  st: ChessState,
  r: number,
  c: number
): ChessMoveTarget[] {
  const piece = st.board[r][c];
  if (!piece) return [];
  const moves: ChessMoveTarget[] = [];
  const enemy: ChessColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !st.board[r1][c]) {
      moves.push({ r: r1, c, special: r1 === promoRow ? 'promo' : null });
      const r2 = r + dir * 2;
      if (r === startRow && inBounds(r2, c) && !st.board[r2][c]) {
        moves.push({ r: r2, c, special: 'double' });
      }
    }

    for (const dc of [-1, 1]) {
      const cc = c + dc;
      if (!inBounds(r1, cc)) continue;
      const target = st.board[r1][cc];
      if (target && target.color === enemy) {
        moves.push({ r: r1, c: cc, special: r1 === promoRow ? 'promo' : null });
      } else if (
        st.enPassant &&
        st.enPassant[0] === r1 &&
        st.enPassant[1] === cc
      ) {
        moves.push({ r: r1, c: cc, special: 'enpassant' });
      }
    }
  } else if (piece.type === 'n') {
    const deltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc)) {
        const t = st.board[nr][nc];
        if (!t || t.color === enemy) moves.push({ r: nr, c: nc, special: null });
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc)) {
          const t = st.board[nr][nc];
          if (!t || t.color === enemy) moves.push({ r: nr, c: nc, special: null });
        }
      }
    }

    if (!isInCheck(st.board, piece.color)) {
      const homeRow = piece.color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4) {
        const canK = piece.color === 'w' ? st.castling.wK : st.castling.bK;
        const canQ = piece.color === 'w' ? st.castling.wQ : st.castling.bQ;

        if (canK && !st.board[homeRow][5] && !st.board[homeRow][6]) {
          if (
            !isSquareAttacked(st.board, homeRow, 5, enemy) &&
            !isSquareAttacked(st.board, homeRow, 6, enemy)
          ) {
            moves.push({ r: homeRow, c: 6, special: 'castleK' });
          }
        }
        if (
          canQ &&
          !st.board[homeRow][3] &&
          !st.board[homeRow][2] &&
          !st.board[homeRow][1]
        ) {
          if (
            !isSquareAttacked(st.board, homeRow, 3, enemy) &&
            !isSquareAttacked(st.board, homeRow, 2, enemy)
          ) {
            moves.push({ r: homeRow, c: 2, special: 'castleQ' });
          }
        }
      }
    }
  } else {
    const dirs: [number, number][] = [];
    if (piece.type === 'r' || piece.type === 'q')
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (piece.type === 'b' || piece.type === 'q')
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const t = st.board[nr][nc];
        if (!t) {
          moves.push({ r: nr, c: nc, special: null });
        } else {
          if (t.color === enemy) moves.push({ r: nr, c: nc, special: null });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

function applyMoveToBoardCopy(
  board: (ChessPiece | null)[][],
  fromR: number,
  fromC: number,
  toR: number,
  toC: number,
  special: ChessMoveTarget['special'],
  promoType: ChessPieceType | null
): (ChessPiece | null)[][] {
  const next = cloneBoard(board);
  const moving = next[fromR][fromC];
  if (!moving) return next;
  next[fromR][fromC] = null;

  if (special === 'enpassant') {
    const capturedRow = moving.color === 'w' ? toR + 1 : toR - 1;
    next[capturedRow][toC] = null;
  }

  if (special === 'castleK') {
    const rook = next[fromR][7];
    next[fromR][7] = null;
    next[fromR][5] = rook;
  } else if (special === 'castleQ') {
    const rook = next[fromR][0];
    next[fromR][0] = null;
    next[fromR][3] = rook;
  }

  if (special === 'promo') {
    next[toR][toC] = { color: moving.color, type: promoType || 'q' };
  } else {
    next[toR][toC] = moving;
  }

  return next;
}

function getLegalMovesForSquare(
  st: ChessState,
  r: number,
  c: number
): ChessMoveTarget[] {
  const piece = st.board[r][c];
  if (!piece || piece.color !== st.turn) return [];
  return getPseudoLegalMovesForPiece(st, r, c).filter((m) => {
    const testBoard = applyMoveToBoardCopy(
      st.board,
      r,
      c,
      m.r,
      m.c,
      m.special,
      'q'
    );
    return !isInCheck(testBoard, piece.color);
  });
}

function hasAnyLegalMove(st: ChessState, color: ChessColor): boolean {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (p && p.color === color) {
        const pseudo = getPseudoLegalMovesForPiece(st, r, c);
        for (const m of pseudo) {
          const testBoard = applyMoveToBoardCopy(
            st.board,
            r,
            c,
            m.r,
            m.c,
            m.special,
            'q'
          );
          if (!isInCheck(testBoard, color)) return true;
        }
      }
    }
  }
  return false;
}

function coordToAlgebraic(r: number, c: number): string {
  return `${String.fromCharCode(97 + c)}${8 - r}`;
}

const BLOCKED_WORDS = ['spam', 'scam', 'idiot', 'stupid', 'trash'];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeChatText(raw: string): string {
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  for (const word of BLOCKED_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    cleaned = cleaned.replace(re, '•••');
  }
  return cleaned;
}

// =====================================================================
// MAIN COMPONENT
// =====================================================================
export const MeeiGamesHub: React.FC<{
  theme: CreatorTheme;
  user?: User | null;
  playerName?: string;
  onShowToast: (msg: string) => void;
}> = ({ theme, user = null, playerName = 'You', onShowToast }) => {
  const [view, setView] = useState<HubView>('home');
  const [selectedGame, setSelectedGame] = useState<GameType | null>(null);

  // Online vs Local mode
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [onlineMatch, setOnlineMatch] = useState<OnlineGameMatchRecord | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [simDisconnected, setSimDisconnected] = useState(false);
  const [livePlayerCount, setLivePlayerCount] = useState<number>(0);

  // Matchmaking wait timer
  const [mmElapsed, setMmElapsed] = useState(0);

  // Game engines
  const [ludo, setLudo] = useState<LudoState | null>(null);
  const [chess, setChess] = useState<ChessState | null>(null);
  const [chessBotEnabled, setChessBotEnabled] = useState(true);

  // Session-isolated chat (local + Firestore live messages)
  const [chatByMatch, setChatByMatch] = useState<Record<string, ChatMsg[]>>({});
  const [onlineMessages, setOnlineMessages] = useState<OnlineMatchMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const lastChatAtRef = useRef<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Public Games Hub chat (global across all live users)
  const [publicMessages, setPublicMessages] = useState<OnlineMatchMessageRecord[]>([]);
  const [publicChatInput, setPublicChatInput] = useState('');
  const lastPublicChatAtRef = useRef<number>(0);
  const publicChatEndRef = useRef<HTMLDivElement | null>(null);
  const chatSectionRef = useRef<HTMLDivElement | null>(null);
  const [gameChatTab, setGameChatTab] = useState<'match' | 'public'>('match');

  // Guards to avoid duplicate Firestore writes for automated bot / pass-turn
  const botBusyRef = useRef<boolean>(false);
  const resultShownForMatchRef = useRef<string | null>(null);

  // Modals
  const [showExitModal, setShowExitModal] = useState(false);
  const [resultModal, setResultModal] = useState<{
    title: string;
    summary: string;
  } | null>(null);

  const activeUid = user?.uid || auth.currentUser?.uid || null;
  const shortPlayer = (playerName.split(' ')[0] || 'Player').slice(0, 24);
  const mySeatIdx =
    isOnlineMode && onlineMatch && activeUid
      ? onlineMatch.participantUids.indexOf(activeUid)
      : 0;
  const isHost =
    isOnlineMode && onlineMatch && activeUid
      ? onlineMatch.hostUid === activeUid
      : true;

  const appendSystemChat = (id: string, text: string) => {
    setChatByMatch((prev) => ({
      ...prev,
      [id]: [
        ...(prev[id] || []),
        {
          id: `sys_${Date.now()}_${Math.random()}`,
          sender: 'System',
          time: formatTimeNow(),
          text,
          system: true,
        },
      ],
    }));
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatByMatch, onlineMessages, activeMatchId]);

  useEffect(() => {
    publicChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [publicMessages, view, gameChatTab]);

  // Real-time Public Games Hub Chat Subscription
  useEffect(() => {
    if (!activeUid) {
      setPublicMessages([]);
      return;
    }

    const unsubscribe = subscribeToPublicLobbyChat(
      (msgs) => {
        setPublicMessages(msgs);
      },
      () => {
        // Non-fatal fallback
      }
    );

    return () => unsubscribe();
  }, [activeUid]);

  // Matchmaking wait timer
  useEffect(() => {
    if (view !== 'matchmaking') return;
    setMmElapsed(0);
    const interval = window.setInterval(() => {
      setMmElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [view]);

  // Real-time Total Live Player Tracker (presence subscription + cleanup)
  useEffect(() => {
    if (!activeUid) {
      setLivePlayerCount(0);
      return;
    }

    const unsubscribe = subscribeToLivePlayerCount(
      (count) => {
        setLivePlayerCount(count);
      },
      () => {
        // Non-fatal fallback
      }
    );

    const heartbeat = window.setInterval(() => {
      setGamePresence(activeUid, selectedGame || 'hub').catch(() => {});
    }, 60000);

    return () => {
      window.clearInterval(heartbeat);
      unsubscribe();
      removeGamePresence(activeUid).catch(() => {});
    };
  }, [activeUid]);

  // Update active presence mode when switching between hub, ludo, and chess
  useEffect(() => {
    if (!activeUid) return;
    setGamePresence(activeUid, selectedGame || 'hub').catch(() => {});
  }, [activeUid, selectedGame]);

  // Real-time Firestore Match Subscription
  useEffect(() => {
    if (!isOnlineMode || !activeMatchId || !activeUid) return;

    const unsubscribe = subscribeToGameMatch(
      activeMatchId,
      (match) => {
        if (!match) {
          onShowToast('Match room was closed');
          setOnlineMatch(null);
          setActiveMatchId(null);
          setIsOnlineMode(false);
          setSelectedGame(null);
          setView('home');
          return;
        }

        setOnlineMatch(match);
        setSelectedGame(match.gameType);

        if (match.status === 'waiting') {
          setView('matchmaking');
          return;
        }

        // Active or finished game
        setView('game');
        if (match.gameType === 'ludo') {
          const nextLudo = onlineMatchToLudoState(match);
          setLudo(nextLudo);
          setChess(null);
          if (
            nextLudo.gameOver &&
            resultShownForMatchRef.current !== match.matchId
          ) {
            resultShownForMatchRef.current = match.matchId;
            setResultModal({
              title: `${nextLudo.winnerName || 'Winner'} Wins Ludo!`,
              summary: 'All 4 tokens reached the home goal.',
            });
          }
        } else {
          setChess((prev) => {
            const incoming = onlineMatchToChessState(match);
            if (
              prev &&
              !incoming.gameOver &&
              prev.turn === incoming.turn &&
              prev.history.length === incoming.history.length
            ) {
              return {
                ...incoming,
                selected: prev.selected,
                legalTargets: prev.legalTargets,
                pendingPromotion: prev.pendingPromotion,
              };
            }
            return incoming;
          });
          setLudo(null);
          if (
            match.status === 'finished' &&
            resultShownForMatchRef.current !== match.matchId
          ) {
            resultShownForMatchRef.current = match.matchId;
            setResultModal({
              title: match.resultText || 'Match Finished',
              summary: `Completed in ${match.history?.length || 0} moves.`,
            });
          }
        }
      },
      () => {
        onShowToast('Connection issue syncing match');
      }
    );

    return () => unsubscribe();
  }, [isOnlineMode, activeMatchId, activeUid]);

  // Real-time Firestore Match Chat Subscription
  useEffect(() => {
    if (!isOnlineMode || !activeMatchId || !activeUid) {
      setOnlineMessages([]);
      return;
    }

    const unsubscribe = subscribeToMatchMessages(
      activeMatchId,
      (msgs) => {
        setOnlineMessages(msgs);
      },
      () => {
        // Non-fatal if waiting room listener closes
      }
    );

    return () => unsubscribe();
  }, [isOnlineMode, activeMatchId, activeUid]);

  const ensureSignedInUser = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncUserProfile({
          uid: result.user.uid,
          displayName: result.user.displayName,
          email: result.user.email,
          photoURL: result.user.photoURL,
        });
        return result.user;
      }
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        onShowToast('Sign in with Gmail to play online with real players');
      } else {
        onShowToast('Please sign in with Gmail first');
      }
      return null;
    }
  };

  const startOnlineMatchmaking = async (gameType: GameType) => {
    if (isConnecting) return;
    setIsConnecting(true);
    try {
      const signedIn = await ensureSignedInUser();
      if (!signedIn) return;

      const display = signedIn.displayName || shortPlayer;
      const match = await findOrCreateOnlineMatch({
        uid: signedIn.uid,
        displayName: display,
        gameType,
      });

      resultShownForMatchRef.current = null;
      botBusyRef.current = false;
      setResultModal(null);
      setSimDisconnected(false);
      setIsOnlineMode(true);
      setSelectedGame(gameType);
      setActiveMatchId(match.matchId);
      setOnlineMatch(match);

      setChatByMatch((prev) => ({
        ...prev,
        [match.matchId]: [
          {
            id: `init_${match.matchId}`,
            sender: 'System',
            time: formatTimeNow(),
            text: `Online Room ${match.matchId} ready. Share the code or wait for players!`,
            system: true,
          },
        ],
      }));

      if (match.status === 'playing') {
        if (match.gameType === 'ludo') {
          setLudo(onlineMatchToLudoState(match));
          setChess(null);
        } else {
          setChess(onlineMatchToChessState(match));
          setLudo(null);
        }
        setView('game');
        onShowToast(`Matched! Playing ${gameType.toUpperCase()} online`);
      } else {
        setView('matchmaking');
        onShowToast(`Room ${match.matchId} created — waiting for players`);
      }
    } catch {
      onShowToast('Could not connect to online matchmaking');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) {
      onShowToast('Enter a valid Room Code');
      return;
    }
    if (isConnecting) return;
    setIsConnecting(true);
    try {
      const signedIn = await ensureSignedInUser();
      if (!signedIn) return;

      const match = await joinOnlineMatchById(
        code,
        signedIn.uid,
        signedIn.displayName || shortPlayer
      );
      resultShownForMatchRef.current = null;
      botBusyRef.current = false;
      setResultModal(null);
      setSimDisconnected(false);
      setIsOnlineMode(true);
      setSelectedGame(match.gameType);
      setActiveMatchId(match.matchId);
      setOnlineMatch(match);
      setRoomCodeInput('');

      if (match.status === 'playing') {
        if (match.gameType === 'ludo') {
          setLudo(onlineMatchToLudoState(match));
          setChess(null);
        } else {
          setChess(onlineMatchToChessState(match));
          setLudo(null);
        }
        setView('game');
        onShowToast(`Joined ${match.matchId}!`);
      } else {
        setView('matchmaking');
        onShowToast(`Joined room ${match.matchId}`);
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to join room');
    } finally {
      setIsConnecting(false);
    }
  };

  const launchLocalMatch = (gameType: GameType) => {
    const newId = `local_${gameType}_${Date.now().toString(36)}`;
    resultShownForMatchRef.current = null;
    botBusyRef.current = false;
    setIsOnlineMode(false);
    setOnlineMatch(null);
    setActiveMatchId(newId);
    setSelectedGame(gameType);
    setSimDisconnected(false);
    setResultModal(null);

    if (gameType === 'ludo') {
      setLudo(createInitialLudoState(shortPlayer));
      setChess(null);
    } else {
      setChess(createInitialChessState());
      setLudo(null);
    }

    setChatByMatch((prev) => ({
      ...prev,
      [newId]: [
        {
          id: `init_${newId}`,
          sender: 'System',
          time: formatTimeNow(),
          text: `Offline practice match started.`,
          system: true,
        },
      ],
    }));

    setView('game');
    onShowToast(`Started ${gameType.toUpperCase()} vs Bot`);
  };

  const cancelMatchmaking = async () => {
    if (isOnlineMode && activeMatchId && onlineMatch?.hostUid === activeUid) {
      try {
        await cancelWaitingMatch(activeMatchId);
      } catch {
        // Ignore if already started
      }
    }
    setIsOnlineMode(false);
    setOnlineMatch(null);
    setActiveMatchId(null);
    setSelectedGame(null);
    setView('home');
    onShowToast('Left match lobby');
  };

  const handleCopyRoomCode = async () => {
    if (!activeMatchId) return;
    try {
      await navigator.clipboard.writeText(activeMatchId);
      setCopiedCode(true);
      onShowToast(`Copied Room Code: ${activeMatchId}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onShowToast(`Room Code: ${activeMatchId}`);
    }
  };

  // =====================================================================
  // LUDO TURN & SYNC ENGINE
  // =====================================================================
  const getMovableTokens = (st: LudoState, playerIdx: number): number[] => {
    if (!st.diceRolled || st.gameOver) return [];
    const p = st.players[playerIdx];
    if (!p) return [];
    return p.tokens
      .map((prog, idx) => (canLudoTokenMove(prog, st.diceValue) ? idx : -1))
      .filter((idx) => idx !== -1);
  };

  const moveLudoToken = (playerIdx: number, tokenIdx: number) => {
    if (!ludo || ludo.gameOver || ludo.turnIdx !== playerIdx || !ludo.diceRolled) {
      return;
    }
    if (simDisconnected) {
      onShowToast('Reconnect to move tokens');
      return;
    }
    const movable = getMovableTokens(ludo, playerIdx);
    if (!movable.includes(tokenIdx)) return;

    const nextPlayers = ludo.players.map((p) => ({
      ...p,
      tokens: [...p.tokens],
    }));
    const player = nextPlayers[playerIdx];
    const cfg = LUDO_COLORS[player.colorIdx];
    const currProg = player.tokens[tokenIdx];
    const nextProg = currProg === -1 ? 0 : currProg + (ludo.diceValue || 0);
    player.tokens[tokenIdx] = nextProg;

    let captureNote: string | null = null;
    if (nextProg >= 0 && nextProg <= 50) {
      const targetMainIdx = (cfg.startOffset + nextProg) % 52;
      if (!LUDO_SAFE_INDICES.has(targetMainIdx)) {
        nextPlayers.forEach((otherP, oIdx) => {
          if (oIdx === playerIdx) return;
          const oCfg = LUDO_COLORS[otherP.colorIdx];
          otherP.tokens.forEach((oProg, oTIdx) => {
            if (oProg >= 0 && oProg <= 50) {
              const oMainIdx = (oCfg.startOffset + oProg) % 52;
              if (oMainIdx === targetMainIdx) {
                otherP.tokens[oTIdx] = -1;
                captureNote = `${player.username} captured ${otherP.username}'s token!`;
                if (activeMatchId) {
                  appendSystemChat(activeMatchId, captureNote);
                }
              }
            }
          });
        });
      }
    }

    if (player.tokens.every((t) => t === 56)) {
      const winInstruction = `${player.username} brought all 4 tokens home!`;
      const finishedState: LudoState = {
        ...ludo,
        players: nextPlayers,
        diceRolled: false,
        diceValue: null,
        gameOver: true,
        winnerName: player.username,
        instruction: winInstruction,
      };
      setLudo(finishedState);
      if (activeMatchId) {
        appendSystemChat(activeMatchId, `${player.username} won Ludo!`);
      }
      if (!isOnlineMode) {
        setResultModal({
          title: `${player.username} Wins Ludo!`,
          summary: 'All 4 tokens reached the home goal.',
        });
      } else if (activeMatchId) {
        updateGameMatchState(activeMatchId, {
          status: 'finished',
          ludoTokens: ludoPlayersToFlatTokens(nextPlayers),
          diceRolled: false,
          diceValue: 0,
          winnerName: player.username,
          instruction: winInstruction,
        }).catch(() => {});
      }
      return;
    }

    const bonusRoll = ludo.diceValue === 6;
    const nextTurnIdx = bonusRoll ? ludo.turnIdx : (ludo.turnIdx + 1) % 4;
    const nextInstruction = captureNote
      ? `${captureNote} ${nextPlayers[nextTurnIdx].username}'s turn.`
      : bonusRoll
      ? `Rolled 6! ${nextPlayers[nextTurnIdx].username} gets a bonus roll.`
      : `${nextPlayers[nextTurnIdx].username}'s turn to roll.`;

    const updatedState: LudoState = {
      ...ludo,
      players: nextPlayers,
      turnIdx: nextTurnIdx,
      diceRolled: false,
      diceValue: null,
      instruction: nextInstruction,
    };
    setLudo(updatedState);

    if (isOnlineMode && activeMatchId) {
      updateGameMatchState(activeMatchId, {
        turnIdx: nextTurnIdx,
        diceRolled: false,
        diceValue: 0,
        ludoTokens: ludoPlayersToFlatTokens(nextPlayers),
        instruction: nextInstruction,
      }).catch(() => {
        onShowToast('Failed to sync move');
      });
    }
  };

  const rollLudoDice = () => {
    if (!ludo || ludo.gameOver || ludo.rollingAnim || ludo.diceRolled) return;
    if (simDisconnected) {
      onShowToast('Reconnect to roll dice');
      return;
    }

    const snapshotTurn = ludo.turnIdx;
    setLudo((prev) => (prev ? { ...prev, rollingAnim: true } : prev));

    window.setTimeout(() => {
      const rolled = Math.floor(Math.random() * 6) + 1;
      const activeP = ludo.players[snapshotTurn];
      const nextState: LudoState = {
        ...ludo,
        rollingAnim: false,
        diceValue: rolled,
        diceRolled: true,
      };
      const movable = getMovableTokens(nextState, snapshotTurn);
      const nextInstruction =
        movable.length === 0
          ? `${activeP.username} rolled ${rolled} — no legal moves. Passing turn…`
          : `${activeP.username} rolled ${rolled} — tap a pulsing token to move.`;

      setLudo({
        ...nextState,
        instruction: nextInstruction,
      });

      if (isOnlineMode && activeMatchId) {
        updateGameMatchState(activeMatchId, {
          diceValue: rolled,
          diceRolled: true,
          instruction: nextInstruction,
        }).catch(() => {});
      }
    }, 340);
  };

  // Auto pass when rolled & zero movable tokens, or bot turn automation
  useEffect(() => {
    if (view !== 'game' || selectedGame !== 'ludo' || !ludo || ludo.gameOver || simDisconnected) {
      return;
    }

    const activeP = ludo.players[ludo.turnIdx];
    if (!activeP) return;

    const canActForCurrentTurn = isOnlineMode
      ? activeP.isHuman
        ? ludo.turnIdx === mySeatIdx
        : isHost
      : true;

    if (!canActForCurrentTurn) return;

    if (ludo.diceRolled) {
      const movable = getMovableTokens(ludo, ludo.turnIdx);
      if (movable.length === 0) {
        const timer = window.setTimeout(() => {
          const nextTurnIdx = (ludo.turnIdx + 1) % 4;
          const nextInstruction = `${ludo.players[nextTurnIdx].username}'s turn to roll.`;
          setLudo((prev) =>
            prev && !prev.gameOver
              ? {
                  ...prev,
                  turnIdx: nextTurnIdx,
                  diceRolled: false,
                  diceValue: null,
                  instruction: nextInstruction,
                }
              : prev
          );
          if (isOnlineMode && activeMatchId) {
            updateGameMatchState(activeMatchId, {
              turnIdx: nextTurnIdx,
              diceRolled: false,
              diceValue: 0,
              instruction: nextInstruction,
            }).catch(() => {});
          }
        }, 750);
        return () => window.clearTimeout(timer);
      }

      if (!activeP.isHuman) {
        const timer = window.setTimeout(() => {
          moveLudoToken(ludo.turnIdx, movable[0]);
        }, 550);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    if (!activeP.isHuman && !ludo.rollingAnim && !botBusyRef.current) {
      botBusyRef.current = true;
      const timer = window.setTimeout(() => {
        botBusyRef.current = false;
        rollLudoDice();
      }, 650);
      return () => {
        botBusyRef.current = false;
        window.clearTimeout(timer);
      };
    }
  }, [ludo, view, selectedGame, simDisconnected, isOnlineMode, mySeatIdx, isHost, activeMatchId]);

  // =====================================================================
  // CHESS MOVE FINALIZATION + ONLINE SYNC + OPTIONAL BOT
  // =====================================================================
  const finalizeChessMove = (
    fromR: number,
    fromC: number,
    toR: number,
    toC: number,
    special: ChessMoveTarget['special'],
    promoType: ChessPieceType | null
  ) => {
    if (!chess || chess.gameOver) return;
    const moving = chess.board[fromR][fromC];
    if (!moving) return;

    const capturedTarget = chess.board[toR][toC] || special === 'enpassant';
    const nextBoard = applyMoveToBoardCopy(
      chess.board,
      fromR,
      fromC,
      toR,
      toC,
      special,
      promoType
    );

    const nextCastling = { ...chess.castling };
    if (moving.type === 'k') {
      if (moving.color === 'w') {
        nextCastling.wK = false;
        nextCastling.wQ = false;
      } else {
        nextCastling.bK = false;
        nextCastling.bQ = false;
      }
    }
    if (moving.type === 'r') {
      if (fromR === 7 && fromC === 7) nextCastling.wK = false;
      if (fromR === 7 && fromC === 0) nextCastling.wQ = false;
      if (fromR === 0 && fromC === 7) nextCastling.bK = false;
      if (fromR === 0 && fromC === 0) nextCastling.bQ = false;
    }
    if (toR === 7 && toC === 7) nextCastling.wK = false;
    if (toR === 7 && toC === 0) nextCastling.wQ = false;
    if (toR === 0 && toC === 7) nextCastling.bK = false;
    if (toR === 0 && toC === 0) nextCastling.bQ = false;

    const nextEnPassant: [number, number] | null =
      special === 'double' ? [(fromR + toR) / 2, fromC] : null;
    const nextClock =
      moving.type === 'p' || capturedTarget ? 0 : chess.halfMoveClock + 1;

    const notation = `${coordToAlgebraic(fromR, fromC)}→${coordToAlgebraic(
      toR,
      toC
    )}${promoType ? '=' + promoType.toUpperCase() : ''}`;

    const nextTurn: ChessColor = chess.turn === 'w' ? 'b' : 'w';
    const draftState: ChessState = {
      board: nextBoard,
      turn: nextTurn,
      selected: null,
      legalTargets: [],
      castling: nextCastling,
      enPassant: nextEnPassant,
      halfMoveClock: nextClock,
      history: [...chess.history, notation].slice(-250),
      pendingPromotion: null,
      gameOver: false,
      resultText: null,
    };

    const nextHasMoves = hasAnyLegalMove(draftState, nextTurn);
    const nextInCheck = isInCheck(nextBoard, nextTurn);

    let finalState = draftState;
    if (!nextHasMoves && nextInCheck) {
      const winnerLabel = nextTurn === 'w' ? 'Black' : 'White';
      const resultText = `Checkmate — ${winnerLabel} wins!`;
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: resultText,
          summary: `Decided after ${draftState.history.length} moves.`,
        });
      }
    } else if (!nextHasMoves && !nextInCheck) {
      const resultText = 'Draw by Stalemate';
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: 'Draw — Stalemate',
          summary: 'No legal moves available and king is not in check.',
        });
      }
    } else if (nextClock >= 100) {
      const resultText = 'Draw (50-move rule)';
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: 'Draw — 50-Move Rule',
          summary: 'Fifty moves without pawn advance or capture.',
        });
      }
    }

    setChess(finalState);

    if (isOnlineMode && activeMatchId) {
      updateGameMatchState(activeMatchId, {
        status: finalState.gameOver ? 'finished' : 'playing',
        board: chessBoardToFlat(finalState.board),
        turn: finalState.turn,
        castling: finalState.castling,
        enPassantRow: finalState.enPassant ? finalState.enPassant[0] : -1,
        enPassantCol: finalState.enPassant ? finalState.enPassant[1] : -1,
        halfMoveClock: finalState.halfMoveClock,
        history: finalState.history,
        ...(finalState.resultText ? { resultText: finalState.resultText } : {}),
      }).catch(() => {
        onShowToast('Failed to sync Chess move');
      });
    }
  };

  // Optional Black Bot move (Local or Online Bot-Filled Seat)
  const isOnlineBlackBot =
    isOnlineMode &&
    isHost &&
    Boolean(onlineMatch?.playerIsBot?.[1]) &&
    onlineMatch?.status === 'playing';
  const shouldBotPlayBlack = isOnlineMode ? isOnlineBlackBot : chessBotEnabled;

  useEffect(() => {
    if (
      view !== 'game' ||
      selectedGame !== 'chess' ||
      !chess ||
      chess.gameOver ||
      !shouldBotPlayBlack ||
      chess.turn !== 'b' ||
      chess.pendingPromotion ||
      simDisconnected
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const candidates: {
        fr: number;
        fc: number;
        target: ChessMoveTarget;
        score: number;
      }[] = [];
      const valMap: Record<ChessPieceType, number> = {
        p: 1,
        n: 3,
        b: 3,
        r: 5,
        q: 9,
        k: 100,
      };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = chess.board[r][c];
          if (p && p.color === 'b') {
            const moves = getLegalMovesForSquare(chess, r, c);
            for (const m of moves) {
              const targetPiece = chess.board[m.r][m.c];
              const captureScore = targetPiece ? valMap[targetPiece.type] * 10 : 0;
              candidates.push({
                fr: r,
                fc: c,
                target: m,
                score: captureScore + Math.random() * 2,
              });
            }
          }
        }
      }
      if (candidates.length === 0) return;
      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      finalizeChessMove(
        best.fr,
        best.fc,
        best.target.r,
        best.target.c,
        best.target.special,
        best.target.special === 'promo' ? 'q' : null
      );
    }, 520);

    return () => window.clearTimeout(timer);
  }, [chess, shouldBotPlayBlack, view, selectedGame, simDisconnected]);

  const myChessColor: ChessColor =
    isOnlineMode && mySeatIdx === 1 ? 'b' : 'w';

  const handleChessSquareClick = (r: number, c: number) => {
    if (!chess || chess.gameOver || chess.pendingPromotion) return;
    if (simDisconnected) {
      onShowToast('Reconnect to move pieces');
      return;
    }

    if (isOnlineMode) {
      if (chess.turn !== myChessColor) {
        const oppName =
          chess.turn === 'w'
            ? onlineMatch?.playerNames[0] || 'White'
            : onlineMatch?.playerNames[1] || 'Black';
        onShowToast(`Waiting for ${oppName}'s move`);
        return;
      }
    } else if (chessBotEnabled && chess.turn === 'b') {
      onShowToast('Waiting for Black bot move');
      return;
    }

    const clickedPiece = chess.board[r][c];
    const targetMatch = chess.legalTargets.find((t) => t.r === r && t.c === c);

    if (chess.selected && targetMatch) {
      const [fr, fc] = chess.selected;
      if (targetMatch.special === 'promo') {
        setChess((prev) =>
          prev
            ? {
                ...prev,
                pendingPromotion: {
                  fromR: fr,
                  fromC: fc,
                  toR: r,
                  toC: c,
                  special: 'promo',
                },
              }
            : prev
        );
        return;
      }
      finalizeChessMove(fr, fc, r, c, targetMatch.special, null);
      return;
    }

    if (clickedPiece && clickedPiece.color === chess.turn) {
      const legal = getLegalMovesForSquare(chess, r, c);
      setChess((prev) =>
        prev ? { ...prev, selected: [r, c], legalTargets: legal } : prev
      );
    } else {
      if (clickedPiece && clickedPiece.color !== chess.turn) {
        onShowToast(`It is ${chess.turn === 'w' ? 'White' : 'Black'}'s turn`);
      }
      setChess((prev) =>
        prev ? { ...prev, selected: null, legalTargets: [] } : prev
      );
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatchId) return;
    if (simDisconnected) {
      onShowToast('Reconnect before sending messages');
      return;
    }
    const now = Date.now();
    if (now - lastChatAtRef.current < 900) {
      onShowToast('Slow down — wait a second between messages');
      return;
    }
    const clean = sanitizeChatText(chatInput);
    if (!clean) return;
    lastChatAtRef.current = now;
    setChatInput('');

    if (isOnlineMode && activeUid) {
      try {
        await sendMatchMessage({
          matchId: activeMatchId,
          senderUid: activeUid,
          senderName: shortPlayer,
          text: clean,
        });
      } catch {
        onShowToast('Could not send message');
      }
      return;
    }

    setChatByMatch((prev) => ({
      ...prev,
      [activeMatchId]: [
        ...(prev[activeMatchId] || []),
        {
          id: `msg_${now}`,
          sender: shortPlayer,
          time: formatTimeNow(),
          text: clean,
          system: false,
        },
      ],
    }));
  };

  const handleSendPublicChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeChatText(publicChatInput);
    if (!clean) return;

    const now = Date.now();
    if (now - lastPublicChatAtRef.current < 900) {
      onShowToast('Slow down — wait a second between messages');
      return;
    }

    const signedIn = activeUid ? auth.currentUser : await ensureSignedInUser();
    const senderUid = signedIn?.uid || activeUid;
    if (!senderUid) return;

    const senderDisplay =
      (signedIn?.displayName?.split(' ')[0] || shortPlayer).slice(0, 24) || 'Player';
    lastPublicChatAtRef.current = now;
    setPublicChatInput('');

    try {
      await sendPublicLobbyMessage({
        senderUid,
        senderName: senderDisplay,
        text: clean,
      });
    } catch {
      onShowToast('Could not send public message');
    }
  };

  const renderPublicChatCard = (showShareRoomBtn = false) => (
    <div
      style={{
        backgroundColor: theme.cardBg,
        borderColor: theme.borderSubtle,
        borderRadius: `${theme.radius}px`,
      }}
      className="border p-3 space-y-2.5 shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
            Public Games Chat
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 shrink-0">
            All Players
          </span>
        </div>
        {showShareRoomBtn && activeMatchId && activeUid && (
          <button
            type="button"
            onClick={() => {
              sendPublicLobbyMessage({
                senderUid: activeUid,
                senderName: shortPlayer,
                text: `Join my ${selectedGame?.toUpperCase() || 'Game'} room! Code: ${activeMatchId}`,
              }).catch(() => {});
            }}
            className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-400/30 text-[10px] font-bold shrink-0"
          >
            Post Code
          </button>
        )}
      </div>

      {!activeUid ? (
        <div
          style={{ backgroundColor: theme.elevBg }}
          className="rounded-xl p-3 text-center space-y-2"
        >
          <p className="text-[11px]" style={{ color: theme.textMuted }}>
            Sign in with Gmail to read and chat live with all MEEi Games players.
          </p>
          <button
            type="button"
            onClick={() => ensureSignedInUser()}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-[11px] font-bold"
          >
            Join Public Chat
          </button>
        </div>
      ) : (
        <>
          <div className="h-32 overflow-y-auto no-scrollbar space-y-1.5 pr-0.5">
            {publicMessages.length === 0 ? (
              <p className="text-[11px] text-center py-8" style={{ color: theme.textMuted }}>
                No messages yet — say hi to everyone!
              </p>
            ) : (
              publicMessages.map((m) => {
                const isMe = m.senderUid === activeUid;
                const timeStr = new Date(m.createdAtMs).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={m.id}
                    style={{ backgroundColor: theme.elevBg }}
                    className="text-[11px] px-2.5 py-1.5 rounded-xl flex items-baseline justify-between gap-2"
                  >
                    <div className="min-w-0 break-words">
                      <span
                        className="font-bold"
                        style={{ color: isMe ? theme.accentColor : theme.textPrimary }}
                      >
                        {m.senderName}
                        {isMe ? ' (You)' : ''}:{' '}
                      </span>
                      <span style={{ color: theme.textSecondary }}>{m.text}</span>
                    </div>
                    <span className="text-[9px] shrink-0" style={{ color: theme.textMuted }}>
                      {timeStr}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={publicChatEndRef} />
          </div>

          <form onSubmit={handleSendPublicChat} className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={160}
              value={publicChatInput}
              onChange={(e) => setPublicChatInput(e.target.value)}
              placeholder="Chat with everyone on MEEi Games..."
              style={{
                backgroundColor: theme.canvasBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-xs outline-none"
            />
            <button
              type="submit"
              aria-label="Send public chat"
              className="h-9 px-3 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-xs font-bold flex items-center justify-center shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </>
      )}
    </div>
  );

  const localMessages = activeMatchId ? chatByMatch[activeMatchId] || [] : [];
  const combinedOnlineChat: ChatMsg[] = [
    ...localMessages,
    ...onlineMessages.map((m) => ({
      id: m.id,
      sender: m.senderUid === activeUid ? `${m.senderName} (You)` : m.senderName,
      time: new Date(m.createdAtMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      text: m.text,
      system: false,
    })),
  ];
  const currentMessages = isOnlineMode ? combinedOnlineChat : localMessages;

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6 relative">
      {/* Top Sticky Header */}
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md flex items-center justify-between gap-2"
        style={{
          backgroundColor: `${theme.canvasBg}E8`,
          borderColor: theme.borderSubtle,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#FF3B6B] via-[#8B5CF6] to-[#22D3EE] flex items-center justify-center text-white font-extrabold text-xs shadow-sm shrink-0">
            M
          </div>
          <div className="min-w-0">
            <h1
              className="font-serif text-lg font-bold leading-tight truncate"
              style={{ color: theme.textPrimary }}
            >
              MEEi GAMES
            </h1>
            <p className="text-[10px] truncate" style={{ color: theme.textMuted }}>
              Online Multiplayer · Ludo &amp; Chess
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Total Live Player Tracker (upper right across from MEEi GAMES) */}
          <button
            type="button"
            onClick={() => {
              if (!activeUid) {
                ensureSignedInUser();
              } else {
                const count = Math.max(1, livePlayerCount);
                onShowToast(
                  `${count} ${count === 1 ? 'player' : 'players'} live in MEEi Games`
                );
              }
            }}
            aria-label="Total live players"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 min-h-[34px] hover:opacity-90 transition-opacity"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  activeUid ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  activeUid ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </span>
            <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="tabular-nums">
              {activeUid ? Math.max(1, livePlayerCount) : 0}
            </span>
            <span className="text-[10px] font-semibold" style={{ color: theme.textMuted }}>
              Live
            </span>
          </button>

          {view !== 'home' && (
            <button
              type="button"
              onClick={() => {
                if (view === 'game') setShowExitModal(true);
                else cancelMatchmaking();
              }}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold shrink-0 min-h-[34px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Hub</span>
            </button>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* VIEW 1: GAMES HOME HUB                                            */}
      {/* ================================================================= */}
      {view === 'home' && (
        <div className="px-3.5 mt-4 space-y-3.5">
          {/* Player Online Status Strip */}
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="border px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold truncate" style={{ color: theme.textPrimary }}>
                  {activeUid ? `Online as ${shortPlayer}` : 'Sign in with Gmail to Match Online'}
                </p>
                <p className="text-[9.5px] truncate" style={{ color: theme.textMuted }}>
                  {activeUid
                    ? 'Auto-match with real players or share a Room Code'
                    : 'Tap Find Online Match below to sign in & play'}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                activeUid
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
              }`}
            >
              {activeUid ? 'Ready' : 'Guest'}
            </span>
          </div>

          {/* CARD 1: LUDO */}
          <article
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius + 4}px`,
            }}
            className="border overflow-hidden shadow-lg"
          >
            <div className="relative h-32 w-full bg-gradient-to-br from-[#2B123C] via-[#17213B] to-[#0E2930] p-3.5 flex items-center justify-between overflow-hidden">
              <div className="z-10 space-y-1 max-w-[65%]">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  4 Players · ONLINE &amp; FREE
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-white">
                  LUDO
                </h2>
                <p className="text-[11px] text-slate-200/85 leading-snug">
                  Classic 4-color token race with real-time online opponents &amp; live chat.
                </p>
              </div>

              <svg
                className="w-24 h-24 shrink-0 drop-shadow-xl"
                viewBox="0 0 120 120"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="8"
                  y="8"
                  width="104"
                  height="104"
                  rx="16"
                  fill="#FFFFFF"
                  stroke="#ECC63B"
                  strokeWidth="3"
                />
                <rect x="14" y="14" width="38" height="38" rx="4" fill="#089C44" />
                <rect x="68" y="14" width="38" height="38" rx="4" fill="#F4DC1E" />
                <rect x="14" y="68" width="38" height="38" rx="4" fill="#E12026" />
                <rect x="68" y="68" width="38" height="38" rx="4" fill="#188AE2" />
                <rect x="20" y="20" width="26" height="26" rx="3" fill="#FFFFFF" />
                <rect x="74" y="20" width="26" height="26" rx="3" fill="#FFFFFF" />
                <rect x="20" y="74" width="26" height="26" rx="3" fill="#FFFFFF" />
                <rect x="74" y="74" width="26" height="26" rx="3" fill="#FFFFFF" />
                <polygon points="48,48 72,48 60,60" fill="#F4DC1E" />
                <polygon points="72,48 72,72 60,60" fill="#188AE2" />
                <polygon points="72,72 48,72 60,60" fill="#E12026" />
                <polygon points="48,72 48,48 60,60" fill="#089C44" />
                <circle cx="33" cy="33" r="5" fill="#089C44" />
                <circle cx="87" cy="33" r="5" fill="#F4DC1E" />
                <circle cx="33" cy="87" r="5" fill="#E12026" />
                <circle cx="87" cy="87" r="5" fill="#188AE2" />
              </svg>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => launchLocalMatch('ludo')}
                style={{
                  backgroundColor: theme.elevBg,
                  color: theme.textSecondary,
                }}
                className="px-3 py-2 rounded-xl text-[11px] font-semibold min-h-[40px]"
              >
                vs Bot
              </button>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => startOnlineMatchmaking('ludo')}
                className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#E11D48] text-white text-xs font-bold shadow-md active:scale-95 transition-transform min-h-[40px] flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isConnecting && selectedGame === 'ludo' ? 'Matching…' : 'Play Ludo Online'}</span>
              </button>
            </div>
          </article>

          {/* CARD 2: CHESS */}
          <article
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius + 4}px`,
            }}
            className="border overflow-hidden shadow-lg"
          >
            <div className="relative h-32 w-full bg-gradient-to-br from-[#131D38] via-[#1E293B] to-[#271B45] p-3.5 flex items-center justify-between overflow-hidden">
              <div className="z-10 space-y-1 max-w-[65%]">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-sky-200">
                  2 Players · ONLINE &amp; FREE
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-white">
                  CHESS
                </h2>
                <p className="text-[11px] text-slate-200/85 leading-snug">
                  Live 1v1 ranked rules: castling, en passant, promotion &amp; checkmate.
                </p>
              </div>

              <div className="w-24 h-24 shrink-0 rounded-xl p-1.5 bg-[#87A65C] shadow-xl grid grid-cols-4 grid-rows-4 overflow-hidden relative">
                {Array.from({ length: 16 }, (_, idx) => {
                  const rr = Math.floor(idx / 4);
                  const cc = idx % 4;
                  const light = (rr + cc) % 2 === 0;
                  return (
                    <div
                      key={idx}
                      style={{ backgroundColor: light ? '#FFFFFF' : '#87A65C' }}
                    />
                  );
                })}
                <div className="absolute inset-2 flex items-center justify-center">
                  <ChessPieceSvg type="n" color="b" className="w-12 h-12" />
                </div>
              </div>
            </div>

            <div className="p-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => launchLocalMatch('chess')}
                style={{
                  backgroundColor: theme.elevBg,
                  color: theme.textSecondary,
                }}
                className="px-3 py-2 rounded-xl text-[11px] font-semibold min-h-[40px]"
              >
                vs Bot
              </button>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => startOnlineMatchmaking('chess')}
                className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold shadow-md active:scale-95 transition-transform min-h-[40px] flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isConnecting && selectedGame === 'chess' ? 'Matching…' : 'Play Chess Online'}</span>
              </button>
            </div>
          </article>

          {/* JOIN BY ROOM CODE */}
          <form
            onSubmit={handleJoinByCode}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="border p-3 space-y-2"
          >
            <div className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-sky-400" />
              <p className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                Join Friend&apos;s Room Code
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="e.g. LUDO_4K8M2P"
                style={{
                  backgroundColor: theme.canvasBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="flex-1 min-w-0 h-10 px-3 rounded-xl border text-xs font-mono uppercase outline-none"
              />
              <button
                type="submit"
                disabled={isConnecting}
                className="h-10 px-4 rounded-xl bg-sky-500 text-white text-xs font-bold shrink-0 disabled:opacity-60"
              >
                Join
              </button>
            </div>
          </form>

          {/* PUBLIC GAMES LOBBY CHAT */}
          {renderPublicChatCard(false)}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: REAL-TIME ONLINE MATCHMAKING LOBBY                        */}
      {/* ================================================================= */}
      {view === 'matchmaking' && selectedGame && (
        <div className="px-3.5 mt-4">
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius + 4}px`,
            }}
            className="border p-4 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                {selectedGame.toUpperCase()} · {selectedGame === 'ludo' ? '4 PLAYERS' : '2 PLAYERS'}
              </span>
              <span className="text-[11px] font-semibold tabular-nums text-amber-400">
                Waiting {mmElapsed}s
              </span>
            </div>

            <div>
              <h2 className="text-lg font-extrabold" style={{ color: theme.textPrimary }}>
                Waiting for Real Players…
              </h2>
              <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
                Another MEEi user tapping Play Online or entering your Room Code will join automatically.
              </p>
            </div>

            {/* Shareable Room Code */}
            {activeMatchId && (
              <div
                style={{
                  backgroundColor: theme.elevBg,
                  borderColor: theme.borderSubtle,
                }}
                className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[9.5px] uppercase tracking-wider font-bold" style={{ color: theme.textMuted }}>
                    Room Code
                  </p>
                  <p className="text-xs font-mono font-extrabold truncate" style={{ color: theme.textPrimary }}>
                    {activeMatchId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-stone-950 text-[11px] font-bold shrink-0"
                >
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {Array.from(
                { length: onlineMatch?.maxPlayers || (selectedGame === 'ludo' ? 4 : 2) },
                (_, idx) => {
                  const joinedName = onlineMatch?.playerNames[idx];
                  const isFilled = Boolean(joinedName);
                  return (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                      }}
                      className="rounded-xl border p-2.5 text-xs flex items-center justify-between gap-1"
                    >
                      <span className="font-semibold truncate" style={{ color: theme.textPrimary }}>
                        {isFilled ? joinedName : 'Open Slot'}
                      </span>
                      <span
                        className={`text-[10px] font-semibold shrink-0 ${
                          isFilled ? 'text-emerald-400' : 'text-stone-400'
                        }`}
                      >
                        {isFilled ? 'Joined' : 'Waiting'}
                      </span>
                    </div>
                  );
                }
              )}
            </div>

            <div className="space-y-2">
              {isHost && activeMatchId && (
                <button
                  type="button"
                  onClick={() => fillMatchWithBotsAndStart(activeMatchId)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-xs font-bold min-h-[42px] flex items-center justify-center gap-1.5"
                >
                  <Bot className="w-4 h-4" />
                  <span>Start Now with Bots</span>
                </button>
              )}
              <button
                type="button"
                onClick={cancelMatchmaking}
                className="w-full py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 text-xs font-bold min-h-[42px]"
              >
                Leave Lobby
              </button>
            </div>
          </div>

          <div className="mt-3">
            {renderPublicChatCard(true)}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: ACTIVE GAME STAGE (LUDO OR CHESS)                         */}
      {/* ================================================================= */}
      {view === 'game' && selectedGame && (
        <div className="px-3 mt-3 space-y-3">
          {/* Status Banner */}
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="border p-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <span style={{ color: theme.textPrimary }}>
                  {selectedGame === 'ludo' ? 'LUDO (4P)' : 'CHESS (2P)'}
                </span>
                <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
                  {isOnlineMode ? activeMatchId : 'Offline Practice'}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-emerald-400 truncate">
                {selectedGame === 'ludo' && ludo
                  ? ludo.gameOver
                    ? `Winner: ${ludo.winnerName}`
                    : `Turn: ${ludo.players[ludo.turnIdx]?.username || ''}`
                  : chess
                  ? chess.gameOver
                    ? chess.resultText
                    : `Turn: ${chess.turn === 'w' ? 'White' : 'Black'}${
                        isInCheck(chess.board, chess.turn) ? ' (CHECK!)' : ''
                      }`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isOnlineMode && activeMatchId && (
                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  className="px-2 py-1 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/30"
                >
                  {copiedCode ? 'Copied' : 'Code'}
                </button>
              )}
              <span
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border shrink-0 ${
                  simDisconnected
                    ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-400/30'
                }`}
              >
                {simDisconnected ? (
                  <WifiOff className="w-3 h-3" />
                ) : (
                  <Wifi className="w-3 h-3" />
                )}
                <span>{simDisconnected ? 'Paused' : isOnlineMode ? 'Online' : 'Local'}</span>
              </span>
            </div>
          </div>

          {/* LUDO STAGE */}
          {selectedGame === 'ludo' && ludo && (
            <div className="space-y-2.5">
              <div className="ludo-arena-bg rounded-2xl p-2.5 pt-4 relative overflow-hidden border border-amber-400/50 shadow-2xl space-y-2">
                {/* Top Centered Crimson Crown Medallion */}
                <div className="flex justify-center -mt-2 mb-0.5">
                  <div className="w-7 h-7 rounded-full bg-[#8D1119] border-2 border-[#ECC63B] shadow-lg flex items-center justify-center">
                    <Crown className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  </div>
                </div>

                {/* Top 2 Corner HUD Pods: Green (TL = seat 0) & Yellow (TR = seat 1) */}
                <div className="grid grid-cols-2 gap-2 items-end">
                  {[0, 1].map((seatIdx) => {
                    const p = ludo.players[seatIdx];
                    const isTurn = seatIdx === ludo.turnIdx && !ludo.gameOver;
                    const isMine = isOnlineMode ? seatIdx === mySeatIdx : seatIdx === 0;
                    const myTurnSeat = isOnlineMode ? mySeatIdx : 0;
                    const canRoll = isTurn && seatIdx === myTurnSeat && !ludo.diceRolled && !ludo.rollingAnim;
                    return (
                      <LudoHudPod
                        key={seatIdx}
                        player={p}
                        seatIdx={seatIdx}
                        isTurn={isTurn}
                        isMine={isMine}
                        align={seatIdx === 0 ? 'left' : 'right'}
                        position="top"
                        diceValue={ludo.diceValue}
                        rollingAnim={ludo.rollingAnim}
                        canRoll={canRoll}
                        avatarUrl={user?.photoURL}
                        onRollDice={() => {
                          if (ludo.turnIdx !== myTurnSeat) {
                            onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                            return;
                          }
                          rollLudoDice();
                        }}
                      />
                    );
                  })}
                </div>

                {/* Classic 15x15 Ludo Board */}
                <div className="ludo-board-grid rounded-sm" role="grid" aria-label="Ludo Board">
                  {Array.from({ length: 225 }, (_, i) => {
                    const r = Math.floor(i / 15);
                    const c = i % 15;
                    const isTL = r < 6 && c < 6;
                    const isTR = r < 6 && c > 8;
                    const isBR = r > 8 && c > 8;
                    const isBL = r > 8 && c < 6;
                    const isCorner = isTL || isTR || isBR || isBL;

                    let bg = '#FFFFFF';
                    if (isTL) bg = '#089C44';
                    else if (isTR) bg = '#F4DC1E';
                    else if (isBR) bg = '#188AE2';
                    else if (isBL) bg = '#E12026';
                    else if (r === 7 && c >= 1 && c <= 5) bg = '#089C44';
                    else if (r === 6 && c === 1) bg = '#089C44';
                    else if (c === 7 && r >= 1 && r <= 5) bg = '#F4DC1E';
                    else if (r === 1 && c === 8) bg = '#F4DC1E';
                    else if (r === 7 && c >= 9 && c <= 13) bg = '#188AE2';
                    else if (r === 8 && c === 13) bg = '#188AE2';
                    else if (c === 7 && r >= 9 && r <= 13) bg = '#E12026';
                    else if (r === 13 && c === 6) bg = '#E12026';

                    const isStarTile =
                      (r === 2 && c === 6) ||
                      (r === 6 && c === 12) ||
                      (r === 12 && c === 8) ||
                      (r === 8 && c === 2);

                    let entryArrow: { symbol: string; color: string } | null = null;
                    if (r === 7 && c === 0) entryArrow = { symbol: '→', color: '#089C44' };
                    else if (r === 0 && c === 7) entryArrow = { symbol: '↓', color: '#CA8A04' };
                    else if (r === 7 && c === 14) entryArrow = { symbol: '←', color: '#188AE2' };
                    else if (r === 14 && c === 7) entryArrow = { symbol: '↑', color: '#E12026' };

                    return (
                      <div
                        key={i}
                        className="ludo-cell"
                        style={{
                          backgroundColor: bg,
                          border: isCorner ? 'none' : undefined,
                        }}
                      >
                        {isStarTile && (
                          <span className="text-[11px] leading-none text-slate-700 font-black" aria-hidden="true">
                            ☆
                          </span>
                        )}
                        {entryArrow && (
                          <span
                            className="text-[11px] leading-none font-black"
                            style={{ color: entryArrow.color }}
                            aria-hidden="true"
                          >
                            {entryArrow.symbol}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* 4 Corner White Inner 4x4 Yards & Circular Token Pads */}
                  {[
                    { key: 'tl', left: '6.6667%', top: '6.6667%', color: '#089C44' },
                    { key: 'tr', left: '66.6667%', top: '6.6667%', color: '#F4DC1E' },
                    { key: 'br', left: '66.6667%', top: '66.6667%', color: '#188AE2' },
                    { key: 'bl', left: '6.6667%', top: '66.6667%', color: '#E12026' },
                  ].map((yard) => (
                    <div
                      key={yard.key}
                      className="absolute bg-white pointer-events-none z-[2] shadow-inner"
                      style={{
                        left: yard.left,
                        top: yard.top,
                        width: '26.6667%',
                        height: '26.6667%',
                      }}
                    >
                      {[
                        { cx: '25%', cy: '25%' },
                        { cx: '75%', cy: '25%' },
                        { cx: '25%', cy: '75%' },
                        { cx: '75%', cy: '75%' },
                      ].map((pad, idx) => (
                        <span
                          key={idx}
                          className="absolute rounded-full border border-black/15"
                          style={{
                            width: '32%',
                            height: '32%',
                            left: pad.cx,
                            top: pad.cy,
                            transform: 'translate(-50%, -50%)',
                            backgroundColor: yard.color,
                          }}
                        />
                      ))}
                    </div>
                  ))}

                  {/* Center 3x3 Home Goal Pinwheel SVG */}
                  <svg
                    viewBox="0 0 100 100"
                    className="absolute pointer-events-none z-[2]"
                    style={{ left: '40%', top: '40%', width: '20%', height: '20%' }}
                    aria-hidden="true"
                  >
                    <polygon points="0,0 50,50 0,100" fill="#089C44" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="0,0 100,0 50,50" fill="#F4DC1E" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="100,0 100,100 50,50" fill="#188AE2" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="0,100 100,100 50,50" fill="#E12026" stroke="#0F172A" strokeWidth="1.8" />
                  </svg>

                  {/* Tokens Layer (Glossy Teardrop Pins) */}
                  {(() => {
                    const movableSet = new Set(getMovableTokens(ludo, ludo.turnIdx));
                    const myControlSeat = isOnlineMode ? mySeatIdx : 0;
                    return ludo.players.flatMap((p, pIdx) => {
                      const cfg = LUDO_COLORS[p.colorIdx];
                      return p.tokens.map((prog, tIdx) => {
                        const [gr, gc] = getLudoTokenCoords(p.colorIdx, tIdx, prog);
                        const isMovable =
                          pIdx === ludo.turnIdx &&
                          pIdx === myControlSeat &&
                          movableSet.has(tIdx);
                        return (
                          <button
                            key={`${cfg.id}_${tIdx}`}
                            type="button"
                            onClick={() => {
                              if (pIdx !== ludo.turnIdx) {
                                onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                                return;
                              }
                              if (pIdx !== myControlSeat) {
                                onShowToast(`Only ${ludo.players[pIdx]?.username} can move this token`);
                                return;
                              }
                              if (!movableSet.has(tIdx)) {
                                onShowToast('Roll dice or pick a highlighted token');
                                return;
                              }
                              moveLudoToken(pIdx, tIdx);
                            }}
                            aria-label={`${p.username} token ${tIdx + 1}`}
                            className={`ludo-token ${
                              isMovable ? 'ludo-token-movable' : ''
                            }`}
                            style={{
                              position: 'absolute',
                              left: `${((gc + 0.06) / 15) * 100}%`,
                              top: `${((gr - 0.04) / 15) * 100}%`,
                              width: `${(0.88 / 15) * 100}%`,
                              height: `${(0.98 / 15) * 100}%`,
                            }}
                          >
                            <LudoPinToken
                              colorHex={cfg.hex}
                              lightHex={cfg.lightHex}
                              label={tIdx + 1}
                            />
                          </button>
                        );
                      });
                    });
                  })()}
                </div>

                {/* Bottom 2 Corner HUD Pods: Red (BL = seat 3) & Blue (BR = seat 2) */}
                <div className="grid grid-cols-2 gap-2 items-start pt-0.5">
                  {[3, 2].map((seatIdx) => {
                    const p = ludo.players[seatIdx];
                    const isTurn = seatIdx === ludo.turnIdx && !ludo.gameOver;
                    const isMine = isOnlineMode ? seatIdx === mySeatIdx : seatIdx === 0;
                    const myTurnSeat = isOnlineMode ? mySeatIdx : 0;
                    const canRoll = isTurn && seatIdx === myTurnSeat && !ludo.diceRolled && !ludo.rollingAnim;
                    return (
                      <LudoHudPod
                        key={seatIdx}
                        player={p}
                        seatIdx={seatIdx}
                        isTurn={isTurn}
                        isMine={isMine}
                        align={seatIdx === 3 ? 'left' : 'right'}
                        position="bottom"
                        diceValue={ludo.diceValue}
                        rollingAnim={ludo.rollingAnim}
                        canRoll={canRoll}
                        avatarUrl={user?.photoURL}
                        onShowChat={
                          seatIdx === 3
                            ? () => chatSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                            : undefined
                        }
                        onRollDice={() => {
                          if (ludo.turnIdx !== myTurnSeat) {
                            onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                            return;
                          }
                          rollLudoDice();
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Compact Instruction & Quick Roll Bar */}
              <div
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  borderRadius: `${theme.radius}px`,
                }}
                className="border px-3 py-2 flex items-center gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    const myTurnSeat = isOnlineMode ? mySeatIdx : 0;
                    if (ludo.turnIdx !== myTurnSeat) {
                      onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                      return;
                    }
                    rollLudoDice();
                  }}
                  disabled={ludo.rollingAnim || ludo.gameOver}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#089C44] to-[#188AE2] text-white text-[11px] font-extrabold shrink-0 active:scale-95 transition-transform"
                >
                  {ludo.rollingAnim ? 'Rolling…' : ludo.diceValue ? `Rolled ${ludo.diceValue}` : 'Roll Dice'}
                </button>
                <p className="text-[11px] leading-snug flex-1 min-w-0" style={{ color: theme.textMuted }}>
                  {ludo.instruction}
                </p>
              </div>
            </div>
          )}

          {/* CHESS STAGE */}
          {selectedGame === 'chess' && chess && (
            <div className="space-y-2.5">
              {/* Top Black Player + Bot Toggle */}
              <div
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                }}
                className="rounded-xl border px-3 py-2 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#232B3A] border border-white/50 shrink-0" />
                  <span className="font-bold truncate" style={{ color: theme.textPrimary }}>
                    {isOnlineMode
                      ? `${onlineMatch?.playerNames[1] || 'Opponent'} (Black)${
                          mySeatIdx === 1 ? ' · You' : ''
                        }`
                      : chessBotEnabled
                      ? 'MEEi Bot (Black)'
                      : 'Player 2 (Black)'}
                  </span>
                </div>
                {!isOnlineMode && (
                  <button
                    type="button"
                    onClick={() => setChessBotEnabled((b) => !b)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold shrink-0"
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: chessBotEnabled ? theme.accentColor : theme.textMuted,
                    }}
                  >
                    <Bot className="w-3 h-3" />
                    <span>{chessBotEnabled ? 'Bot On' : '2P Local'}</span>
                  </button>
                )}
              </div>

              {/* 8x8 Olive-Green & White Chess Board */}
              <div className="chess-board-frame">
                <div className="chess-board-grid" role="grid" aria-label="Chess Board">
                  {chess.board.flatMap((row, r) =>
                    row.map((piece, c) => {
                      const isLight = (r + c) % 2 === 0;
                      const isSelected =
                        chess.selected &&
                        chess.selected[0] === r &&
                        chess.selected[1] === c;
                      const isLegal = chess.legalTargets.some(
                        (t) => t.r === r && t.c === c
                      );
                      return (
                        <button
                          key={`${r}_${c}`}
                          type="button"
                          onClick={() => handleChessSquareClick(r, c)}
                          aria-label={`Square ${coordToAlgebraic(r, c)}`}
                          className={`chess-sq ${
                            isLight ? 'chess-sq-light' : 'chess-sq-dark'
                          }`}
                          style={
                            isSelected
                              ? { outline: '3px solid #F59E0B', outlineOffset: '-3px' }
                              : undefined
                          }
                        >
                          {piece && <ChessPieceSvg type={piece.type} color={piece.color} />}
                          {isLegal && (
                            <span
                              className={
                                piece ? 'chess-legal-capture' : 'chess-legal-dot'
                              }
                            />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Bottom White Bar */}
              <div
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                }}
                className="rounded-xl border px-3 py-2 flex items-center justify-between text-xs gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-400 shrink-0" />
                  <span className="font-bold truncate" style={{ color: theme.textPrimary }}>
                    {isOnlineMode
                      ? `${onlineMatch?.playerNames[0] || 'Host'} (White)${
                          mySeatIdx === 0 ? ' · You' : ''
                        }`
                      : `${shortPlayer} (White)`}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-sky-400 shrink-0">
                  {chess.gameOver
                    ? chess.resultText
                    : `${chess.turn === 'w' ? 'White' : 'Black'} to move`}
                </span>
              </div>

              {/* Promotion Chooser */}
              {chess.pendingPromotion && (
                <div
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: '#F59E0B',
                  }}
                  className="rounded-xl border p-3 space-y-2"
                >
                  <p className="text-xs font-bold text-amber-300">
                    Choose Pawn Promotion Piece:
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['q', 'Queen'],
                        ['r', 'Rook'],
                        ['b', 'Bishop'],
                        ['n', 'Knight'],
                      ] as [ChessPieceType, string][]
                    ).map(([type, label]) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          if (!chess.pendingPromotion) return;
                          const { fromR, fromC, toR, toC, special } =
                            chess.pendingPromotion;
                          finalizeChessMove(fromR, fromC, toR, toC, special, type);
                        }}
                        className="py-1.5 px-1 rounded-lg bg-[#87A65C]/25 hover:bg-[#87A65C]/45 border border-[#87A65C]/50 text-[10.5px] font-bold text-white flex flex-col items-center gap-0.5"
                      >
                        <ChessPieceSvg type={type} color={chess.turn} className="w-7 h-7" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Move History */}
              <div
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                }}
                className="rounded-xl border p-2.5"
              >
                <p className="text-[11px] font-bold mb-1" style={{ color: theme.textPrimary }}>
                  Move History
                </p>
                <div
                  className="text-[10.5px] max-h-16 overflow-y-auto no-scrollbar flex flex-wrap gap-1"
                  style={{ color: theme.textMuted }}
                >
                  {chess.history.length === 0 ? (
                    <span>No moves yet. White moves first.</span>
                  ) : (
                    chess.history.map((mv, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-black/20 font-mono"
                      >
                        {idx + 1}. {mv}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* GAME CONTROLS */}
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="border p-2.5 space-y-2"
          >
            <p className="text-[11px] font-bold" style={{ color: theme.textPrimary }}>
              Game Controls
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!selectedGame) return;
                  if (isOnlineMode) startOnlineMatchmaking(selectedGame);
                  else launchLocalMatch(selectedGame);
                }}
                style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                className="py-2 px-2.5 rounded-xl text-[11px] font-semibold min-h-[36px]"
              >
                {isOnlineMode ? 'New Match' : 'Rematch'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !simDisconnected;
                  setSimDisconnected(next);
                  if (activeMatchId) {
                    appendSystemChat(
                      activeMatchId,
                      next
                        ? 'Connection paused. Tap Reconnect to resume.'
                        : 'Reconnected to match.'
                    );
                  }
                }}
                className="py-2 px-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-400/30 text-[11px] font-semibold min-h-[36px]"
              >
                {simDisconnected ? 'Reconnect' : 'Pause Sync'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedGame === 'chess' && chess && !chess.gameOver) {
                    const resultText = 'Draw by Mutual Agreement';
                    setChess({
                      ...chess,
                      gameOver: true,
                      resultText,
                    });
                    if (activeMatchId) {
                      appendSystemChat(activeMatchId, 'Draw agreed.');
                      if (isOnlineMode) {
                        updateGameMatchState(activeMatchId, {
                          status: 'finished',
                          resultText,
                        }).catch(() => {});
                      }
                    }
                    if (!isOnlineMode) {
                      setResultModal({
                        title: 'Draw by Agreement',
                        summary: 'Both players agreed to a draw.',
                      });
                    }
                  } else if (selectedGame === 'ludo' && ludo && !ludo.gameOver) {
                    if (isOnlineMode && ludo.turnIdx !== mySeatIdx) {
                      onShowToast('Only the active player can pass turn');
                      return;
                    }
                    const nextTurn = (ludo.turnIdx + 1) % 4;
                    const nextInstruction = `${ludo.players[nextTurn].username}'s turn to roll.`;
                    setLudo({
                      ...ludo,
                      turnIdx: nextTurn,
                      diceRolled: false,
                      diceValue: null,
                      instruction: nextInstruction,
                    });
                    if (isOnlineMode && activeMatchId) {
                      updateGameMatchState(activeMatchId, {
                        turnIdx: nextTurn,
                        diceRolled: false,
                        diceValue: 0,
                        instruction: nextInstruction,
                      }).catch(() => {});
                    }
                  }
                }}
                className="py-2 px-2.5 rounded-xl bg-sky-500/15 text-sky-300 border border-sky-400/30 text-[11px] font-semibold min-h-[36px]"
              >
                {selectedGame === 'chess' ? 'Claim Draw' : 'Pass Turn'}
              </button>
              <button
                type="button"
                onClick={() => setShowExitModal(true)}
                className="py-2 px-2.5 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-400/30 text-[11px] font-semibold min-h-[36px]"
              >
                Exit Game
              </button>
            </div>
          </div>

          {/* MATCH & PUBLIC CHAT */}
          <div
            ref={chatSectionRef}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="border p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setGameChatTab('match')}
                  style={{
                    backgroundColor:
                      gameChatTab === 'match' ? theme.elevBg : 'transparent',
                    color:
                      gameChatTab === 'match' ? theme.textPrimary : theme.textMuted,
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors"
                >
                  {isOnlineMode ? 'Match Chat' : 'Local Chat'}
                </button>
                <button
                  type="button"
                  onClick={() => setGameChatTab('public')}
                  style={{
                    backgroundColor:
                      gameChatTab === 'public' ? theme.elevBg : 'transparent',
                    color:
                      gameChatTab === 'public' ? theme.textPrimary : theme.textMuted,
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Public Chat</span>
                </button>
              </div>
              <span className="text-[10px] font-mono" style={{ color: theme.textMuted }}>
                {gameChatTab === 'public' ? 'All Players' : `#${activeMatchId?.slice(-6)}`}
              </span>
            </div>

            {gameChatTab === 'match' ? (
              <>
                <div className="h-24 overflow-y-auto no-scrollbar space-y-1.5">
                  {currentMessages.map((m) =>
                    m.system ? (
                      <div
                        key={m.id}
                        className="text-[10.5px] text-amber-300 px-2 py-1 rounded-lg bg-amber-500/10"
                      >
                        {m.text} ({m.time})
                      </div>
                    ) : (
                      <div
                        key={m.id}
                        style={{ backgroundColor: theme.elevBg }}
                        className="text-[11px] px-2.5 py-1.5 rounded-xl"
                      >
                        <span className="font-bold" style={{ color: theme.textPrimary }}>
                          {m.sender}:{' '}
                        </span>
                        <span style={{ color: theme.textSecondary }}>{m.text}</span>
                      </div>
                    )
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={160}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a match message..."
                    style={{
                      backgroundColor: theme.canvasBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-xs outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send chat"
                    className="h-9 px-3 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-xs font-bold flex items-center justify-center shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : !activeUid ? (
              <div
                style={{ backgroundColor: theme.elevBg }}
                className="rounded-xl p-3 text-center space-y-2"
              >
                <p className="text-[11px]" style={{ color: theme.textMuted }}>
                  Sign in with Gmail to chat in the Public Games Lobby.
                </p>
                <button
                  type="button"
                  onClick={() => ensureSignedInUser()}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-[11px] font-bold"
                >
                  Sign In to Public Chat
                </button>
              </div>
            ) : (
              <>
                <div className="h-24 overflow-y-auto no-scrollbar space-y-1.5">
                  {publicMessages.length === 0 ? (
                    <p className="text-[11px] text-center py-6" style={{ color: theme.textMuted }}>
                      No public messages yet — say hi!
                    </p>
                  ) : (
                    publicMessages.map((m) => (
                      <div
                        key={m.id}
                        style={{ backgroundColor: theme.elevBg }}
                        className="text-[11px] px-2.5 py-1.5 rounded-xl"
                      >
                        <span className="font-bold" style={{ color: theme.textPrimary }}>
                          {m.senderName}
                          {m.senderUid === activeUid ? ' (You)' : ''}:{' '}
                        </span>
                        <span style={{ color: theme.textSecondary }}>{m.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={publicChatEndRef} />
                </div>

                <form onSubmit={handleSendPublicChat} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={160}
                    value={publicChatInput}
                    onChange={(e) => setPublicChatInput(e.target.value)}
                    placeholder="Chat with everyone on MEEi Games..."
                    style={{
                      backgroundColor: theme.canvasBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-xs outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send public chat"
                    className="h-9 px-3 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-xs font-bold flex items-center justify-center shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* EXIT MODAL */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
            }}
            className="w-full max-w-xs rounded-2xl border p-4 space-y-3 shadow-2xl"
          >
            <h3 className="text-sm font-extrabold" style={{ color: theme.textPrimary }}>
              Exit Current Match?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
              Leaving now will exit this match and return you to MEEi GAMES.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                className="py-2 rounded-xl text-xs font-bold"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitModal(false);
                  setResultModal(null);
                  setIsOnlineMode(false);
                  setOnlineMatch(null);
                  setActiveMatchId(null);
                  setSelectedGame(null);
                  setSimDisconnected(false);
                  setView('home');
                }}
                className="py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Exit Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WINNER / RESULT MODAL */}
      {resultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
            }}
            className="w-full max-w-xs rounded-2xl border p-5 space-y-3 shadow-2xl text-center"
          >
            <Trophy className="w-8 h-8 mx-auto text-amber-400" />
            <h3 className="text-base font-extrabold" style={{ color: theme.textPrimary }}>
              {resultModal.title}
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
              {resultModal.summary}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (!selectedGame) return;
                  if (isOnlineMode) startOnlineMatchmaking(selectedGame);
                  else launchLocalMatch(selectedGame);
                }}
                className="py-2 rounded-xl bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white text-xs font-bold"
              >
                {isOnlineMode ? 'Play Again' : 'Rematch'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setResultModal(null);
                  setIsOnlineMode(false);
                  setOnlineMatch(null);
                  setActiveMatchId(null);
                  setSelectedGame(null);
                  setView('home');
                }}
                style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                className="py-2 rounded-xl text-xs font-bold"
              >
                Back to Games
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
