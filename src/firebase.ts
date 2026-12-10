import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CreatorAppState } from './types/creator';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export async function syncUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}) {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDocFromServer(ref).catch(() => null);
    if (snap && snap.exists()) {
      await setDoc(
        ref,
        {
          displayName: (user.displayName || 'MEEi Member').slice(0, 100),
          photoURL: (user.photoURL || '').slice(0, 500),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'MEEi Member').slice(0, 100),
        email: (user.email || 'member@gmail.com').slice(0, 180),
        photoURL: (user.photoURL || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCreatorStorefront(
  uid: string,
  state: CreatorAppState
) {
  const path = `storefronts/${uid}`;
  try {
    const ref = doc(db, 'storefronts', uid);
    await setDoc(
      ref,
      {
        ownerId: uid,
        creatorName: state.profile.name.slice(0, 80) || 'Creator',
        tagline: state.profile.tagline.slice(0, 140),
        themeKey: state.themeKey.slice(0, 32) || 'espresso',
        subscriptionEnabled: state.profile.subscriptionEnabled,
        subscriptionLabel:
          state.profile.subscriptionLabel.slice(0, 40) || 'Golden VIP',
        subscriptionMonthlyPrice: Math.max(
          1,
          Math.min(999, Number(state.profile.subscriptionMonthlyPrice) || 9.99)
        ),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface VipSubscriptionRecord {
  id: string;
  subscriberUid: string;
  creatorName: string;
  tier: 'monthly' | 'annual';
  priceUsd: number;
  status: 'active' | 'canceled';
}

export async function createVipSubscription(params: {
  subscriberUid: string;
  creatorName: string;
  tier: 'monthly' | 'annual';
  priceUsd: number;
}): Promise<VipSubscriptionRecord> {
  const subId = `sub_${params.subscriberUid.slice(0, 16)}_${Date.now()}`;
  const path = `subscriptions/${subId}`;
  try {
    const ref = doc(db, 'subscriptions', subId);
    await setDoc(ref, {
      subscriberUid: params.subscriberUid,
      creatorName: params.creatorName.slice(0, 80) || 'Creator',
      tier: params.tier,
      priceUsd: params.priceUsd,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: subId,
      subscriberUid: params.subscriberUid,
      creatorName: params.creatorName,
      tier: params.tier,
      priceUsd: params.priceUsd,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSubscriptions(
  uid: string
): Promise<VipSubscriptionRecord[]> {
  const path = 'subscriptions';
  try {
    const q = query(
      collection(db, path),
      where('subscriberUid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        subscriberUid: String(data.subscriberUid || uid),
        creatorName: String(data.creatorName || ''),
        tier: data.tier === 'annual' ? 'annual' : 'monthly',
        priceUsd: Number(data.priceUsd || 0),
        status: data.status === 'canceled' ? 'canceled' : 'active',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface PremiumApplicationRecord {
  id: string;
  applicantUid: string;
  creatorName: string;
  category: string;
  note: string;
  status: 'PENDING_ADMIN_APPROVAL';
}

export async function submitPremiumApplication(params: {
  applicantUid: string;
  creatorName: string;
  category: string;
  note: string;
}): Promise<PremiumApplicationRecord> {
  const appId = `prem_${params.applicantUid.slice(0, 16)}_${Date.now()}`;
  const path = `premiumApplications/${appId}`;
  try {
    const ref = doc(db, 'premiumApplications', appId);
    const cleanCategory = params.category.trim().slice(0, 80) || 'Travel & Lifestyle';
    const cleanNote = params.note.trim().slice(0, 400);
    await setDoc(ref, {
      applicantUid: params.applicantUid,
      creatorName: params.creatorName.trim().slice(0, 80) || 'Creator',
      category: cleanCategory,
      note: cleanNote,
      status: 'PENDING_ADMIN_APPROVAL',
      createdAt: serverTimestamp(),
    });
    return {
      id: appId,
      applicantUid: params.applicantUid,
      creatorName: params.creatorName,
      category: cleanCategory,
      note: cleanNote,
      status: 'PENDING_ADMIN_APPROVAL',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPremiumApplications(
  uid: string
): Promise<PremiumApplicationRecord[]> {
  const path = 'premiumApplications';
  try {
    const q = query(
      collection(db, path),
      where('applicantUid', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        applicantUid: String(data.applicantUid || uid),
        creatorName: String(data.creatorName || ''),
        category: String(data.category || ''),
        note: String(data.note || ''),
        status: 'PENDING_ADMIN_APPROVAL',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =====================================================================
// REAL-TIME MULTIPLAYER GAME MATCHES & CHAT (LUDO & CHESS)
// =====================================================================
export type OnlineGameType = 'ludo' | 'chess';
export type OnlineMatchStatus = 'waiting' | 'playing' | 'finished';

export interface OnlineGameMatchRecord {
  matchId: string;
  gameType: OnlineGameType;
  status: OnlineMatchStatus;
  hostUid: string;
  maxPlayers: number;
  participantUids: string[];
  playerNames: string[];
  playerIsBot: boolean[];
  // Ludo fields
  turnIdx?: number;
  diceValue?: number;
  diceRolled?: boolean;
  ludoTokens?: number[];
  instruction?: string;
  winnerName?: string;
  // Chess fields
  board?: string[];
  turn?: 'w' | 'b';
  castling?: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassantRow?: number;
  enPassantCol?: number;
  halfMoveClock?: number;
  history?: string[];
  resultText?: string;
}

export interface OnlineMatchMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export const INITIAL_CHESS_BOARD_FLAT: string[] = [
  'br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br',
  'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp',
  'wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr',
];

export const INITIAL_LUDO_TOKENS_FLAT: number[] = Array(16).fill(-1);

const BOT_NAMES = ['Bot Nadia', 'Bot Aarav', 'Bot Chloe', 'Bot Rohan'];

function generateRoomId(gameType: OnlineGameType): string {
  const prefix = gameType === 'ludo' ? 'LUDO' : 'CHESS';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}_${timePart}${rand}`;
}

function mapDocToGameMatch(
  id: string,
  data: Record<string, unknown>
): OnlineGameMatchRecord {
  return {
    matchId: String(data.matchId || id),
    gameType: data.gameType === 'chess' ? 'chess' : 'ludo',
    status:
      data.status === 'playing' || data.status === 'finished'
        ? data.status
        : 'waiting',
    hostUid: String(data.hostUid || ''),
    maxPlayers: Number(data.maxPlayers || (data.gameType === 'chess' ? 2 : 4)),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((v) => String(v))
      : [],
    playerNames: Array.isArray(data.playerNames)
      ? data.playerNames.map((v) => String(v))
      : [],
    playerIsBot: Array.isArray(data.playerIsBot)
      ? data.playerIsBot.map((v) => Boolean(v))
      : [],
    turnIdx: typeof data.turnIdx === 'number' ? data.turnIdx : 0,
    diceValue: typeof data.diceValue === 'number' ? data.diceValue : 0,
    diceRolled: typeof data.diceRolled === 'boolean' ? data.diceRolled : false,
    ludoTokens: Array.isArray(data.ludoTokens)
      ? data.ludoTokens.map((n) => Number(n))
      : [...INITIAL_LUDO_TOKENS_FLAT],
    instruction:
      typeof data.instruction === 'string' ? data.instruction : undefined,
    winnerName:
      typeof data.winnerName === 'string' ? data.winnerName : undefined,
    board: Array.isArray(data.board)
      ? data.board.map((v) => String(v))
      : [...INITIAL_CHESS_BOARD_FLAT],
    turn: data.turn === 'b' ? 'b' : 'w',
    castling:
      data.castling && typeof data.castling === 'object'
        ? {
            wK: Boolean((data.castling as Record<string, unknown>).wK),
            wQ: Boolean((data.castling as Record<string, unknown>).wQ),
            bK: Boolean((data.castling as Record<string, unknown>).bK),
            bQ: Boolean((data.castling as Record<string, unknown>).bQ),
          }
        : { wK: true, wQ: true, bK: true, bQ: true },
    enPassantRow:
      typeof data.enPassantRow === 'number' ? data.enPassantRow : -1,
    enPassantCol:
      typeof data.enPassantCol === 'number' ? data.enPassantCol : -1,
    halfMoveClock:
      typeof data.halfMoveClock === 'number' ? data.halfMoveClock : 0,
    history: Array.isArray(data.history)
      ? data.history.map((v) => String(v))
      : [],
    resultText:
      typeof data.resultText === 'string' ? data.resultText : undefined,
  };
}

export async function joinOnlineMatchById(
  matchId: string,
  uid: string,
  displayName: string
): Promise<OnlineGameMatchRecord> {
  const cleanId = matchId.trim().toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanId)) {
    throw new Error('Invalid room code format');
  }
  const path = `gameMatches/${cleanId}`;
  const cleanName = (displayName.trim() || 'Player').slice(0, 40);

  try {
    const ref = doc(db, 'gameMatches', cleanId);
    const joined = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Room not found');
      }
      const data = snap.data() as Record<string, unknown>;
      const existingUids = Array.isArray(data.participantUids)
        ? data.participantUids.map((u) => String(u))
        : [];
      const existingNames = Array.isArray(data.playerNames)
        ? data.playerNames.map((n) => String(n))
        : [];
      const existingBots = Array.isArray(data.playerIsBot)
        ? data.playerIsBot.map((b) => Boolean(b))
        : [];
      const maxPlayers = Number(data.maxPlayers || 2);
      const gameType: OnlineGameType =
        data.gameType === 'chess' ? 'chess' : 'ludo';

      if (existingUids.includes(uid)) {
        return mapDocToGameMatch(cleanId, data);
      }

      if (data.status !== 'waiting') {
        throw new Error('Match already started or finished');
      }

      if (existingUids.length >= maxPlayers) {
        throw new Error('Room is full');
      }

      const nextUids = [...existingUids, uid];
      const nextNames = [...existingNames, cleanName];
      const nextBots = [...existingBots, false];
      const nextStatus: OnlineMatchStatus =
        nextUids.length >= maxPlayers ? 'playing' : 'waiting';
      const nextInstruction =
        nextStatus === 'playing'
          ? gameType === 'ludo'
            ? `${nextNames[0]}'s turn to roll.`
            : 'Match ready! White to move.'
          : `${cleanName} joined (${nextUids.length}/${maxPlayers}).`;

      tx.update(ref, {
        participantUids: nextUids,
        playerNames: nextNames,
        playerIsBot: nextBots,
        status: nextStatus,
        instruction: nextInstruction.slice(0, 200),
        updatedAt: serverTimestamp(),
      });

      return mapDocToGameMatch(cleanId, {
        ...data,
        participantUids: nextUids,
        playerNames: nextNames,
        playerIsBot: nextBots,
        status: nextStatus,
        instruction: nextInstruction.slice(0, 200),
      });
    });

    return joined;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Room not found' ||
        error.message === 'Match already started or finished' ||
        error.message === 'Room is full')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function findOrCreateOnlineMatch(params: {
  uid: string;
  displayName: string;
  gameType: OnlineGameType;
}): Promise<OnlineGameMatchRecord> {
  const { uid, displayName, gameType } = params;
  const cleanName = (displayName.trim() || 'Player').slice(0, 40);
  const maxPlayers = gameType === 'ludo' ? 4 : 2;

  try {
    const q = query(
      collection(db, 'gameMatches'),
      where('gameType', '==', gameType),
      where('status', '==', 'waiting'),
      limit(10)
    );
    const snap = await getDocs(q);

    for (const candidate of snap.docs) {
      const data = candidate.data() as Record<string, unknown>;
      const uids = Array.isArray(data.participantUids)
        ? data.participantUids.map((u) => String(u))
        : [];
      if (uids.includes(uid)) {
        return mapDocToGameMatch(candidate.id, data);
      }
      if (uids.length < maxPlayers) {
        try {
          return await joinOnlineMatchById(candidate.id, uid, cleanName);
        } catch {
          // Try next open waiting match if race occurred
        }
      }
    }
  } catch {
    // Fall through to creating a new waiting match room
  }

  const newMatchId = generateRoomId(gameType);
  const path = `gameMatches/${newMatchId}`;
  try {
    const ref = doc(db, 'gameMatches', newMatchId);
    const basePayload = {
      matchId: newMatchId,
      gameType,
      status: 'waiting' as const,
      hostUid: uid,
      maxPlayers,
      participantUids: [uid],
      playerNames: [cleanName],
      playerIsBot: [false],
      instruction: `Waiting for players (1/${maxPlayers})...`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const fullPayload =
      gameType === 'ludo'
        ? {
            ...basePayload,
            turnIdx: 0,
            diceValue: 0,
            diceRolled: false,
            ludoTokens: [...INITIAL_LUDO_TOKENS_FLAT],
          }
        : {
            ...basePayload,
            board: [...INITIAL_CHESS_BOARD_FLAT],
            turn: 'w' as const,
            castling: { wK: true, wQ: true, bK: true, bQ: true },
            enPassantRow: -1,
            enPassantCol: -1,
            halfMoveClock: 0,
            history: [] as string[],
          };

    await setDoc(ref, fullPayload);
    return mapDocToGameMatch(newMatchId, fullPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fillMatchWithBotsAndStart(
  matchId: string
): Promise<void> {
  const path = `gameMatches/${matchId}`;
  try {
    const ref = doc(db, 'gameMatches', matchId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (data.status !== 'waiting') return;

      const maxPlayers = Number(data.maxPlayers || 2);
      const gameType = data.gameType === 'chess' ? 'chess' : 'ludo';
      const names = Array.isArray(data.playerNames)
        ? data.playerNames.map((n) => String(n))
        : [];
      const bots = Array.isArray(data.playerIsBot)
        ? data.playerIsBot.map((b) => Boolean(b))
        : [];

      let botIdx = 0;
      while (names.length < maxPlayers) {
        names.push(BOT_NAMES[botIdx % BOT_NAMES.length]);
        bots.push(true);
        botIdx += 1;
      }

      const instruction =
        gameType === 'ludo'
          ? `${names[0]}'s turn to roll. Roll 6 to enter Yard.`
          : 'Match started! White to move.';

      tx.update(ref, {
        playerNames: names,
        playerIsBot: bots,
        status: 'playing',
        instruction: instruction.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingMatch(matchId: string): Promise<void> {
  const path = `gameMatches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'gameMatches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToGameMatch(
  matchId: string,
  onMatch: (match: OnlineGameMatchRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `gameMatches/${matchId}`;
  return onSnapshot(
    doc(db, 'gameMatches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onMatch(null);
        return;
      }
      onMatch(mapDocToGameMatch(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export type GameMatchStatePatch = Partial<
  Pick<
    OnlineGameMatchRecord,
    | 'status'
    | 'turnIdx'
    | 'diceValue'
    | 'diceRolled'
    | 'ludoTokens'
    | 'instruction'
    | 'winnerName'
    | 'board'
    | 'turn'
    | 'castling'
    | 'enPassantRow'
    | 'enPassantCol'
    | 'halfMoveClock'
    | 'history'
    | 'resultText'
  >
>;

export async function updateGameMatchState(
  matchId: string,
  patch: GameMatchStatePatch
): Promise<void> {
  const path = `gameMatches/${matchId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.turnIdx !== undefined) cleanPatch.turnIdx = Math.trunc(patch.turnIdx);
  if (patch.diceValue !== undefined)
    cleanPatch.diceValue = Math.trunc(patch.diceValue);
  if (patch.diceRolled !== undefined) cleanPatch.diceRolled = patch.diceRolled;
  if (patch.ludoTokens !== undefined)
    cleanPatch.ludoTokens = patch.ludoTokens.map((n) => Math.trunc(n));
  if (patch.instruction !== undefined)
    cleanPatch.instruction = patch.instruction.slice(0, 200);
  if (patch.winnerName !== undefined)
    cleanPatch.winnerName = patch.winnerName.slice(0, 80);
  if (patch.board !== undefined) cleanPatch.board = patch.board;
  if (patch.turn !== undefined) cleanPatch.turn = patch.turn;
  if (patch.castling !== undefined) cleanPatch.castling = patch.castling;
  if (patch.enPassantRow !== undefined)
    cleanPatch.enPassantRow = Math.trunc(patch.enPassantRow);
  if (patch.enPassantCol !== undefined)
    cleanPatch.enPassantCol = Math.trunc(patch.enPassantCol);
  if (patch.halfMoveClock !== undefined)
    cleanPatch.halfMoveClock = Math.trunc(patch.halfMoveClock);
  if (patch.history !== undefined)
    cleanPatch.history = patch.history.slice(-250);
  if (patch.resultText !== undefined)
    cleanPatch.resultText = patch.resultText.slice(0, 120);

  try {
    await updateDoc(doc(db, 'gameMatches', matchId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToMatchMessages(
  matchId: string,
  onMessages: (msgs: OnlineMatchMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `gameMatches/${matchId}/messages`;
  const q = query(
    collection(db, 'gameMatches', matchId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: OnlineMatchMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Player'),
          text: String(data.text || ''),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendMatchMessage(params: {
  matchId: string;
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 160);
  if (!cleanText) return;
  const msgId = `msg_${params.senderUid.slice(0, 10)}_${Date.now()}`;
  const path = `gameMatches/${params.matchId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'gameMatches', params.matchId, 'messages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'Player').slice(0, 80),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setGamePresence(
  uid: string,
  gameMode: 'hub' | 'ludo' | 'chess'
): Promise<void> {
  const path = `gamePresence/${uid}`;
  try {
    await setDoc(doc(db, 'gamePresence', uid), {
      uid,
      isOnline: true,
      gameMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeGamePresence(uid: string): Promise<void> {
  const path = `gamePresence/${uid}`;
  try {
    await deleteDoc(doc(db, 'gamePresence', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToLivePlayerCount(
  onCount: (count: number) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'gamePresence';
  const q = query(
    collection(db, path),
    where('isOnline', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 3 * 60 * 1000;
      let active = 0;
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
        const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
        if (ms >= cutoff) active += 1;
      });
      onCount(active);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToPublicLobbyChat(
  onMessages: (msgs: OnlineMatchMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'gameLobbyMessages';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: OnlineMatchMessageRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            text: String(data.text || ''),
            createdAtMs:
              ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendPublicLobbyMessage(params: {
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 160);
  if (!cleanText) return;
  const revTs = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 6);
  const msgId = `${revTs}_${params.senderUid.slice(0, 8)}_${rand}`;
  const path = `gameLobbyMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'gameLobbyMessages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'Player').slice(0, 80),
      text: cleanText,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =====================================================================
// MEEi DIRECT MESSENGER (1-ON-1 CHAT, VOICE NOTES, 1X MEDIA, WEBRTC CALLS)
// =====================================================================
export interface ChatDirectoryUserRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  isOnline: boolean;
  updatedAtMs: number;
}

export type DirectMessageType = 'text' | 'voice' | 'big-emoji' | 'attachment';
export type AttachmentKind = 'photo' | 'png' | 'gif' | 'video' | 'pdf' | 'file';

export type DirectThreadBoxType = 'inbox' | 'request';

export interface DirectThreadRecord {
  threadId: string;
  participantUids: string[];
  participantNames: string[];
  participantAvatars: string[];
  lastMessageText: string;
  lastMessageType: DirectMessageType;
  lastMessageSenderUid: string;
  boxType: DirectThreadBoxType;
  initiatorUid?: string;
  updatedAtMs: number;
}

export interface DirectMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  type: DirectMessageType;
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  bars?: number[];
  audioDataUrl?: string;
  kind?: AttachmentKind;
  fileName?: string;
  meta?: string;
  mediaDataUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
  viewedBy?: string[];
  deleted?: boolean;
  createdAtMs: number;
}

export type CallType = 'voice' | 'video';
export type CallStatus = 'ringing' | 'accepted' | 'rejected' | 'ended';

export interface CallSdpPayload {
  type: string;
  sdp: string;
}

export interface CallSessionRecord {
  callId: string;
  threadId: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  calleeUid: string;
  calleeName: string;
  calleeAvatar: string;
  participantUids: string[];
  callType: CallType;
  status: CallStatus;
  offer?: CallSdpPayload;
  answer?: CallSdpPayload;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CallCandidateRecord {
  id: string;
  senderUid: string;
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
}

export function getDirectThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export async function syncChatDirectoryUser(params: {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
  isOnline: boolean;
}): Promise<void> {
  const path = `chatDirectory/${params.uid}`;
  try {
    await setDoc(
      doc(db, 'chatDirectory', params.uid),
      {
        uid: params.uid,
        displayName: (params.displayName?.trim() || 'MEEi User').slice(0, 80),
        photoURL: (params.photoURL || '').slice(0, 500),
        isOnline: params.isOnline,
        isDirectoryListed: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToChatDirectory(
  onUsers: (users: ChatDirectoryUserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'chatDirectory';
  const q = query(
    collection(db, path),
    where('isDirectoryListed', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatDirectoryUserRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.updatedAt as { toMillis?: () => number } | undefined;
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'MEEi User'),
            photoURL: String(data.photoURL || ''),
            isOnline: Boolean(data.isOnline),
            updatedAtMs:
              ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.updatedAtMs - a.updatedAtMs);
      onUsers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function ensureDirectThread(params: {
  currentUser: { uid: string; displayName: string; photoURL: string };
  peerUser: { uid: string; displayName: string; photoURL: string };
  boxType?: DirectThreadBoxType;
}): Promise<string> {
  const threadId = getDirectThreadId(params.currentUser.uid, params.peerUser.uid);
  const path = `directThreads/${threadId}`;
  const ref = doc(db, 'directThreads', threadId);

  try {
    const existingSnap = await getDocFromServer(ref).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      return threadId;
    }

    const sortedPair =
      params.currentUser.uid <= params.peerUser.uid
        ? [params.currentUser, params.peerUser]
        : [params.peerUser, params.currentUser];

    await setDoc(ref, {
      threadId,
      participantUids: [sortedPair[0].uid, sortedPair[1].uid],
      participantNames: [
        (sortedPair[0].displayName || 'MEEi User').slice(0, 80),
        (sortedPair[1].displayName || 'MEEi User').slice(0, 80),
      ],
      participantAvatars: [
        (sortedPair[0].photoURL || '').slice(0, 500),
        (sortedPair[1].photoURL || '').slice(0, 500),
      ],
      lastMessageText: 'Say hello on MEEi 👋',
      lastMessageType: 'text',
      lastMessageSenderUid: params.currentUser.uid,
      boxType: params.boxType === 'request' ? 'request' : 'inbox',
      initiatorUid: params.currentUser.uid,
      updatedAtMs: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function acceptMessageRequestThread(threadId: string): Promise<void> {
  const path = `directThreads/${threadId}`;
  try {
    await updateDoc(doc(db, 'directThreads', threadId), {
      boxType: 'inbox',
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToDirectThreads(
  uid: string,
  onThreads: (threads: DirectThreadRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'directThreads';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: DirectThreadRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            threadId: String(data.threadId || d.id),
            participantUids: Array.isArray(data.participantUids)
              ? data.participantUids.map((u) => String(u))
              : [],
            participantNames: Array.isArray(data.participantNames)
              ? data.participantNames.map((n) => String(n))
              : [],
            participantAvatars: Array.isArray(data.participantAvatars)
              ? data.participantAvatars.map((a) => String(a))
              : [],
            lastMessageText: String(data.lastMessageText || ''),
            lastMessageType: (data.lastMessageType as DirectMessageType) || 'text',
            lastMessageSenderUid: String(data.lastMessageSenderUid || ''),
            boxType: (data.boxType === 'request' ? 'request' : 'inbox') as DirectThreadBoxType,
            initiatorUid:
              typeof data.initiatorUid === 'string' ? data.initiatorUid : undefined,
            updatedAtMs: Number(data.updatedAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onThreads(threads);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToDirectMessages(
  threadId: string,
  onMessages: (msgs: DirectMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `directThreads/${threadId}/messages`;
  const q = query(
    collection(db, 'directThreads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DirectMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'MEEi User'),
          type: (data.type as DirectMessageType) || 'text',
          text: typeof data.text === 'string' ? data.text : undefined,
          emoji: typeof data.emoji === 'string' ? data.emoji : undefined,
          duration: typeof data.duration === 'string' ? data.duration : undefined,
          seconds: typeof data.seconds === 'number' ? data.seconds : undefined,
          bars: Array.isArray(data.bars) ? data.bars.map((n) => Number(n)) : undefined,
          audioDataUrl:
            typeof data.audioDataUrl === 'string' && data.audioDataUrl.length > 0
              ? data.audioDataUrl
              : undefined,
          kind:
            typeof data.kind === 'string' ? (data.kind as AttachmentKind) : undefined,
          fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
          meta: typeof data.meta === 'string' ? data.meta : undefined,
          mediaDataUrl:
            typeof data.mediaDataUrl === 'string' && data.mediaDataUrl.length > 0
              ? data.mediaDataUrl
              : undefined,
          simDurationSec:
            typeof data.simDurationSec === 'number' ? data.simDurationSec : undefined,
          oneView: Boolean(data.oneView),
          viewedBy: Array.isArray(data.viewedBy)
            ? data.viewedBy.map((u) => String(u))
            : [],
          deleted: Boolean(data.deleted),
          createdAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendDirectMessage(params: {
  threadId: string;
  senderUid: string;
  senderName: string;
  type: DirectMessageType;
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  bars?: number[];
  audioDataUrl?: string;
  kind?: AttachmentKind;
  fileName?: string;
  meta?: string;
  mediaDataUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
}): Promise<string> {
  const msgId = `dm_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `directThreads/${params.threadId}/messages/${msgId}`;
  const docData: Record<string, unknown> = {
    senderUid: params.senderUid,
    senderName: (params.senderName.trim() || 'MEEi User').slice(0, 80),
    type: params.type,
    createdAt: serverTimestamp(),
  };

  let preview = '';
  if (params.type === 'text') {
    const cleanText = (params.text || '').trim().slice(0, 1000);
    docData.text = cleanText;
    preview = cleanText.slice(0, 180);
  } else if (params.type === 'big-emoji') {
    const em = (params.emoji || '✨').slice(0, 32);
    docData.emoji = em;
    preview = `${em} Sent a big emoji`;
  } else if (params.type === 'voice') {
    const dur = (params.duration || '0:03').slice(0, 16);
    docData.duration = dur;
    docData.seconds = Math.max(1, Math.min(600, Math.trunc(params.seconds || 3)));
    docData.bars = (params.bars || [40, 70, 50, 85, 65, 90, 55, 75]).slice(0, 24);
    if (params.audioDataUrl && params.audioDataUrl.length <= 255000) {
      docData.audioDataUrl = params.audioDataUrl;
    }
    preview = `🎤 Voice message (${dur})`;
  } else if (params.type === 'attachment') {
    const kind = params.kind || 'file';
    const fName = (params.fileName || 'Attachment').slice(0, 140);
    docData.kind = kind;
    docData.fileName = fName;
    docData.meta = (params.meta || kind.toUpperCase()).slice(0, 80);
    if (params.mediaDataUrl && params.mediaDataUrl.length <= 255000) {
      docData.mediaDataUrl = params.mediaDataUrl;
    }
    if (params.simDurationSec !== undefined) {
      docData.simDurationSec = Math.max(1, Math.min(120, Math.trunc(params.simDurationSec)));
    }
    docData.oneView = Boolean(params.oneView);
    docData.viewedBy = [];
    docData.deleted = false;
    preview = params.oneView
      ? `👁️ 1x One View ${kind.toUpperCase()}`
      : `📎 ${fName}`;
  }

  try {
    await setDoc(
      doc(db, 'directThreads', params.threadId, 'messages', msgId),
      docData
    );
    await updateDoc(doc(db, 'directThreads', params.threadId), {
      lastMessageText: (preview || 'New message').slice(0, 200),
      lastMessageType: params.type,
      lastMessageSenderUid: params.senderUid,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function consumeOneViewMessage(params: {
  threadId: string;
  messageId: string;
  viewerUid: string;
  isVideo: boolean;
}): Promise<void> {
  const path = `directThreads/${params.threadId}/messages/${params.messageId}`;
  const ref = doc(db, 'directThreads', params.threadId, 'messages', params.messageId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const existingViewed = Array.isArray(data.viewedBy)
        ? data.viewedBy.map((u) => String(u))
        : [];
      const nextViewed = existingViewed.includes(params.viewerUid)
        ? existingViewed
        : [...existingViewed, params.viewerUid].slice(0, 2);

      tx.update(ref, {
        viewedBy: nextViewed,
        deleted: params.isVideo ? true : Boolean(data.deleted),
        mediaDataUrl: params.isVideo ? '' : String(data.mediaDataUrl || ''),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCallSession(params: {
  threadId: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  calleeUid: string;
  calleeName: string;
  calleeAvatar: string;
  callType: CallType;
  offer: CallSdpPayload;
}): Promise<string> {
  const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `calls/${callId}`;
  try {
    await setDoc(doc(db, 'calls', callId), {
      callId,
      threadId: params.threadId,
      callerUid: params.callerUid,
      callerName: (params.callerName || 'MEEi Caller').slice(0, 80),
      callerAvatar: (params.callerAvatar || '').slice(0, 500),
      calleeUid: params.calleeUid,
      calleeName: (params.calleeName || 'MEEi Peer').slice(0, 80),
      calleeAvatar: (params.calleeAvatar || '').slice(0, 500),
      participantUids: [params.callerUid, params.calleeUid],
      callType: params.callType,
      status: 'ringing',
      offer: {
        type: String(params.offer.type || 'offer').slice(0, 16),
        sdp: String(params.offer.sdp || '').slice(0, 23900),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return callId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptCallSession(params: {
  callId: string;
  answer: CallSdpPayload;
}): Promise<void> {
  const path = `calls/${params.callId}`;
  try {
    await updateDoc(doc(db, 'calls', params.callId), {
      status: 'accepted',
      answer: {
        type: String(params.answer.type || 'answer').slice(0, 16),
        sdp: String(params.answer.sdp || '').slice(0, 23900),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCallStatus(params: {
  callId: string;
  status?: CallStatus;
  callType?: CallType;
}): Promise<void> {
  const path = `calls/${params.callId}`;
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (params.status) patch.status = params.status;
  if (params.callType) patch.callType = params.callType;

  try {
    await updateDoc(doc(db, 'calls', params.callId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addCallIceCandidate(params: {
  callId: string;
  senderUid: string;
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}): Promise<void> {
  const candId = `ice_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `calls/${params.callId}/candidates/${candId}`;
  const payload: Record<string, unknown> = {
    senderUid: params.senderUid,
    candidate: params.candidate.slice(0, 2000),
    createdAt: serverTimestamp(),
  };
  if (typeof params.sdpMid === 'string' && params.sdpMid.length > 0) {
    payload.sdpMid = params.sdpMid.slice(0, 64);
  }
  if (typeof params.sdpMLineIndex === 'number' && Number.isFinite(params.sdpMLineIndex)) {
    payload.sdpMLineIndex = Math.max(-1, Math.min(32, Math.trunc(params.sdpMLineIndex)));
  }

  try {
    await setDoc(doc(db, 'calls', params.callId, 'candidates', candId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDocToCallSession(id: string, data: Record<string, unknown>): CallSessionRecord {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const offerObj =
    data.offer && typeof data.offer === 'object'
      ? (data.offer as Record<string, unknown>)
      : null;
  const answerObj =
    data.answer && typeof data.answer === 'object'
      ? (data.answer as Record<string, unknown>)
      : null;

  return {
    callId: String(data.callId || id),
    threadId: String(data.threadId || ''),
    callerUid: String(data.callerUid || ''),
    callerName: String(data.callerName || 'MEEi Caller'),
    callerAvatar: String(data.callerAvatar || ''),
    calleeUid: String(data.calleeUid || ''),
    calleeName: String(data.calleeName || 'MEEi Peer'),
    calleeAvatar: String(data.calleeAvatar || ''),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((u) => String(u))
      : [],
    callType: data.callType === 'video' ? 'video' : 'voice',
    status:
      data.status === 'accepted' || data.status === 'rejected' || data.status === 'ended'
        ? data.status
        : 'ringing',
    offer:
      offerObj && typeof offerObj.sdp === 'string'
        ? { type: String(offerObj.type || 'offer'), sdp: offerObj.sdp }
        : undefined,
    answer:
      answerObj && typeof answerObj.sdp === 'string'
        ? { type: String(answerObj.type || 'answer'), sdp: answerObj.sdp }
        : undefined,
    createdAtMs:
      createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now(),
    updatedAtMs:
      updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
  };
}

export function subscribeToUserCalls(
  uid: string,
  onCalls: (calls: CallSessionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'calls';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToCallSession(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onCalls(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCallSession(
  callId: string,
  onCall: (session: CallSessionRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `calls/${callId}`;
  return onSnapshot(
    doc(db, 'calls', callId),
    (snap) => {
      if (!snap.exists()) {
        onCall(null);
        return;
      }
      onCall(mapDocToCallSession(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCallCandidates(
  callId: string,
  onCandidates: (candidates: CallCandidateRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `calls/${callId}/candidates`;
  const q = query(
    collection(db, 'calls', callId, 'candidates'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CallCandidateRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          candidate: String(data.candidate || ''),
          sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
          sdpMLineIndex:
            typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
        };
      });
      onCandidates(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// =====================================================================
// MEEi CREATOR STUDIO — LIVE ROOMS, CHAT, SEAT REQUESTS & REAL-TIME PK
// =====================================================================
export type CreatorStudioMode =
  | 'live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

export interface LiveRoomRecord {
  roomId: string;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  hostPublicId: string;
  title: string;
  category: string;
  mode: CreatorStudioMode;
  status: 'live' | 'ended';
  isPrivate: boolean;
  privateCodeHash?: string;
  viewerCount: number;
  cameraOn: boolean;
  micOn: boolean;
  filterId: string;
  countryCode: string;
  giftPool: number;
  updatedAtMs: number;
}

export interface LiveRoomMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  senderPublicId: string;
  text: string;
  msgType: 'chat' | 'gift' | 'system';
  createdAtMs: number;
}

export interface LiveRoomJoinRequestRecord {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  requestKind: 'guest_live' | 'audio_seat' | 'private_join';
  status: 'pending' | 'approved' | 'rejected';
}

export type PkInviteMode = 'normal_1v1' | 'official_1v1' | 'multi_pk' | 'punishment_pk';
export type PkInviteStatus = 'pending' | 'accepted' | 'declined' | 'ended';

export interface PkInviteRecord {
  inviteId: string;
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  fromPublicId: string;
  toUid: string;
  toName: string;
  toPublicId: string;
  participantUids: string[];
  pkMode: PkInviteMode;
  durationMin: number;
  countryCode?: string;
  scheduledLabel?: string;
  punishmentRule?: string;
  status: PkInviteStatus;
  fromScore: number;
  toScore: number;
  expiresAtMs: number;
  updatedAtMs: number;
}

export function getMeeiPublicId(uidOrSeed?: string | null): string {
  const seed = (uidOrSeed || 'MEEI100001').trim();
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 900000;
  }
  const num = 100000 + Math.abs(hash);
  return `MEEI-${num}`;
}

export async function hashPrivateRoomCode(code5: string): Promise<string> {
  const clean = code5.replace(/\D/g, '').slice(0, 5);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`meei_private_${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `h_${clean}`;
}

function mapDocToLiveRoom(id: string, data: Record<string, unknown>): LiveRoomRecord {
  return {
    roomId: String(data.roomId || id),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'MEEi Creator'),
    hostAvatar: String(data.hostAvatar || ''),
    hostPublicId: String(data.hostPublicId || 'MEEI-100001'),
    title: String(data.title || 'Live Broadcast'),
    category: String(data.category || 'Music'),
    mode: (data.mode as CreatorStudioMode) || 'live',
    status: data.status === 'ended' ? 'ended' : 'live',
    isPrivate: Boolean(data.isPrivate),
    privateCodeHash:
      typeof data.privateCodeHash === 'string' ? data.privateCodeHash : undefined,
    viewerCount: Math.max(0, Math.trunc(Number(data.viewerCount || 1))),
    cameraOn: data.cameraOn !== undefined ? Boolean(data.cameraOn) : true,
    micOn: data.micOn !== undefined ? Boolean(data.micOn) : true,
    filterId: String(data.filterId || 'auto_beauty'),
    countryCode: String(data.countryCode || OWN_COUNTRY_CODE).toUpperCase(),
    giftPool: Math.max(0, Math.trunc(Number(data.giftPool || 0))),
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function startLiveRoomSession(params: {
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  category: string;
  mode: CreatorStudioMode;
  isPrivate: boolean;
  privateCodeHash?: string;
  cameraOn: boolean;
  micOn: boolean;
  filterId: string;
  countryCode?: string;
}): Promise<LiveRoomRecord> {
  const roomId = `live_${params.hostUid.slice(0, 10)}_${Date.now()}`;
  const path = `liveRooms/${roomId}`;
  const hostPublicId = getMeeiPublicId(params.hostUid);
  const nowMs = Math.trunc(Date.now());

  const payload: Record<string, unknown> = {
    roomId,
    hostUid: params.hostUid,
    hostName: (params.hostName.trim() || 'MEEi Creator').slice(0, 80),
    hostAvatar: (params.hostAvatar || '').slice(0, 500),
    hostPublicId,
    title: (params.title.trim() || 'MEEi Live Stage').slice(0, 100),
    category: (params.category.trim() || 'Music').slice(0, 40),
    mode: params.mode,
    status: 'live',
    isPrivate: Boolean(params.isPrivate),
    viewerCount: 1,
    cameraOn: Boolean(params.cameraOn),
    micOn: Boolean(params.micOn),
    filterId: (params.filterId || 'auto_beauty').slice(0, 32),
    countryCode: (params.countryCode || OWN_COUNTRY_CODE).toUpperCase().slice(0, 8),
    giftPool: 0,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.privateCodeHash) {
    payload.privateCodeHash = params.privateCodeHash.slice(0, 80);
  }

  try {
    await setDoc(doc(db, 'liveRooms', roomId), payload);
    return mapDocToLiveRoom(roomId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLiveRoomSession(
  roomId: string,
  patch: Partial<{
    title: string;
    category: string;
    mode: CreatorStudioMode;
    status: 'live' | 'ended';
    isPrivate: boolean;
    privateCodeHash: string;
    viewerCount: number;
    cameraOn: boolean;
    micOn: boolean;
    filterId: string;
    giftPool: number;
  }>
): Promise<void> {
  const path = `liveRooms/${roomId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };

  if (patch.title !== undefined) cleanPatch.title = patch.title.trim().slice(0, 100) || 'Live';
  if (patch.category !== undefined) cleanPatch.category = patch.category.trim().slice(0, 40) || 'Music';
  if (patch.mode !== undefined) cleanPatch.mode = patch.mode;
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.isPrivate !== undefined) cleanPatch.isPrivate = patch.isPrivate;
  if (patch.privateCodeHash !== undefined)
    cleanPatch.privateCodeHash = patch.privateCodeHash.slice(0, 80);
  if (patch.viewerCount !== undefined)
    cleanPatch.viewerCount = Math.max(0, Math.min(1000000, Math.trunc(patch.viewerCount)));
  if (patch.cameraOn !== undefined) cleanPatch.cameraOn = patch.cameraOn;
  if (patch.micOn !== undefined) cleanPatch.micOn = patch.micOn;
  if (patch.filterId !== undefined) cleanPatch.filterId = patch.filterId.slice(0, 32);
  if (patch.giftPool !== undefined)
    cleanPatch.giftPool = Math.max(0, Math.min(100000000, Math.trunc(patch.giftPool)));

  try {
    await updateDoc(doc(db, 'liveRooms', roomId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToPublicLiveRooms(
  onRooms: (rooms: LiveRoomRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'liveRooms';
  const q = query(
    collection(db, path),
    where('isPrivate', '==', false),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const activeCutoff = Date.now() - 12 * 60 * 60 * 1000;
      const rooms = snap.docs
        .map((d) => mapDocToLiveRoom(d.id, d.data() as Record<string, unknown>))
        .filter((r) => r.status === 'live' && r.updatedAtMs >= activeCutoff)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onRooms(rooms);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToLiveRoom(
  roomId: string,
  onRoom: (room: LiveRoomRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}`;
  return onSnapshot(
    doc(db, 'liveRooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(mapDocToLiveRoom(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToLiveRoomMessages(
  roomId: string,
  onMsgs: (msgs: LiveRoomMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}/messages`;
  const q = query(
    collection(db, 'liveRooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LiveRoomMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Viewer'),
          senderPublicId: String(data.senderPublicId || 'MEEI-000000'),
          text: String(data.text || ''),
          msgType:
            data.msgType === 'gift' || data.msgType === 'system'
              ? data.msgType
              : 'chat',
          createdAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMsgs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendLiveRoomMessage(params: {
  roomId: string;
  senderUid: string;
  senderName: string;
  text: string;
  msgType?: 'chat' | 'gift' | 'system';
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 240);
  if (!cleanText) return;
  const msgId = `lm_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `liveRooms/${params.roomId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'liveRooms', params.roomId, 'messages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'MEEi User').slice(0, 80),
      senderPublicId: getMeeiPublicId(params.senderUid),
      text: cleanText,
      msgType: params.msgType || 'chat',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendLiveRoomJoinRequest(params: {
  roomId: string;
  requesterUid: string;
  requesterName: string;
  requestKind: 'guest_live' | 'audio_seat' | 'private_join';
}): Promise<void> {
  const reqId = `req_${params.requesterUid.slice(0, 12)}_${params.requestKind}`;
  const path = `liveRooms/${params.roomId}/requests/${reqId}`;
  try {
    await setDoc(doc(db, 'liveRooms', params.roomId, 'requests', reqId), {
      requesterUid: params.requesterUid,
      requesterName: (params.requesterName.trim() || 'MEEi User').slice(0, 80),
      requesterPublicId: getMeeiPublicId(params.requesterUid),
      requestKind: params.requestKind,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToLiveRoomJoinRequests(
  roomId: string,
  onReqs: (reqs: LiveRoomJoinRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}/requests`;
  const q = query(collection(db, 'liveRooms', roomId, 'requests'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: LiveRoomJoinRequestRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          requesterUid: String(data.requesterUid || ''),
          requesterName: String(data.requesterName || 'Guest'),
          requesterPublicId: String(data.requesterPublicId || 'MEEI-000000'),
          requestKind:
            data.requestKind === 'audio_seat' || data.requestKind === 'private_join'
              ? data.requestKind
              : 'guest_live',
          status:
            data.status === 'approved' || data.status === 'rejected'
              ? data.status
              : 'pending',
        };
      });
      onReqs(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function respondLiveRoomJoinRequest(params: {
  roomId: string;
  requestId: string;
  status: 'approved' | 'rejected';
}): Promise<void> {
  const path = `liveRooms/${params.roomId}/requests/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', params.roomId, 'requests', params.requestId), {
      status: params.status,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToPkInvite(id: string, data: Record<string, unknown>): PkInviteRecord {
  const ts = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    inviteId: String(data.inviteId || id),
    fromUid: String(data.fromUid || ''),
    fromName: String(data.fromName || 'Creator'),
    fromAvatar: String(data.fromAvatar || ''),
    fromPublicId: String(data.fromPublicId || 'MEEI-100001'),
    toUid: String(data.toUid || ''),
    toName: String(data.toName || 'Creator'),
    toPublicId: String(data.toPublicId || 'MEEI-100002'),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((u) => String(u))
      : [],
    pkMode: (data.pkMode as PkInviteMode) || 'normal_1v1',
    durationMin: Math.max(1, Math.trunc(Number(data.durationMin || 5))),
    countryCode: typeof data.countryCode === 'string' ? data.countryCode : undefined,
    scheduledLabel:
      typeof data.scheduledLabel === 'string' ? data.scheduledLabel : undefined,
    punishmentRule:
      typeof data.punishmentRule === 'string' ? data.punishmentRule : undefined,
    status: (data.status as PkInviteStatus) || 'pending',
    fromScore: Math.max(0, Math.trunc(Number(data.fromScore || 0))),
    toScore: Math.max(0, Math.trunc(Number(data.toScore || 0))),
    expiresAtMs: Math.trunc(Number(data.expiresAtMs || Date.now())),
    updatedAtMs:
      ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
  };
}

export async function sendPkInvite(params: {
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toName: string;
  toPublicId?: string;
  pkMode: PkInviteMode;
  durationMin: number;
  expirySec: number;
  countryCode?: string;
  scheduledLabel?: string;
  punishmentRule?: string;
}): Promise<PkInviteRecord> {
  const inviteId = `pk_${params.fromUid.slice(0, 8)}_${Date.now()}`;
  const path = `pkInvites/${inviteId}`;
  const fromPublicId = getMeeiPublicId(params.fromUid);
  const toPublicId = params.toPublicId || getMeeiPublicId(params.toUid);
  const expiresAtMs = Math.trunc(Date.now() + params.expirySec * 1000);

  const payload: Record<string, unknown> = {
    inviteId,
    fromUid: params.fromUid,
    fromName: (params.fromName.trim() || 'Creator').slice(0, 80),
    fromAvatar: (params.fromAvatar || '').slice(0, 500),
    fromPublicId,
    toUid: params.toUid,
    toName: (params.toName.trim() || 'Creator').slice(0, 80),
    toPublicId: toPublicId.slice(0, 32),
    participantUids: [params.fromUid, params.toUid],
    pkMode: params.pkMode,
    durationMin: Math.max(1, Math.min(120, Math.trunc(params.durationMin))),
    status: 'pending',
    fromScore: 0,
    toScore: 0,
    expiresAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.countryCode) payload.countryCode = params.countryCode.slice(0, 12);
  if (params.scheduledLabel) payload.scheduledLabel = params.scheduledLabel.slice(0, 64);
  if (params.punishmentRule) payload.punishmentRule = params.punishmentRule.slice(0, 200);

  try {
    await setDoc(doc(db, 'pkInvites', inviteId), payload);
    return mapDocToPkInvite(inviteId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserPkInvites(
  uid: string,
  onInvites: (invites: PkInviteRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'pkInvites';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToPkInvite(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onInvites(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function respondPkInvite(params: {
  inviteId: string;
  status: 'accepted' | 'declined' | 'ended';
  durationMin?: number;
}): Promise<void> {
  const path = `pkInvites/${params.inviteId}`;
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.status === 'accepted' && params.durationMin) {
    patch.expiresAtMs = Math.trunc(Date.now() + params.durationMin * 60 * 1000);
  }
  try {
    await updateDoc(doc(db, 'pkInvites', params.inviteId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function boostPkInviteScore(params: {
  inviteId: string;
  fromScore: number;
  toScore: number;
}): Promise<void> {
  const path = `pkInvites/${params.inviteId}`;
  try {
    await updateDoc(doc(db, 'pkInvites', params.inviteId), {
      fromScore: Math.max(0, Math.trunc(params.fromScore)),
      toScore: Math.max(0, Math.trunc(params.toScore)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SvipCountryOption {
  code: string;
  label: string;
  flag: string;
  isHomeCountry?: boolean;
}

export const OWN_COUNTRY_CODE = 'IN';

export const SVIP_COUNTRY_OPTIONS: SvipCountryOption[] = [
  { code: 'IN', label: 'India (Own Country Only)', flag: '🇮🇳', isHomeCountry: true },
];

export const DAILY_FREE_VIP_VIDEO_SECONDS = 600; // 10 minutes per day
export const EXTRA_VIDEO_PACK_INR = 100; // ₹100
export const EXTRA_VIDEO_PACK_SECONDS = 1200; // 20 minutes

export interface VipMemberPerksRecord {
  uid: string;
  customMeeiId: string;
  countryCode: string;
  idChangeMonthKey: string;
  idChangesUsedThisMonth: number;
  videoCallDayKey: string;
  dailyVideoSecondsUsedToday: number;
  extraVideoSecondsBalance: number;
  totalTopUpInr: number;
  svipPoints?: number;
  svipTier?: number;
  mysteryAlias?: string;
  activePrivileges?: string[];
}

export function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export function getCurrentDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultVipPerks(uid: string): VipMemberPerksRecord {
  return {
    uid,
    customMeeiId: getMeeiPublicId(uid),
    countryCode: 'IN',
    idChangeMonthKey: getCurrentMonthKey(),
    idChangesUsedThisMonth: 0,
    videoCallDayKey: getCurrentDayKey(),
    dailyVideoSecondsUsedToday: 0,
    extraVideoSecondsBalance: 0,
    totalTopUpInr: 0,
    svipPoints: 124500,
    svipTier: 6,
    mysteryAlias: 'Shadow Sovereign #07',
    activePrivileges: [
      'mystery_man',
      'invisible_visitor',
      'mystery_gifter',
      'reset_id',
      'unban_b_class',
      'unban_a_class',
      'golden_entry_ride',
      'custom_nameplate',
      'anti_kick_mute_shield',
    ],
  };
}

function mapDocToVipPerks(uid: string, data: Record<string, unknown>): VipMemberPerksRecord {
  const curMonth = getCurrentMonthKey();
  const curDay = getCurrentDayKey();
  const savedMonth = String(data.idChangeMonthKey || curMonth);
  const savedDay = String(data.videoCallDayKey || curDay);

  return {
    uid: String(data.uid || uid),
    customMeeiId: String(data.customMeeiId || getMeeiPublicId(uid)),
    countryCode: String(data.countryCode || 'IN'),
    idChangeMonthKey: curMonth,
    idChangesUsedThisMonth:
      savedMonth === curMonth
        ? Math.max(0, Math.min(2, Math.trunc(Number(data.idChangesUsedThisMonth || 0))))
        : 0,
    videoCallDayKey: curDay,
    dailyVideoSecondsUsedToday:
      savedDay === curDay
        ? Math.max(
            0,
            Math.min(
              DAILY_FREE_VIP_VIDEO_SECONDS,
              Math.trunc(Number(data.dailyVideoSecondsUsedToday || 0))
            )
          )
        : 0,
    extraVideoSecondsBalance: Math.max(
      0,
      Math.trunc(Number(data.extraVideoSecondsBalance || 0))
    ),
    totalTopUpInr: Math.max(0, Math.trunc(Number(data.totalTopUpInr || 0))),
    svipPoints:
      typeof data.svipPoints === 'number'
        ? Math.max(0, Math.trunc(data.svipPoints))
        : 124500,
    svipTier:
      typeof data.svipTier === 'number'
        ? Math.max(1, Math.min(7, Math.trunc(data.svipTier)))
        : 6,
    mysteryAlias:
      typeof data.mysteryAlias === 'string' && data.mysteryAlias.trim()
        ? data.mysteryAlias
        : 'Shadow Sovereign #07',
    activePrivileges: Array.isArray(data.activePrivileges)
      ? data.activePrivileges.map(String).slice(0, 16)
      : [
          'mystery_man',
          'invisible_visitor',
          'mystery_gifter',
          'reset_id',
          'unban_b_class',
          'unban_a_class',
          'golden_entry_ride',
          'custom_nameplate',
          'anti_kick_mute_shield',
        ],
  };
}

export function subscribeToVipPerks(
  uid: string,
  onPerks: (perks: VipMemberPerksRecord) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `vipPerks/${uid}`;
  return onSnapshot(
    doc(db, 'vipPerks', uid),
    (snap) => {
      if (!snap.exists()) {
        onPerks(createDefaultVipPerks(uid));
        return;
      }
      onPerks(mapDocToVipPerks(uid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function ensureVipPerksDoc(uid: string): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${uid}`;
  const ref = doc(db, 'vipPerks', uid);
  try {
    const snap = await getDocFromServer(ref).catch(() => null);
    if (snap && snap.exists()) {
      return mapDocToVipPerks(uid, snap.data() as Record<string, unknown>);
    }
    const defaults = createDefaultVipPerks(uid);
    await setDoc(ref, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function changeSvipUserId(params: {
  uid: string;
  countryCode: string;
  customSlug: string;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const requestedCountry =
    params.countryCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) ||
    OWN_COUNTRY_CODE;
  const cleanSlug = params.customSlug
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);

  if (cleanSlug.length < 3) {
    throw new Error('User ID must be at least 3 letters or numbers');
  }

  const curMonth = getCurrentMonthKey();
  const curDay = getCurrentDayKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const ownCountry = (base.countryCode || OWN_COUNTRY_CODE).toUpperCase();
      if (requestedCountry !== ownCountry) {
        throw new Error('VIP privilege allows own country User IDs only');
      }

      const formattedId = `${ownCountry}-${cleanSlug}`.slice(0, 24);
      const used = base.idChangeMonthKey === curMonth ? base.idChangesUsedThisMonth : 0;
      if (used >= 2) {
        throw new Error('Monthly limit reached (2/2 VIP User ID changes used this month)');
      }

      const nextRecord: VipMemberPerksRecord = {
        ...base,
        uid: params.uid,
        customMeeiId: formattedId,
        countryCode: ownCountry,
        idChangeMonthKey: curMonth,
        idChangesUsedThisMonth: used + 1,
        videoCallDayKey: curDay,
      };

      if (snap.exists()) {
        tx.update(ref, {
          customMeeiId: nextRecord.customMeeiId,
          countryCode: nextRecord.countryCode,
          idChangeMonthKey: nextRecord.idChangeMonthKey,
          idChangesUsedThisMonth: nextRecord.idChangesUsedThisMonth,
          videoCallDayKey: nextRecord.videoCallDayKey,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Monthly limit') ||
        error.message.includes('User ID must') ||
        error.message.includes('own country'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function consumeVipVideoCallSeconds(params: {
  uid: string;
  secondsUsed: number;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const delta = Math.max(1, Math.trunc(params.secondsUsed));
  const curDay = getCurrentDayKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const dailyUsed = base.videoCallDayKey === curDay ? base.dailyVideoSecondsUsedToday : 0;
      const dailyRemaining = Math.max(0, DAILY_FREE_VIP_VIDEO_SECONDS - dailyUsed);
      const fromDaily = Math.min(dailyRemaining, delta);
      const overflow = delta - fromDaily;
      const fromExtra = Math.min(base.extraVideoSecondsBalance, overflow);

      const nextDailyUsed = dailyUsed + fromDaily;
      const nextExtra = Math.max(0, base.extraVideoSecondsBalance - fromExtra);

      const nextRecord: VipMemberPerksRecord = {
        ...base,
        videoCallDayKey: curDay,
        dailyVideoSecondsUsedToday: nextDailyUsed,
        extraVideoSecondsBalance: nextExtra,
      };

      if (snap.exists()) {
        tx.update(ref, {
          videoCallDayKey: curDay,
          dailyVideoSecondsUsedToday: nextDailyUsed,
          extraVideoSecondsBalance: nextExtra,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function buyExtraVideoMinutesPack(params: {
  uid: string;
  packs?: number;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const packCount = Math.max(1, Math.min(10, Math.trunc(params.packs || 1)));
  const addedSeconds = packCount * EXTRA_VIDEO_PACK_SECONDS;
  const addedInr = packCount * EXTRA_VIDEO_PACK_INR;
  const curDay = getCurrentDayKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const nextExtra = Math.min(360000, base.extraVideoSecondsBalance + addedSeconds);
      const nextTotalInr = Math.min(1000000, base.totalTopUpInr + addedInr);
      const nextRecord: VipMemberPerksRecord = {
        ...base,
        videoCallDayKey: curDay,
        extraVideoSecondsBalance: nextExtra,
        totalTopUpInr: nextTotalInr,
      };

      if (snap.exists()) {
        tx.update(ref, {
          videoCallDayKey: curDay,
          extraVideoSecondsBalance: nextExtra,
          totalTopUpInr: nextTotalInr,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// FOLLOW GRAPH & MEEi SYSTEM NOTIFICATION SERVICE
// =====================================================================
export function subscribeToUserFollows(
  uid: string,
  onFollowed: (followedUids: string[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `userFollows/${uid}`;
  return onSnapshot(
    doc(db, 'userFollows', uid),
    (snap) => {
      if (!snap.exists()) {
        onFollowed([]);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const list = Array.isArray(data.followedUids)
        ? data.followedUids.map((x) => String(x)).filter(Boolean)
        : [];
      onFollowed(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function toggleFollowTarget(params: {
  uid: string;
  targetUid: string;
  follow: boolean;
}): Promise<string[]> {
  const path = `userFollows/${params.uid}`;
  const ref = doc(db, 'userFollows', params.uid);
  const cleanTarget = params.targetUid.trim().slice(0, 128);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existingList =
        snap.exists() && Array.isArray(snap.data().followedUids)
          ? (snap.data().followedUids as unknown[]).map((x) => String(x))
          : [];
      let nextList = existingList;
      if (params.follow && !existingList.includes(cleanTarget)) {
        nextList = [...existingList, cleanTarget].slice(0, 200);
      } else if (!params.follow) {
        nextList = existingList.filter((id) => id !== cleanTarget);
      }

      if (snap.exists()) {
        tx.update(ref, {
          followedUids: nextList,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          uid: params.uid,
          followedUids: nextList,
          updatedAt: serverTimestamp(),
        });
      }
      return nextList;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SystemNotificationCategory =
  | 'service'
  | 'vip'
  | 'id_change'
  | 'video_pack'
  | 'pk'
  | 'live'
  | 'message_route'
  | 'ad_promotion'
  | 'opening_ad'
  | 'svip_action'
  | 'sa_credit'
  | 'sa_moderation';

export interface SystemNotificationRecord {
  notifId: string;
  recipientUid: string;
  category: SystemNotificationCategory;
  title: string;
  body: string;
  read: boolean;
  createdAtMs: number;
}

export async function createSystemNotification(params: {
  recipientUid: string;
  category: SystemNotificationCategory;
  title: string;
  body: string;
}): Promise<SystemNotificationRecord> {
  const notifId = `sys_${params.recipientUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `systemNotifications/${notifId}`;
  const createdAtMs = Date.now();
  const payload = {
    notifId,
    recipientUid: params.recipientUid,
    category: params.category,
    title: (params.title.trim() || 'MEEi System Notice').slice(0, 100),
    body: (params.body.trim() || 'Update from MEEi Official Service.').slice(0, 320),
    read: false,
    createdAtMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'systemNotifications', notifId), payload);
    return {
      notifId,
      recipientUid: params.recipientUid,
      category: params.category,
      title: payload.title,
      body: payload.body,
      read: false,
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToSystemNotifications(
  uid: string,
  onNotifs: (notifs: SystemNotificationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'systemNotifications';
  const q = query(
    collection(db, path),
    where('recipientUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SystemNotificationRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            notifId: String(data.notifId || d.id),
            recipientUid: String(data.recipientUid || uid),
            category: (data.category as SystemNotificationCategory) || 'service',
            title: String(data.title || 'MEEi System'),
            body: String(data.body || ''),
            read: Boolean(data.read),
            createdAtMs: Number(data.createdAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onNotifs(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function markSystemNotificationRead(notifId: string): Promise<void> {
  const path = `systemNotifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'systemNotifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// ADMIN CONTROL, GOLDEN EVENT BANNER & PAID POST PROMOTIONS
// =============================================================================

export const ADMIN_EMAIL = 'ashiamdutta1@gmail.com';
export const DEFAULT_PROFILE_PRIVILEGE_ID = 'creator_profile';

export function isMeeiAdminUser(user?: User | null): boolean {
  if (!user) return false;
  return (user.email || '').toLowerCase() === ADMIN_EMAIL && Boolean(user.emailVerified);
}

export interface AdminBannerConfigRecord {
  bannerId: string;
  presetKey: string;
  tag: string;
  title: string;
  scheduleText: string;
  imageUrl?: string;
  active: boolean;
  updatedByEmail: string;
  updatedAtMs: number;
}

export const DEFAULT_ADMIN_BANNER: AdminBannerConfigRecord = {
  bannerId: 'eventBanner',
  presetKey: 'star_creator',
  tag: 'GLOBAL GALA',
  title: 'Golden Star Creator Awards',
  scheduleText: 'TONIGHT · 20:00 UTC · 500K COINS',
  imageUrl: '/src/assets/images/creator_hero_banner_1796811089979.jpg',
  active: true,
  updatedByEmail: ADMIN_EMAIL,
  updatedAtMs: 0,
};

export function subscribeToAdminBanner(
  onBanner: (banner: AdminBannerConfigRecord) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'liveConfig/eventBanner';
  return onSnapshot(
    doc(db, 'liveConfig', 'eventBanner'),
    (snap) => {
      if (!snap.exists()) {
        onBanner(DEFAULT_ADMIN_BANNER);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onBanner({
        bannerId: 'eventBanner',
        presetKey: String(data.presetKey || 'star_creator'),
        tag: String(data.tag || 'GLOBAL GALA'),
        title: String(data.title || 'Golden Star Creator Awards'),
        scheduleText: String(data.scheduleText || 'TONIGHT · 20:00 UTC · 500K COINS'),
        imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : DEFAULT_ADMIN_BANNER.imageUrl,
        active: data.active !== undefined ? Boolean(data.active) : true,
        updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
        updatedAtMs: Number(data.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveAdminBannerByAdmin(
  user: User,
  input: {
    presetKey: string;
    tag: string;
    title: string;
    scheduleText: string;
    imageUrl?: string;
    active: boolean;
  }
): Promise<void> {
  if (!isMeeiAdminUser(user)) {
    throw new Error('Only verified MEEi Admin can update the event banner.');
  }
  const path = 'liveConfig/eventBanner';
  const payload: Record<string, unknown> = {
    bannerId: 'eventBanner',
    presetKey: (input.presetKey || 'custom').slice(0, 40),
    tag: (input.tag.trim() || 'GLOBAL GALA').slice(0, 40),
    title: (input.title.trim() || 'Golden Star Creator Awards').slice(0, 100),
    scheduleText: (input.scheduleText.trim() || 'LIVE TONIGHT').slice(0, 80),
    active: Boolean(input.active),
    updatedByEmail: user.email || ADMIN_EMAIL,
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };
  if (input.imageUrl && input.imageUrl.trim()) {
    payload.imageUrl = input.imageUrl.trim().slice(0, 500);
  }
  try {
    await setDoc(doc(db, 'liveConfig', 'eventBanner'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ProfilePrivilegeRecord {
  targetUid: string;
  verified: boolean;
  goldenBadgeEnabled: boolean;
  subscriptionEnabled: boolean;
  subscriptionLabel: string;
  subscriptionMonthlyPrice: number;
  updatedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToProfilePrivileges(
  targetUid: string,
  onPrivilege: (privilege: ProfilePrivilegeRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = (targetUid || DEFAULT_PROFILE_PRIVILEGE_ID).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `profilePrivileges/${safeUid}`;
  return onSnapshot(
    doc(db, 'profilePrivileges', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onPrivilege(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onPrivilege({
        targetUid: safeUid,
        verified: Boolean(data.verified),
        goldenBadgeEnabled: Boolean(data.goldenBadgeEnabled),
        subscriptionEnabled: Boolean(data.subscriptionEnabled),
        subscriptionLabel: String(data.subscriptionLabel || 'Golden VIP'),
        subscriptionMonthlyPrice: Number(data.subscriptionMonthlyPrice || 9.99),
        updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
        updatedAtMs: Number(data.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveProfilePrivilegesByAdmin(
  adminUser: User,
  targetUid: string,
  input: {
    verified: boolean;
    goldenBadgeEnabled: boolean;
    subscriptionEnabled: boolean;
    subscriptionLabel: string;
    subscriptionMonthlyPrice: number;
  }
): Promise<void> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi Admin can modify verify ticks, VIP prices, or Golden Badges.');
  }
  const safeUid = (targetUid || DEFAULT_PROFILE_PRIVILEGE_ID).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `profilePrivileges/${safeUid}`;
  const price = Math.max(1, Math.min(999, Number(input.subscriptionMonthlyPrice) || 9.99));
  const payload = {
    targetUid: safeUid,
    verified: Boolean(input.verified),
    goldenBadgeEnabled: Boolean(input.goldenBadgeEnabled),
    subscriptionEnabled: Boolean(input.subscriptionEnabled),
    subscriptionLabel: (input.subscriptionLabel.trim() || 'Golden VIP').slice(0, 40),
    subscriptionMonthlyPrice: Math.round(price * 100) / 100,
    updatedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'profilePrivileges', safeUid), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type AdScopeType = 'own_country' | 'specific_cities' | 'global';
export type AdPromotionStatus = 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';
export type AdPostMediaType = 'reel' | 'long_video' | 'post';

export interface AdPromotionRecord {
  promoId: string;
  ownerUid: string;
  ownerName: string;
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
  paymentStatus: 'paid';
  paymentRef: string;
  status: AdPromotionStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToAdPromotion(id: string, data: Record<string, unknown>): AdPromotionRecord {
  const rawScope = String(data.scopeType || 'own_country');
  const scopeType: AdScopeType =
    rawScope === 'specific_cities' || rawScope === 'global' ? rawScope : 'own_country';
  const rawMedia = String(data.postMediaType || 'post');
  const postMediaType: AdPostMediaType =
    rawMedia === 'reel' || rawMedia === 'long_video' ? rawMedia : 'post';
  const rawStatus = String(data.status || 'PENDING_ADMIN_APPROVAL');
  const status: AdPromotionStatus =
    rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING_ADMIN_APPROVAL';

  return {
    promoId: String(data.promoId || id),
    ownerUid: String(data.ownerUid || ''),
    ownerName: String(data.ownerName || 'MEEi Creator'),
    postId: String(data.postId || ''),
    postTitle: String(data.postTitle || 'Promoted Post'),
    postMediaType,
    postThumbnail: typeof data.postThumbnail === 'string' ? data.postThumbnail : undefined,
    scopeType,
    countries: Array.isArray(data.countries) ? data.countries.map(String) : ['India'],
    cities: Array.isArray(data.cities) ? data.cities.map(String) : [],
    ageMin: Math.max(13, Math.trunc(Number(data.ageMin || 18))),
    ageMax: Math.min(99, Math.trunc(Number(data.ageMax || 45))),
    genders: Array.isArray(data.genders) ? data.genders.map(String) : ['All'],
    startAtIso: String(data.startAtIso || ''),
    endAtIso: String(data.endAtIso || ''),
    budgetInr: Math.max(99, Number(data.budgetInr || 499)),
    estimatedReach: Math.max(100, Math.trunc(Number(data.estimatedReach || 5000))),
    paymentStatus: 'paid',
    paymentRef: String(data.paymentRef || 'PAY-MEEI'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function submitAdPromotion(params: {
  ownerUid: string;
  ownerName: string;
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
}): Promise<AdPromotionRecord> {
  const promoId = `ad_${params.ownerUid.slice(0, 8)}_${Date.now()}`;
  const path = `adPromotions/${promoId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanCountries = (params.countries.length > 0 ? params.countries : ['India'])
    .map((c) => c.trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 30);
  const cleanCities = params.cities
    .map((c) => c.trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 40);
  const cleanGenders = (params.genders.length > 0 ? params.genders : ['All'])
    .map((g) => g.trim().slice(0, 20))
    .filter(Boolean)
    .slice(0, 5);
  const ageMin = Math.max(13, Math.min(80, Math.trunc(params.ageMin || 18)));
  const ageMax = Math.max(ageMin, Math.min(99, Math.trunc(params.ageMax || 45)));
  const budgetInr = Math.max(99, Math.min(500000, Math.round(Number(params.budgetInr) || 499)));
  const estimatedReach = Math.max(500, Math.min(50000000, Math.trunc(params.estimatedReach || 5000)));
  const paymentRef = `MEEI_AD_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const payload: Record<string, unknown> = {
    promoId,
    ownerUid: params.ownerUid,
    ownerName: (params.ownerName.trim() || 'MEEi Creator').slice(0, 80),
    postId: (params.postId || 'post_1').slice(0, 128),
    postTitle: (params.postTitle.trim() || 'MEEi Promoted Post').slice(0, 140),
    postMediaType: params.postMediaType,
    scopeType: params.scopeType,
    countries: cleanCountries,
    cities: cleanCities,
    ageMin,
    ageMax,
    genders: cleanGenders,
    startAtIso: (params.startAtIso || new Date().toISOString()).slice(0, 40),
    endAtIso: (params.endAtIso || new Date(Date.now() + 86400000 * 3).toISOString()).slice(0, 40),
    budgetInr,
    estimatedReach,
    paymentStatus: 'paid',
    paymentRef,
    status: 'PENDING_ADMIN_APPROVAL',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.postThumbnail && params.postThumbnail.trim() && !params.postThumbnail.startsWith('data:')) {
    payload.postThumbnail = params.postThumbnail.trim().slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'adPromotions', promoId), payload);
    return mapDocToAdPromotion(promoId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserAdPromotions(
  uid: string,
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'adPromotions';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToApprovedAdPromotions(
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'adPromotions';
  const q = query(collection(db, path), where('status', '==', 'APPROVED'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllAdPromotionsForAdmin(
  adminUser: User | null | undefined,
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onAds([]);
    return () => {};
  }
  const path = 'adPromotions';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewAdPromotionByAdmin(params: {
  adminUser: User;
  promo: AdPromotionRecord;
  decision: 'APPROVED' | 'REJECTED';
  adminNote?: string;
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi Admin can approve or reject paid post promotions.');
  }
  const path = `adPromotions/${params.promo.promoId}`;
  const note = (params.adminNote || '').trim().slice(0, 240);
  const nowMs = Math.trunc(Date.now());

  try {
    await updateDoc(doc(db, 'adPromotions', params.promo.promoId), {
      status: params.decision,
      adminNote: note || (params.decision === 'APPROVED' ? 'Approved for MEEi Ad Delivery' : 'Needs policy adjustment'),
      reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // Send system notification to post owner
  try {
    await createSystemNotification({
      recipientUid: params.promo.ownerUid,
      category: 'ad_promotion',
      title:
        params.decision === 'APPROVED'
          ? 'Ad Boost Approved & Live'
          : 'Ad Boost Needs Review',
      body:
        params.decision === 'APPROVED'
          ? `Your promoted post "${params.promo.postTitle}" (₹${params.promo.budgetInr}) was approved by MEEi Admin and is now delivering to ${params.promo.countries.join(', ')}.`
          : `Your promoted post "${params.promo.postTitle}" was declined by MEEi Admin.${note ? ` Reason: ${note}` : ''}`,
    });
  } catch {
    // Non-blocking notification failure
  }
}

// =============================================================================
// APP OPENING ADS, SHARED GIFT BOX, SVIP ACTIONS & SA MASTER ADMIN CONTROLS
// =============================================================================

export type OpeningAdScopeType = 'own_country' | 'countries' | 'global';
export type OpeningAdStatus = 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';

export interface OpeningAdRecord {
  adId: string;
  ownerUid: string;
  ownerName: string;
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
  paymentStatus: 'paid';
  paymentRef: string;
  status: OpeningAdStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToOpeningAd(id: string, data: Record<string, unknown>): OpeningAdRecord {
  const rawScope = String(data.scopeType || 'own_country');
  const scopeType: OpeningAdScopeType =
    rawScope === 'countries' || rawScope === 'global' ? rawScope : 'own_country';
  const rawStatus = String(data.status || 'PENDING_ADMIN_APPROVAL');
  const status: OpeningAdStatus =
    rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING_ADMIN_APPROVAL';
  return {
    adId: String(data.adId || id),
    ownerUid: String(data.ownerUid || ''),
    ownerName: String(data.ownerName || 'MEEi Advertiser'),
    title: String(data.title || 'MEEi Opening Ad'),
    mediaKind: data.mediaKind === 'video' ? 'video' : 'photo',
    mediaFileName: String(data.mediaFileName || 'opening-ad.jpg'),
    mediaSizeBytes: Math.max(1, Number(data.mediaSizeBytes || 0)),
    mediaDurationSec: Math.max(0, Number(data.mediaDurationSec || 0)),
    mediaKey: String(data.mediaKey || id),
    previewDataUrl: typeof data.previewDataUrl === 'string' ? data.previewDataUrl : undefined,
    scopeType,
    countries: Array.isArray(data.countries) ? data.countries.map(String) : ['IN'],
    budgetInr: Math.max(199, Number(data.budgetInr || 999)),
    paymentStatus: 'paid',
    paymentRef: String(data.paymentRef || 'MEEI_OPEN'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function submitOpeningAd(params: {
  ownerUid: string;
  ownerName: string;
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
}): Promise<OpeningAdRecord> {
  const adId = `opad_${params.ownerUid.slice(0, 8)}_${Date.now()}`;
  const path = `openingAds/${adId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanCountries = (params.countries.length > 0 ? params.countries : ['IN'])
    .map((c) => c.trim().toUpperCase().slice(0, 12))
    .filter(Boolean)
    .slice(0, 198);
  const paymentRef = `MEEI_OPAD_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const payload: Record<string, unknown> = {
    adId,
    ownerUid: params.ownerUid,
    ownerName: (params.ownerName.trim() || 'MEEi Advertiser').slice(0, 80),
    title: (params.title.trim() || 'MEEi Opening Banner Ad').slice(0, 120),
    mediaKind: params.mediaKind,
    mediaFileName: (params.mediaFileName || 'banner.jpg').slice(0, 140),
    mediaSizeBytes: Math.min(5242880, Math.max(1, Math.trunc(params.mediaSizeBytes))),
    mediaDurationSec: Math.min(10, Math.max(0, Number(params.mediaDurationSec || 0))),
    mediaKey: params.mediaKey.slice(0, 140),
    scopeType: params.scopeType,
    countries: cleanCountries,
    budgetInr: Math.max(199, Math.min(500000, Math.round(params.budgetInr || 999))),
    paymentStatus: 'paid',
    paymentRef,
    status: 'PENDING_ADMIN_APPROVAL',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.previewDataUrl && params.previewDataUrl.length <= 440000) {
    payload.previewDataUrl = params.previewDataUrl;
  }

  try {
    await setDoc(doc(db, 'openingAds', adId), payload);
    return mapDocToOpeningAd(adId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserOpeningAds(
  uid: string,
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'openingAds';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToApprovedOpeningAds(
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'openingAds';
  const q = query(collection(db, path), where('status', '==', 'APPROVED'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllOpeningAdsForAdmin(
  adminUser: User | null | undefined,
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onAds([]);
    return () => {};
  }
  const path = 'openingAds';
  const q = query(collection(db, path), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewOpeningAdByAdmin(params: {
  adminUser: User;
  ad: OpeningAdRecord;
  decision: 'APPROVED' | 'REJECTED';
  adminNote?: string;
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can review App Opening Ads.');
  }
  const path = `openingAds/${params.ad.adId}`;
  const note = (params.adminNote || '').trim().slice(0, 240);
  const nowMs = Math.trunc(Date.now());
  try {
    await updateDoc(doc(db, 'openingAds', params.ad.adId), {
      status: params.decision,
      adminNote: note || (params.decision === 'APPROVED' ? 'Approved for App Opening Screen' : 'Rejected by SA Admin'),
      reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  try {
    await createSystemNotification({
      recipientUid: params.ad.ownerUid,
      category: 'opening_ad',
      title: params.decision === 'APPROVED' ? 'Opening Ad Approved!' : 'Opening Ad Rejected',
      body:
        params.decision === 'APPROVED'
          ? `Your App Opening Ad "${params.ad.title}" is now live across ${params.ad.countries.join(', ')}.`
          : `Your App Opening Ad "${params.ad.title}" was declined.${note ? ` Note: ${note}` : ''}`,
    });
  } catch {
    // Non-blocking
  }
}

// ---------- SHARED GIFT BOX (Admin Panel -> Live House + Creator Live Studio) ----------
export type SharedGiftCategory = 'Event' | 'Hot' | 'Lucky' | 'SVIP' | 'Customized' | 'Free';

export interface SharedGiftRecord {
  giftId: string;
  name: string;
  emoji: string;
  artType: string;
  category: SharedGiftCategory;
  price: number;
  xp: string;
  badge?: string;
  badgeType?: 'music' | 'effect' | 'r' | 'svip' | 'lv';
  owner?: string;
  enabled: boolean;
  addedByEmail: string;
  updatedAtMs: number;
}

function mapDocToSharedGift(id: string, data: Record<string, unknown>): SharedGiftRecord {
  const cat = String(data.category || 'Event') as SharedGiftCategory;
  const validCat: SharedGiftCategory = ['Event', 'Hot', 'Lucky', 'SVIP', 'Customized', 'Free'].includes(cat)
    ? cat
    : 'Event';
  const rawBadgeType = String(data.badgeType || 'effect');
  const badgeType =
    rawBadgeType === 'music' || rawBadgeType === 'r' || rawBadgeType === 'svip' || rawBadgeType === 'lv'
      ? rawBadgeType
      : 'effect';
  return {
    giftId: String(data.giftId || id),
    name: String(data.name || 'Golden Gift'),
    emoji: String(data.emoji || '🎁'),
    artType: String(data.artType || 'crown'),
    category: validCat,
    price: Math.max(0, Number(data.price || 0)),
    xp: String(data.xp || '1000XP'),
    badge: typeof data.badge === 'string' ? data.badge : undefined,
    badgeType,
    owner: typeof data.owner === 'string' ? data.owner : undefined,
    enabled: data.enabled !== false,
    addedByEmail: String(data.addedByEmail || ADMIN_EMAIL),
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export function subscribeToSharedGiftCatalog(
  onGifts: (gifts: SharedGiftRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'giftCatalog';
  const q = query(collection(db, path), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      onGifts(
        snap.docs
          .map((d) => mapDocToSharedGift(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSharedGiftByAdmin(
  adminUser: User,
  input: {
    giftId?: string;
    name: string;
    emoji: string;
    artType: string;
    category: SharedGiftCategory;
    price: number;
    xp?: string;
    badge?: string;
    badgeType?: 'music' | 'effect' | 'r' | 'svip' | 'lv';
    owner?: string;
    enabled?: boolean;
  }
): Promise<SharedGiftRecord> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can add or update gifts in the Shared Gift Box.');
  }
  const giftId = (input.giftId || `gift_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const path = `giftCatalog/${giftId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanPrice = Math.max(0, Math.min(500000, Math.round(Number(input.price) || 0)));
  const xpText = (input.xp?.trim() || `${Math.max(10, cleanPrice * 10)}XP`).slice(0, 32);

  const payload: Record<string, unknown> = {
    giftId,
    name: (input.name.trim() || 'Royal Gift').slice(0, 60),
    emoji: (input.emoji.trim() || '🎁').slice(0, 16),
    artType: (input.artType.trim() || 'crown').slice(0, 24),
    category: input.category,
    price: cleanPrice,
    xp: xpText,
    badge: (input.badge?.trim() || (cleanPrice === 0 ? 'FREE' : '✨')).slice(0, 24),
    badgeType: input.badgeType || (input.category === 'SVIP' ? 'svip' : input.category === 'Lucky' ? 'r' : 'effect'),
    enabled: input.enabled !== false,
    addedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.owner && input.owner.trim()) {
    payload.owner = input.owner.trim().slice(0, 60);
  }

  try {
    await setDoc(doc(db, 'giftCatalog', giftId), payload);
    return mapDocToSharedGift(giftId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSharedGiftByAdmin(adminUser: User, giftId: string): Promise<void> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can delete gifts.');
  }
  const path = `giftCatalog/${giftId}`;
  try {
    await deleteDoc(doc(db, 'giftCatalog', giftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- SVIP PANEL & ADMIN APPROVAL / REFUND QUEUE ----------
export type SvipActionKind = 'APPLY_PRIVILEGE' | 'ID_BAN' | 'ID_UNBAN';
export type SvipActionStatus = 'PENDING_ADMIN' | 'APPROVED' | 'REJECTED_REFUNDED';

export interface SvipActionRequestRecord {
  reqId: string;
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  targetUserId: string;
  actionId: string;
  actionTitle: string;
  kind: SvipActionKind;
  pointsSpent: number;
  countryCode: string;
  reason: string;
  status: SvipActionStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToSvipAction(id: string, data: Record<string, unknown>): SvipActionRequestRecord {
  const k = String(data.kind || 'APPLY_PRIVILEGE');
  const kind: SvipActionKind = k === 'ID_BAN' || k === 'ID_UNBAN' ? k : 'APPLY_PRIVILEGE';
  const s = String(data.status || 'PENDING_ADMIN');
  const status: SvipActionStatus =
    s === 'APPROVED' || s === 'REJECTED_REFUNDED' ? s : 'PENDING_ADMIN';
  return {
    reqId: String(data.reqId || id),
    requesterUid: String(data.requesterUid || ''),
    requesterName: String(data.requesterName || 'SVIP Member'),
    requesterPublicId: String(data.requesterPublicId || 'MEEI-SVIP'),
    targetUserId: String(data.targetUserId || ''),
    actionId: String(data.actionId || ''),
    actionTitle: String(data.actionTitle || ''),
    kind,
    pointsSpent: Math.max(0, Math.trunc(Number(data.pointsSpent || 0))),
    countryCode: String(data.countryCode || 'IN'),
    reason: String(data.reason || 'Submitted from SVIP Panel'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function updateVipPerksSvipState(params: {
  uid: string;
  svipPoints?: number;
  svipTier?: number;
  mysteryAlias?: string;
  activePrivileges?: string[];
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const next: VipMemberPerksRecord = {
        ...base,
        svipPoints:
          params.svipPoints !== undefined
            ? Math.max(0, Math.min(10000000, Math.trunc(params.svipPoints)))
            : base.svipPoints,
        svipTier:
          params.svipTier !== undefined
            ? Math.max(1, Math.min(7, Math.trunc(params.svipTier)))
            : base.svipTier,
        mysteryAlias:
          params.mysteryAlias !== undefined
            ? params.mysteryAlias.trim().slice(0, 60) || 'Shadow Sovereign #07'
            : base.mysteryAlias,
        activePrivileges:
          params.activePrivileges !== undefined
            ? params.activePrivileges.slice(0, 16)
            : base.activePrivileges,
      };

      if (snap.exists()) {
        tx.update(ref, {
          svipPoints: next.svipPoints,
          svipTier: next.svipTier,
          mysteryAlias: next.mysteryAlias,
          activePrivileges: next.activePrivileges,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return next;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitSvipActionRequest(params: {
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  targetUserId: string;
  actionId: string;
  actionTitle: string;
  kind: SvipActionKind;
  pointsSpent: number;
  countryCode: string;
  reason: string;
}): Promise<SvipActionRequestRecord> {
  const reqId = `svreq_${params.requesterUid.slice(0, 8)}_${Date.now()}`;
  const path = `svipActionRequests/${reqId}`;
  const nowMs = Math.trunc(Date.now());
  const payload = {
    reqId,
    requesterUid: params.requesterUid,
    requesterName: (params.requesterName.trim() || 'SVIP Member').slice(0, 80),
    requesterPublicId: (params.requesterPublicId.trim() || 'MEEI-SVIP').slice(0, 40),
    targetUserId: params.targetUserId.trim().slice(0, 40),
    actionId: params.actionId.trim().slice(0, 48),
    actionTitle: params.actionTitle.trim().slice(0, 100),
    kind: params.kind,
    pointsSpent: Math.max(0, Math.trunc(params.pointsSpent)),
    countryCode: (params.countryCode.trim().toUpperCase() || 'GLOBAL').slice(0, 12),
    reason: (params.reason.trim() || 'Submitted from SVIP Panel').slice(0, 240),
    status: 'PENDING_ADMIN',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Deduct points atomically in vipPerks if available, then store request
    const perksRef = doc(db, 'vipPerks', params.requesterUid);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(perksRef);
      const base = snap.exists()
        ? mapDocToVipPerks(params.requesterUid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.requesterUid);
      const currentPts = base.svipPoints ?? 124500;
      if (currentPts < payload.pointsSpent) {
        throw new Error(`Insufficient SVIP Points (Need ${payload.pointsSpent.toLocaleString()} PTS)`);
      }
      const nextPts = currentPts - payload.pointsSpent;
      if (snap.exists()) {
        tx.update(perksRef, {
          svipPoints: nextPts,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(perksRef, {
          ...base,
          svipPoints: nextPts,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(doc(db, 'svipActionRequests', reqId), payload);
    });
    return mapDocToSvipAction(reqId, payload);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient SVIP Points')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserSvipRequests(
  uid: string,
  onReqs: (reqs: SvipActionRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'svipActionRequests';
  const q = query(collection(db, path), where('requesterUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onReqs(
        snap.docs
          .map((d) => mapDocToSvipAction(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllSvipRequestsForAdmin(
  adminUser: User | null | undefined,
  onReqs: (reqs: SvipActionRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onReqs([]);
    return () => {};
  }
  const path = 'svipActionRequests';
  const q = query(collection(db, path), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onReqs(
        snap.docs
          .map((d) => mapDocToSvipAction(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewSvipActionRequestByAdmin(params: {
  adminUser: User;
  req: SvipActionRequestRecord;
  decision: 'APPROVED' | 'REJECTED_REFUNDED';
  adminNote?: string;
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can approve or reject SVIP requests.');
  }
  const path = `svipActionRequests/${params.req.reqId}`;
  const nowMs = Math.trunc(Date.now());
  const note = (params.adminNote || '').trim().slice(0, 240);

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'svipActionRequests', params.req.reqId);
      const perksRef = doc(db, 'vipPerks', params.req.requesterUid);
      const perksSnap = await tx.get(perksRef);

      tx.update(reqRef, {
        status: params.decision,
        adminNote:
          note ||
          (params.decision === 'APPROVED'
            ? 'Approved by MEEi SA Admin'
            : 'Rejected & SVIP points refunded'),
        reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });

      if (params.decision === 'REJECTED_REFUNDED' && perksSnap.exists()) {
        const current = mapDocToVipPerks(
          params.req.requesterUid,
          perksSnap.data() as Record<string, unknown>
        );
        tx.update(perksRef, {
          svipPoints: Math.min(10000000, (current.svipPoints ?? 0) + params.req.pointsSpent),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  try {
    await createSystemNotification({
      recipientUid: params.req.requesterUid,
      category: 'svip_action',
      title:
        params.decision === 'APPROVED'
          ? 'SVIP Request Approved'
          : 'SVIP Request Rejected · Points Refunded',
      body:
        params.decision === 'APPROVED'
          ? `Your SVIP action "${params.req.actionTitle}" for ID ${params.req.targetUserId} was approved.`
          : `Your SVIP action "${params.req.actionTitle}" was declined & ${params.req.pointsSpent.toLocaleString()} PTS refunded.`,
    });
  } catch {
    // Non-blocking
  }
}

// ---------- SA GLOBAL CONTROLS (MARQUEE, COUNTRY POWER, ROLES, CREDITS, MODERATION, PREMIUM APPS) ----------

export interface SaMarqueeConfig {
  text: string;
  scopeCountry: string;
  active: boolean;
  updatedAtMs: number;
}

export const DEFAULT_SA_MARQUEE: SaMarqueeConfig = {
  text: 'MEEi Official · SVIP Gala & Global Live House Spotlight Now!',
  scopeCountry: 'GLOBAL',
  active: true,
  updatedAtMs: 0,
};

export function subscribeToSaMarquee(
  onMarquee: (m: SaMarqueeConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/marquee';
  return onSnapshot(
    doc(db, 'saControl', 'marquee'),
    (snap) => {
      if (!snap.exists()) {
        onMarquee(DEFAULT_SA_MARQUEE);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onMarquee({
        text: String(d.text || DEFAULT_SA_MARQUEE.text),
        scopeCountry: String(d.scopeCountry || 'GLOBAL'),
        active: d.active !== false,
        updatedAtMs: Number(d.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSaMarqueeByAdmin(
  adminUser: User,
  input: { text: string; scopeCountry: string; active: boolean }
): Promise<void> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can broadcast live marquee.');
  }
  const path = 'saControl/marquee';
  try {
    await setDoc(doc(db, 'saControl', 'marquee'), {
      docId: 'marquee',
      kind: 'marquee',
      text: (input.text.trim() || DEFAULT_SA_MARQUEE.text).slice(0, 240),
      scopeCountry: (input.scopeCountry.trim().toUpperCase() || 'GLOBAL').slice(0, 12),
      active: Boolean(input.active),
      updatedByEmail: adminUser.email || ADMIN_EMAIL,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCountryPower(
  onDisabled: (disabledCountries: string[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/countryPower';
  return onSnapshot(
    doc(db, 'saControl', 'countryPower'),
    (snap) => {
      if (!snap.exists()) {
        onDisabled([]);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onDisabled(Array.isArray(d.disabledCountries) ? d.disabledCountries.map(String) : []);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function toggleCountryPowerByAdmin(
  adminUser: User,
  countryCode: string,
  enable: boolean
): Promise<string[]> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Master can toggle Country Admin Power.');
  }
  const code = countryCode.trim().toUpperCase().slice(0, 12);
  const path = 'saControl/countryPower';
  const ref = doc(db, 'saControl', 'countryPower');
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existingList =
        snap.exists() && Array.isArray(snap.data().disabledCountries)
          ? (snap.data().disabledCountries as unknown[]).map(String)
          : [];
      const nextDisabled = enable
        ? existingList.filter((c) => c !== code)
        : Array.from(new Set([...existingList, code])).slice(0, 198);

      tx.set(ref, {
        docId: 'countryPower',
        kind: 'countryPower',
        disabledCountries: nextDisabled,
        updatedByEmail: adminUser.email || ADMIN_EMAIL,
        updatedAtMs: Math.trunc(Date.now()),
        updatedAt: serverTimestamp(),
      });
      return nextDisabled;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SaRoleType = 'COUNTRY_ADMIN' | 'SALARY_ADMIN' | 'BAN_MODERATOR' | 'BANNER_REVIEWER';

export interface SaRoleAssignmentRecord {
  roleId: string;
  userId: string;
  role: SaRoleType;
  country: string;
  active: boolean;
  assignedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaRoles(
  onRoles: (roles: SaRoleAssignmentRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saRoles';
  return onSnapshot(
    query(collection(db, path), limit(60)),
    (snap) => {
      onRoles(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              roleId: String(data.roleId || d.id),
              userId: String(data.userId || ''),
              role: (data.role as SaRoleType) || 'COUNTRY_ADMIN',
              country: String(data.country || 'IN'),
              active: data.active !== false,
              assignedByEmail: String(data.assignedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function assignSaRoleByAdmin(
  adminUser: User,
  input: { userId: string; role: SaRoleType; country: string }
): Promise<SaRoleAssignmentRecord> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Master can assign operator roles.');
  }
  const cleanUser = input.userId.trim().slice(0, 40);
  if (!cleanUser) throw new Error('Enter a MEEi User ID first.');
  const roleId = `role_${cleanUser.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}`;
  const nowMs = Math.trunc(Date.now());
  const payload = {
    roleId,
    userId: cleanUser,
    role: input.role,
    country: (input.country.trim().toUpperCase() || 'IN').slice(0, 12),
    active: true,
    assignedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'saRoles', roleId), payload);
    return {
      roleId,
      userId: cleanUser,
      role: input.role,
      country: payload.country,
      active: true,
      assignedByEmail: payload.assignedByEmail,
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `saRoles/${roleId}`);
  }
}

export type SaWalletCreditKind =
  | 'BEANS_SALARY'
  | 'DIAMONDS'
  | 'REFERRAL_COMMISSION'
  | 'SALARY_APPROVAL';

export interface SaWalletCreditRecord {
  creditId: string;
  targetUserId: string;
  creditKind: SaWalletCreditKind;
  amount: number;
  countryCode: string;
  note?: string;
  issuedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaWalletCredits(
  onCredits: (credits: SaWalletCreditRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saWalletCredits';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onCredits(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              creditId: String(data.creditId || d.id),
              targetUserId: String(data.targetUserId || ''),
              creditKind: (data.creditKind as SaWalletCreditKind) || 'BEANS_SALARY',
              amount: Number(data.amount || 0),
              countryCode: String(data.countryCode || 'IN'),
              note: typeof data.note === 'string' ? data.note : undefined,
              issuedByEmail: String(data.issuedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function issueSaWalletCreditByAdmin(
  adminUser: User,
  input: {
    targetUserId: string;
    creditKind: SaWalletCreditKind;
    amount: number;
    countryCode: string;
    note?: string;
  }
): Promise<SaWalletCreditRecord> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can issue wallet or salary credits.');
  }
  const cleanUser = input.targetUserId.trim().slice(0, 40);
  const amt = Math.max(1, Math.min(10000000, Math.round(Number(input.amount) || 0)));
  if (!cleanUser || amt <= 0) {
    throw new Error('Enter valid User ID and positive credit amount.');
  }
  const creditId = `crd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const nowMs = Math.trunc(Date.now());
  const payload: Record<string, unknown> = {
    creditId,
    targetUserId: cleanUser,
    creditKind: input.creditKind,
    amount: amt,
    countryCode: (input.countryCode.trim().toUpperCase() || 'IN').slice(0, 12),
    issuedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
  };
  if (input.note && input.note.trim()) {
    payload.note = input.note.trim().slice(0, 180);
  }
  try {
    await setDoc(doc(db, 'saWalletCredits', creditId), payload);
    return {
      creditId,
      targetUserId: cleanUser,
      creditKind: input.creditKind,
      amount: amt,
      countryCode: String(payload.countryCode),
      note: typeof payload.note === 'string' ? payload.note : undefined,
      issuedByEmail: String(payload.issuedByEmail),
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `saWalletCredits/${creditId}`);
  }
}

export type SaBanStatus = 'ACTIVE' | 'A_CLASS_BAN' | 'B_CLASS_BAN' | 'GLOBAL_BAN';

export interface SaModerationRecord {
  targetId: string;
  banStatus: SaBanStatus;
  countryCode: string;
  warningText?: string;
  warningAtMs?: number;
  mutedRoom?: boolean;
  updatedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaModerations(
  onMods: (mods: SaModerationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saModerations';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onMods(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            const rawStatus = String(data.banStatus || 'ACTIVE');
            const banStatus: SaBanStatus =
              rawStatus === 'A_CLASS_BAN' || rawStatus === 'B_CLASS_BAN' || rawStatus === 'GLOBAL_BAN'
                ? rawStatus
                : 'ACTIVE';
            return {
              targetId: String(data.targetId || d.id),
              banStatus,
              countryCode: String(data.countryCode || 'IN'),
              warningText: typeof data.warningText === 'string' ? data.warningText : undefined,
              warningAtMs: typeof data.warningAtMs === 'number' ? data.warningAtMs : undefined,
              mutedRoom: Boolean(data.mutedRoom),
              updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function applySaModerationByAdmin(
  adminUser: User,
  input: {
    targetId: string;
    banStatus: SaBanStatus;
    countryCode: string;
    warningText?: string;
    mutedRoom?: boolean;
  }
): Promise<SaModerationRecord> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can issue bans, unbans, or host warnings.');
  }
  const safeId = input.targetId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!safeId) throw new Error('Enter a valid Target User or Room ID.');
  const nowMs = Math.trunc(Date.now());
  const payload: Record<string, unknown> = {
    targetId: safeId,
    banStatus: input.banStatus,
    countryCode: (input.countryCode.trim().toUpperCase() || 'IN').slice(0, 12),
    mutedRoom: Boolean(input.mutedRoom),
    updatedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    updatedAt: serverTimestamp(),
  };
  if (input.warningText && input.warningText.trim()) {
    payload.warningText = input.warningText.trim().slice(0, 240);
    payload.warningAtMs = nowMs;
  }
  try {
    await setDoc(doc(db, 'saModerations', safeId), payload);
    return {
      targetId: safeId,
      banStatus: input.banStatus,
      countryCode: String(payload.countryCode),
      warningText: typeof payload.warningText === 'string' ? payload.warningText : undefined,
      warningAtMs: typeof payload.warningAtMs === 'number' ? payload.warningAtMs : undefined,
      mutedRoom: Boolean(payload.mutedRoom),
      updatedByEmail: String(payload.updatedByEmail),
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `saModerations/${safeId}`);
  }
}

export async function moderateLiveRoomByAdmin(params: {
  adminUser: User;
  roomId: string;
  action: 'mute' | 'unmute' | 'cut_live';
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can mute or cut live rooms.');
  }
  const path = `liveRooms/${params.roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', params.roomId), {
      ...(params.action === 'cut_live' ? { status: 'ended' } : {}),
      ...(params.action === 'mute' ? { micOn: false } : {}),
      ...(params.action === 'unmute' ? { micOn: true } : {}),
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToAllPremiumApplicationsForAdmin(
  adminUser: User | null | undefined,
  onApps: (apps: Array<PremiumApplicationRecord & { appId: string }>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onApps([]);
    return () => {};
  }
  const path = 'premiumApplications';
  return onSnapshot(
    query(collection(db, path), limit(60)),
    (snap) => {
      onApps(
        snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            appId: d.id,
            id: d.id,
            applicantUid: String(data.applicantUid || ''),
            creatorName: String(data.creatorName || ''),
            category: String(data.category || ''),
            note: typeof data.note === 'string' ? data.note : '',
            status: (data.status as PremiumApplicationRecord['status']) || 'PENDING_ADMIN_APPROVAL',
            createdAt: data.createdAt,
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewPremiumApplicationByAdmin(params: {
  adminUser: User;
  appId: string;
  status: 'APPROVED' | 'REJECTED';
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can approve Creator Center applications.');
  }
  try {
    await updateDoc(doc(db, 'premiumApplications', params.appId), {
      status: params.status,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `premiumApplications/${params.appId}`);
  }
}









