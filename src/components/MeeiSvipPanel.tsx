import React, { useMemo, useState } from 'react';
import {
  Award,
  Ban,
  Coins,
  Crown,
  EyeOff,
  Gift,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { WORLD_COUNTRIES, getCountryNameByCode } from '../data/countries';
import { SvipActionKind, SvipActionRequestRecord } from '../firebase';

type SvipScreenId = 'SVIP_HOME' | 'PRIVILEGES_10' | 'TIERS_1_7' | 'BANNER_PASS';

interface SvipPrivilegeDef {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  minTier: number;
  actionLabel: string;
  iconKey:
    | 'user'
    | 'eyeOff'
    | 'gift'
    | 'refresh'
    | 'shieldCheck'
    | 'shieldAlert'
    | 'globe'
    | 'sparkles'
    | 'award'
    | 'shield';
}

const SVIP_TIERS = [
  { level: 1, name: 'SVIP 1 · Amber Spark', minPts: 0, nextPts: 5000, perksCount: 4, badge: 'Tier I' },
  { level: 2, name: 'SVIP 2 · Golden Crest', minPts: 5000, nextPts: 15000, perksCount: 5, badge: 'Tier II' },
  { level: 3, name: 'SVIP 3 · Royal Sovereign', minPts: 15000, nextPts: 35000, perksCount: 6, badge: 'Tier III' },
  { level: 4, name: 'SVIP 4 · Imperial Mantle', minPts: 35000, nextPts: 65000, perksCount: 7, badge: 'Tier IV' },
  { level: 5, name: 'SVIP 5 · Grand Monarch', minPts: 65000, nextPts: 100000, perksCount: 8, badge: 'Tier V' },
  { level: 6, name: 'SVIP 6 · Celestial Apex', minPts: 100000, nextPts: 150000, perksCount: 9, badge: 'Tier VI' },
  { level: 7, name: 'SVIP 7 · Eternal Supreme', minPts: 150000, nextPts: 250000, perksCount: 10, badge: 'Supreme' },
];

const ALL_10_PRIVILEGES: SvipPrivilegeDef[] = [
  {
    id: 'mystery_man',
    num: '01',
    title: 'Mystery Man',
    subtitle: 'Masked sovereign identity & encrypted room presence',
    minTier: 1,
    actionLabel: 'Set Alias',
    iconKey: 'user',
  },
  {
    id: 'invisible_visitor',
    num: '02',
    title: 'Invisible Room Visitor',
    subtitle: 'Enter LIVE rooms & audio stages silently without guest ping',
    minTier: 2,
    actionLabel: 'Stealth',
    iconKey: 'eyeOff',
  },
  {
    id: 'mystery_gifter',
    num: '03',
    title: 'Mystery Gifter',
    subtitle: 'Send high-value gifts with concealed sender reveal',
    minTier: 1,
    actionLabel: 'Mask Gift',
    iconKey: 'gift',
  },
  {
    id: 'reset_id',
    num: '04',
    title: 'Reset ID',
    subtitle: 'Request custom MEEi vanity / reset ID change with verification',
    minTier: 3,
    actionLabel: 'Reset ID',
    iconKey: 'refresh',
  },
  {
    id: 'unban_b_class',
    num: '05',
    title: 'Unban B Class',
    subtitle: 'Submit priority appeal & recovery request for B-Class restrictions',
    minTier: 3,
    actionLabel: 'Appeal B',
    iconKey: 'shieldCheck',
  },
  {
    id: 'unban_a_class',
    num: '06',
    title: 'Unban A Class',
    subtitle: 'Submit elevated review & unban request for A-Class account flags',
    minTier: 5,
    actionLabel: 'Appeal A',
    iconKey: 'shieldAlert',
  },
  {
    id: 'unban_global',
    num: '07',
    title: 'Unban Global',
    subtitle: 'Escalate global restriction review through governance queue',
    minTier: 7,
    actionLabel: 'Global',
    iconKey: 'globe',
  },
  {
    id: 'golden_entry_ride',
    num: '08',
    title: 'Golden Entry Ride',
    subtitle: 'Animated espresso-gold chariot & spotlight banner on room entry',
    minTier: 2,
    actionLabel: 'Ride',
    iconKey: 'sparkles',
  },
  {
    id: 'custom_nameplate',
    num: '09',
    title: 'Custom Nameplate',
    subtitle: 'Metallic gold chat nameplate & verified SVIP crest in live rooms',
    minTier: 4,
    actionLabel: 'Nameplate',
    iconKey: 'award',
  },
  {
    id: 'anti_kick_mute_shield',
    num: '10',
    title: 'Anti-Kick / Anti-Mute Shield',
    subtitle: 'Protective room shield against casual kick or chat-mute actions',
    minTier: 6,
    actionLabel: 'Shield',
    iconKey: 'shield',
  },
];

const SVIP_POINT_ACTION_CATALOG: Array<{
  id: string;
  title: string;
  subtitle: string;
  kind: SvipActionKind;
  pointCost: number;
  minTier: number;
}> = [
  {
    id: 'act_gift_gold_nameplate',
    title: 'Apply Custom Gold Nameplate',
    subtitle: 'Assign metallic SVIP nameplate to target user ID (7 days)',
    kind: 'APPLY_PRIVILEGE',
    pointCost: 2500,
    minTier: 2,
  },
  {
    id: 'act_grant_entry_ride',
    title: 'Apply Golden Entry Ride',
    subtitle: 'Grant Espresso Gold Chariot room entry to target user ID',
    kind: 'APPLY_PRIVILEGE',
    pointCost: 5000,
    minTier: 3,
  },
  {
    id: 'act_grant_shield',
    title: 'Apply Anti-Kick / Anti-Mute Shield',
    subtitle: 'Protect target user ID in LIVE & Audio rooms (3 days)',
    kind: 'APPLY_PRIVILEGE',
    pointCost: 8000,
    minTier: 4,
  },
  {
    id: 'act_ban_24h',
    title: 'ID Ban Request · 24 Hours',
    subtitle: 'Spend SVIP points to submit 24h ID ban to Admin queue',
    kind: 'ID_BAN',
    pointCost: 12000,
    minTier: 4,
  },
  {
    id: 'act_ban_b_class',
    title: 'ID Ban Request · B-Class Suspension',
    subtitle: 'Escalate target user ID for B-Class ban review by Admin',
    kind: 'ID_BAN',
    pointCost: 20000,
    minTier: 5,
  },
  {
    id: 'act_ban_global',
    title: 'ID Ban Request · Global Permanent',
    subtitle: 'High-priority global ID ban submission to Country/Global Admin',
    kind: 'ID_BAN',
    pointCost: 35000,
    minTier: 6,
  },
  {
    id: 'act_unban_request',
    title: 'ID Unban Appeal · Admin Review',
    subtitle: 'Submit verified ID unban review request with point stake',
    kind: 'ID_UNBAN',
    pointCost: 10000,
    minTier: 3,
  },
];

interface MeeiSvipPanelProps {
  open: boolean;
  onClose: () => void;
  meeiPublicId: string;
  svipPoints: number;
  svipTier: number;
  mysteryAlias: string;
  activePrivileges: string[];
  svipRequests: SvipActionRequestRecord[];
  onUpdateSvipPrefs: (patch: {
    svipTier?: number;
    mysteryAlias?: string;
    activePrivileges?: string[];
  }) => Promise<void>;
  onSubmitSvipPointAction: (params: {
    targetUserId: string;
    actionId: string;
    actionTitle: string;
    kind: SvipActionKind;
    pointsSpent: number;
    countryCode: string;
    reason: string;
  }) => Promise<boolean>;
  onOpenOpeningAdUploader?: () => void;
  onShowToast: (msg: string) => void;
}

const renderPrivIcon = (key: SvipPrivilegeDef['iconKey']) => {
  switch (key) {
    case 'user':
      return <UserCheck className="w-4 h-4" />;
    case 'eyeOff':
      return <EyeOff className="w-4 h-4" />;
    case 'gift':
      return <Gift className="w-4 h-4" />;
    case 'refresh':
      return <RefreshCw className="w-4 h-4" />;
    case 'shieldCheck':
      return <ShieldCheck className="w-4 h-4" />;
    case 'shieldAlert':
      return <ShieldAlert className="w-4 h-4" />;
    case 'globe':
      return <Globe className="w-4 h-4" />;
    case 'sparkles':
      return <Sparkles className="w-4 h-4" />;
    case 'award':
      return <Award className="w-4 h-4" />;
    default:
      return <Shield className="w-4 h-4" />;
  }
};

export const MeeiSvipPanel: React.FC<MeeiSvipPanelProps> = ({
  open,
  onClose,
  meeiPublicId,
  svipPoints,
  svipTier,
  mysteryAlias,
  activePrivileges,
  svipRequests,
  onUpdateSvipPrefs,
  onSubmitSvipPointAction,
  onOpenOpeningAdUploader,
  onShowToast,
}) => {
  const [activeScreen, setActiveScreen] = useState<SvipScreenId>('SVIP_HOME');
  const [selectedLevel, setSelectedLevel] = useState<number>(svipTier || 6);
  const [aliasDraft, setAliasDraft] = useState(mysteryAlias || 'Shadow Sovereign #07');
  const [editingAlias, setEditingAlias] = useState(false);

  const [targetUserId, setTargetUserId] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [selectedActionId, setSelectedActionId] = useState(SVIP_POINT_ACTION_CATALOG[0].id);
  const [actionCountryCode, setActionCountryCode] = useState('IN');
  const [countrySearch, setCountrySearch] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return WORLD_COUNTRIES.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  if (!open) return null;

  const tierObj = SVIP_TIERS.find((t) => t.level === selectedLevel) || SVIP_TIERS[5];
  const pct = Math.min(
    100,
    Math.max(
      6,
      Math.round(
        ((svipPoints - tierObj.minPts) / Math.max(1, tierObj.nextPts - tierObj.minPts)) * 100
      )
    )
  );
  const selectedAction =
    SVIP_POINT_ACTION_CATALOG.find((a) => a.id === selectedActionId) ||
    SVIP_POINT_ACTION_CATALOG[0];
  const afterSpendPts = Math.max(0, svipPoints - selectedAction.pointCost);

  const togglePrivilege = async (priv: SvipPrivilegeDef) => {
    if (selectedLevel < priv.minTier) {
      onShowToast(`Requires SVIP ${priv.minTier} (Selected: SVIP ${selectedLevel})`);
      return;
    }
    const currentlyActive = activePrivileges.includes(priv.id);
    const next = currentlyActive
      ? activePrivileges.filter((id) => id !== priv.id)
      : [...activePrivileges, priv.id];
    await onUpdateSvipPrefs({ activePrivileges: next });
    onShowToast(`${priv.title}: ${!currentlyActive ? 'ACTIVE' : 'PAUSED'}`);
  };

  const handleSubmitAction = async () => {
    const cleanId = targetUserId.trim();
    if (!cleanId || cleanId.length < 3) {
      onShowToast('Enter a valid Target MEEi User ID (e.g. IN-MEEI01 or 88492014)');
      return;
    }
    if (svipTier < selectedAction.minTier) {
      onShowToast(`Requires SVIP ${selectedAction.minTier} (Your verified tier: SVIP ${svipTier})`);
      return;
    }
    if (svipPoints < selectedAction.pointCost) {
      onShowToast(`Insufficient SVIP Points (Need ${selectedAction.pointCost.toLocaleString()} PTS)`);
      return;
    }
    setSubmittingAction(true);
    try {
      const ok = await onSubmitSvipPointAction({
        targetUserId: cleanId,
        actionId: selectedAction.id,
        actionTitle: selectedAction.title,
        kind: selectedAction.kind,
        pointsSpent: selectedAction.pointCost,
        countryCode: actionCountryCode,
        reason: actionReason.trim() || 'Submitted from MEEi SVIP Panel',
      });
      if (ok) {
        setTargetUserId('');
        setActionReason('');
      }
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] h-[92vh] sm:h-[820px] rounded-t-[32px] sm:rounded-[34px] bg-[#171311] border border-[#E6B84C]/45 text-[#FBF6EF] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Top SVIP Header */}
        <div className="shrink-0 px-4 pt-4 pb-2.5 bg-[#1E1916] border-b border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl golden-shine-btn flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#FBF6EF]">
                  MEEi User SVIP Panel
                </h2>
                <p className="text-[10px] text-[#9E9387]">
                  SVIP 1–7 · All 10 Perks · 196 Countries + Global
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close SVIP Panel"
              className="w-8 h-8 rounded-full bg-[#241E1A] border border-white/15 flex items-center justify-center text-[#D8CFC4]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'SVIP_HOME', label: '1. SVIP Hub' },
                { id: 'PRIVILEGES_10', label: '2. All 10 Perks' },
                { id: 'TIERS_1_7', label: '3. SVIP 1–7' },
                { id: 'BANNER_PASS', label: '4. Country & Ad Pass' },
              ] as const
            ).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setActiveScreen(sc.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition ${
                  activeScreen === sc.id
                    ? 'golden-shine-btn'
                    : 'bg-[#241E1A] text-[#D8CFC4] border border-white/10'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3.5">
          {activeScreen === 'SVIP_HOME' && (
            <>
              {/* Hero Card */}
              <section className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-extrabold text-[#FBF6EF]">{tierObj.name}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#100C0A] border border-[#E6B84C]/35 text-[9.5px] font-extrabold text-[#FFF0B8]">
                        {tierObj.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9E9387] truncate mt-0.5">
                      MEEi ID: {meeiPublicId} · Alias: {mysteryAlias}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingAlias((v) => !v)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#100C0A] border border-[#E6B84C]/35 text-[10px] font-extrabold text-[#FFF0B8] shrink-0"
                  >
                    Alias
                  </button>
                </div>

                {editingAlias && (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={aliasDraft}
                      onChange={(e) => setAliasDraft(e.target.value)}
                      maxLength={40}
                      className="flex-1 rounded-xl bg-[#100C0A] border border-white/15 px-3 py-1.5 text-xs text-[#FBF6EF]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await onUpdateSvipPrefs({ mysteryAlias: aliasDraft });
                        setEditingAlias(false);
                        onShowToast(`Mystery alias saved: ${aliasDraft}`);
                      }}
                      className="px-3 py-1.5 rounded-xl golden-shine-btn text-[11px] font-extrabold"
                    >
                      Save
                    </button>
                  </div>
                )}

                <div className="rounded-xl bg-[#100C0A]/90 border border-[#E6B84C]/30 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-[#D8CFC4]">
                      <Coins className="w-3.5 h-3.5 text-[#FFF0B8]" />
                      SVIP Point Balance
                    </span>
                    <span className="text-[#9E9387]">
                      Next Tier: {tierObj.nextPts.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-extrabold text-[#FFF0B8] tabular-nums">
                      {svipPoints.toLocaleString()}{' '}
                      <span className="text-[11px] font-bold text-[#D8CFC4]">PTS</span>
                    </span>
                    <span className="text-[10px] text-[#9E9387]">
                      After action:{' '}
                      <strong className="text-[#FBF6EF]">
                        {afterSpendPts.toLocaleString()} PTS
                      </strong>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#171311] overflow-hidden border border-white/10">
                    <div
                      className="h-full golden-shine-btn rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#171311] border border-white/10 p-2">
                    <div className="text-[10px] text-[#9E9387]">Active Perks</div>
                    <div className="text-sm font-extrabold text-[#FFF0B8]">
                      {activePrivileges.length} / 10
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#171311] border border-white/10 p-2">
                    <div className="text-[10px] text-[#9E9387]">Verified Tier</div>
                    <div className="text-sm font-extrabold text-[#FBF6EF]">SVIP {svipTier}</div>
                  </div>
                  <div className="rounded-xl bg-[#171311] border border-white/10 p-2">
                    <div className="text-[10px] text-[#9E9387]">Country Scope</div>
                    <div className="text-xs font-extrabold text-[#FBF6EF] truncate">
                      {actionCountryCode}
                    </div>
                  </div>
                </div>
              </section>

              {/* Level Switcher */}
              <section className="rounded-2xl bg-[#241E1A] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Preview SVIP Level (1 to 7)</span>
                  <span className="text-[10px] text-[#9E9387]">Tap tier</span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {SVIP_TIERS.map((t) => (
                    <button
                      key={t.level}
                      type="button"
                      onClick={() => setSelectedLevel(t.level)}
                      className={`py-2 rounded-xl text-[11px] font-extrabold transition ${
                        t.level === selectedLevel
                          ? 'golden-shine-btn'
                          : 'bg-[#171311] text-[#D8CFC4] border border-white/10'
                      }`}
                    >
                      S{t.level}
                    </button>
                  ))}
                </div>
              </section>

              {/* Spend SVIP Points -> Target User ID Action -> Admin Queue */}
              <section className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                      Target ID Privilege / Ban / Unban · Admin Submit
                    </h3>
                    <p className="text-[10px] text-[#9E9387]">
                      Spend SVIP Points &amp; send directly to SA Admin queue
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    placeholder="Target User ID (e.g. IN-MEEI01)"
                    className="col-span-2 rounded-xl bg-[#100C0A] border border-white/15 px-3 py-2 text-xs text-[#FBF6EF]"
                  />
                  <select
                    value={actionCountryCode}
                    onChange={(e) => setActionCountryCode(e.target.value)}
                    className="rounded-xl bg-[#100C0A] border border-white/15 px-2 py-2 text-xs text-[#FBF6EF]"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  {SVIP_POINT_ACTION_CATALOG.map((act) => {
                    const sel = act.id === selectedActionId;
                    const isBan = act.kind === 'ID_BAN';
                    const isUnban = act.kind === 'ID_UNBAN';
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setSelectedActionId(act.id)}
                        className={`w-full text-left rounded-xl p-2.5 flex items-center justify-between gap-2 border transition ${
                          sel
                            ? 'bg-[#2D2520] border-[#E6B84C]/60'
                            : 'bg-[#171311] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg bg-[#241E1A] flex items-center justify-center shrink-0 ${
                              isBan
                                ? 'text-rose-300'
                                : isUnban
                                  ? 'text-emerald-300'
                                  : 'text-[#FFF0B8]'
                            }`}
                          >
                            {isBan ? (
                              <Ban className="w-3.5 h-3.5" />
                            ) : isUnban ? (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Award className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#FBF6EF] truncate">
                              {act.title}
                            </p>
                            <p className="text-[10px] text-[#9E9387] truncate">
                              {act.subtitle} · Min SVIP {act.minTier}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                            sel
                              ? 'golden-shine-btn'
                              : 'bg-[#100C0A] text-[#FFF0B8] border border-white/10'
                          }`}
                        >
                          {act.pointCost.toLocaleString()} PTS
                        </span>
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Reason / proof note for SA Admin..."
                  className="w-full rounded-xl bg-[#100C0A] border border-white/15 px-3 py-2 text-xs text-[#FBF6EF]"
                />

                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleSubmitAction}
                  className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold disabled:opacity-50"
                >
                  {submittingAction
                    ? 'Submitting...'
                    : `Spend ${selectedAction.pointCost.toLocaleString()} PTS & Submit to Admin`}
                </button>

                {svipRequests.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <p className="text-[10.5px] font-bold text-[#D8CFC4]">
                      Submitted to SA Admin ({svipRequests.length})
                    </p>
                    {svipRequests.slice(0, 5).map((sub) => (
                      <div
                        key={sub.reqId}
                        className="rounded-xl bg-[#171311] border border-white/10 p-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#FBF6EF] truncate">
                            {sub.actionTitle} → ID: {sub.targetUserId} ({sub.countryCode})
                          </p>
                          <p className="text-[10px] text-[#9E9387] truncate">
                            -{sub.pointsSpent.toLocaleString()} PTS · {sub.reason}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${
                            sub.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : sub.status === 'REJECTED_REFUNDED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-[#FFF0B8]'
                          }`}
                        >
                          {sub.status === 'REJECTED_REFUNDED' ? 'REFUNDED' : sub.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {activeScreen === 'PRIVILEGES_10' && (
            <section className="space-y-2.5">
              <div className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 p-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                  Complete 10-Privilege SVIP Directory
                </h3>
                <p className="text-[11px] text-[#D8CFC4] mt-0.5">
                  Toggle active stealth, ID recovery, and live stage protections.
                </p>
              </div>
              {ALL_10_PRIVILEGES.map((priv) => {
                const unlocked = selectedLevel >= priv.minTier;
                const active = unlocked && activePrivileges.includes(priv.id);
                return (
                  <div
                    key={priv.id}
                    className="rounded-2xl bg-[#241E1A] border border-white/10 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#171311] border border-[#E6B84C]/35 flex items-center justify-center text-[#FFF0B8] shrink-0">
                        {renderPrivIcon(priv.iconKey)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-extrabold text-[#E6B84C]">
                            {priv.num}
                          </span>
                          <span className="text-xs font-bold text-[#FBF6EF] truncate">
                            {priv.title}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#9E9387] truncate">
                          {unlocked ? priv.subtitle : `Unlocks at SVIP ${priv.minTier}`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePrivilege(priv)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-extrabold shrink-0 ${
                        !unlocked
                          ? 'bg-[#100C0A] text-[#9E9387] border border-white/10'
                          : active
                            ? 'golden-shine-btn'
                            : 'bg-[#171311] text-[#D8CFC4] border border-white/10'
                      }`}
                    >
                      {!unlocked ? (
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> SVIP {priv.minTier}
                        </span>
                      ) : active ? (
                        'ON'
                      ) : (
                        'OFF'
                      )}
                    </button>
                  </div>
                );
              })}
            </section>
          )}

          {activeScreen === 'TIERS_1_7' && (
            <section className="space-y-2.5">
              <div className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 p-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                  SVIP Progression Tiers 1–7
                </h3>
                <p className="text-[11px] text-[#D8CFC4] mt-0.5">
                  Verified Tier: SVIP {svipTier} · Points: {svipPoints.toLocaleString()} PTS
                </p>
              </div>
              {SVIP_TIERS.map((tier) => {
                const isSelected = tier.level === selectedLevel;
                const unlocked = svipTier >= tier.level;
                return (
                  <button
                    key={tier.level}
                    type="button"
                    onClick={() => setSelectedLevel(tier.level)}
                    className={`w-full text-left rounded-2xl p-3 border flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-[#2D2520] border-[#E6B84C]/60'
                        : 'bg-[#241E1A] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl golden-shine-btn flex items-center justify-center font-black text-xs shrink-0">
                        S{tier.level}
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-[#FBF6EF]">{tier.name}</p>
                        <p className="text-[10px] text-[#9E9387]">
                          {tier.minPts.toLocaleString()} PTS · {tier.perksCount}/10 Privileges
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                        unlocked
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#100C0A] text-[#9E9387]'
                      }`}
                    >
                      {unlocked ? 'UNLOCKED' : tier.badge}
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {activeScreen === 'BANNER_PASS' && (
            <section className="space-y-3">
              <div className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#FFF0B8]" />
                  <h3 className="text-xs font-extrabold text-[#FFF0B8] uppercase">
                    SVIP Country Spotlight &amp; App Opening Ad Pass
                  </h3>
                </div>
                <p className="text-[11px] text-[#D8CFC4]">
                  Browse all 196 countries + Global scope or launch the full-size App Opening Ad uploader (≤ 5 MB, ≤ 10s video).
                </p>
                {onOpenOpeningAdUploader && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOpeningAdUploader();
                    }}
                    className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold"
                  >
                    Upload Full-Size App Opening Ad (≤ 5 MB)
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#241E1A] border border-white/10 p-3 space-y-2">
                <div className="flex items-center gap-1.5 rounded-xl bg-[#100C0A] border border-white/10 px-3 py-1.5">
                  <Search className="w-3.5 h-3.5 text-[#9E9387]" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Search all 196 countries or GLOBAL..."
                    className="flex-1 bg-transparent text-xs text-[#FBF6EF] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto no-scrollbar">
                  {filteredCountries.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setActionCountryCode(c.code);
                        onShowToast(`SVIP Country scope selected: ${getCountryNameByCode(c.code)}`);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        actionCountryCode === c.code
                          ? 'golden-shine-btn border-[#FFF0B8]'
                          : 'bg-[#171311] text-[#D8CFC4] border-white/10'
                      }`}
                    >
                      {c.code} · {c.name}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Bottom Navigation inside SVIP Panel */}
        <nav className="shrink-0 bg-[#100C0A] border-t border-white/10 px-2 py-2 grid grid-cols-4 gap-1">
          {(
            [
              { id: 'SVIP_HOME', label: 'SVIP Hub', icon: Crown },
              { id: 'PRIVILEGES_10', label: '10 Perks', icon: Sparkles },
              { id: 'TIERS_1_7', label: 'Tiers 1–7', icon: Layers },
              { id: 'BANNER_PASS', label: 'Countries', icon: Globe },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  active ? 'bg-[#241E1A] text-[#FFF0B8]' : 'text-[#9E9387]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
