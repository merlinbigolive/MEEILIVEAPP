import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BadgeCheck,
  Banknote,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  FileSpreadsheet,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
  Video,
  Wallet,
  XCircle,
} from 'lucide-react';
import { CreatorAppState } from '../types/creator';
import {
  PremiumApplicationRecord,
  SaModerationRecord,
  SaWalletCreditRecord,
} from '../firebase';
import { copyTextWithFallback } from '../utils/clipboard';
import { ResilientImage } from './ResilientImage';

export type CreatorCenterScreenId =
  | 'HOME'
  | 'BEANS_HISTORY'
  | 'LIVE_TARGETS'
  | 'PREMIUM_ELIGIBILITY'
  | 'SALARY_REPORT'
  | 'WITHDRAWAL_HISTORY'
  | 'SUBSCRIPTION_BENEFITS'
  | 'REFERRAL_COMMISSION';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';

interface CreatorCenterViewProps {
  state: CreatorAppState;
  user: User | null;
  isVipSubscribed: boolean;
  onOpenVipUpgrade?: () => void;
  onBackToProfile: () => void;
  existingApplications: PremiumApplicationRecord[];
  onSubmitPremiumApplication: (
    category: string,
    note: string
  ) => Promise<PremiumApplicationRecord | null>;
  onOpenCreatorStudio?: () => void;
  onShowToast: (msg: string) => void;
  saWalletCredits?: SaWalletCreditRecord[];
  userModeration?: SaModerationRecord | null;
  meeiPublicId?: string;
  isAdmin?: boolean;
  onOpenAdminPanel?: () => void;
  onOpenSvipPanel?: () => void;
}

const APPROVED_BEAN_REFERENCE_RATE_INR = 0.5;

const SCREEN_TABS: { id: CreatorCenterScreenId; label: string }[] = [
  { id: 'HOME', label: '1. Home' },
  { id: 'BEANS_HISTORY', label: '2. Beans' },
  { id: 'LIVE_TARGETS', label: '3. Live Targets' },
  { id: 'PREMIUM_ELIGIBILITY', label: '4. Premium' },
  { id: 'SALARY_REPORT', label: '5. Salary' },
  { id: 'WITHDRAWAL_HISTORY', label: '6. Withdrawals' },
  { id: 'SUBSCRIPTION_BENEFITS', label: '7. Subscription' },
  { id: 'REFERRAL_COMMISSION', label: '8. Referral Center' },
];

const LEDGER_ENTRIES = [
  {
    id: 'bean_01',
    title: 'Live Room Gift Settlement',
    sourceLabel: 'Viewer LIVE Room',
    beansAmount: 0,
    recordedAtLabel: '05 Dec 2026',
    status: 'PENDING' as const,
    note: 'Awaiting authoritative backend ledger sync',
  },
  {
    id: 'bean_02',
    title: 'PK Battle Gift Pool',
    sourceLabel: 'Creator LIVE Studio',
    beansAmount: 0,
    recordedAtLabel: '28 Nov 2026',
    status: 'APPROVED' as const,
    note: 'Approved gift ledger entry (separate from salary)',
  },
  {
    id: 'bean_03',
    title: 'Audio Room Gift Conversion',
    sourceLabel: '10-Seat Audio Room',
    beansAmount: 0,
    recordedAtLabel: '14 Nov 2026',
    status: 'PAID' as const,
    note: 'Settled Beans entry',
  },
  {
    id: 'bean_04',
    title: 'Audit Adjustment Entry',
    sourceLabel: 'Compliance Review',
    beansAmount: 0,
    recordedAtLabel: '29 Oct 2026',
    status: 'REJECTED' as const,
    note: 'Read-only compliance audit view',
  },
];

const RECENT_SESSIONS = [
  {
    id: 'sess_1',
    dateLabel: '05 Dec 2026',
    durationMinutes: 125,
    validForSalary: true,
    roomTypeLabel: 'Video LIVE Room',
    beansReceived: 0,
  },
  {
    id: 'sess_2',
    dateLabel: '04 Dec 2026',
    durationMinutes: 95,
    validForSalary: true,
    roomTypeLabel: 'PK LIVE Studio',
    beansReceived: 0,
  },
  {
    id: 'sess_3',
    dateLabel: '02 Dec 2026',
    durationMinutes: 35,
    validForSalary: false,
    roomTypeLabel: 'Audio Room (< 60m)',
    beansReceived: 0,
  },
];

const SALARY_REPORTS = [
  {
    id: 'sal_dec_2026',
    monthLabel: 'December 2026 (Current Cycle)',
    eligibleDays: 14,
    eligibleHours: 26.5,
    qualifiedBeans: 0,
    netSalaryInr: null as number | null,
    status: 'PENDING' as const,
    note: 'Pending backend calculation & admin salary finalization',
  },
  {
    id: 'sal_nov_2026',
    monthLabel: 'November 2026',
    eligibleDays: 21,
    eligibleHours: 44.0,
    qualifiedBeans: 0,
    netSalaryInr: 0,
    status: 'APPROVED' as const,
    note: 'Approved statement · Separate from gift Beans & subscriptions',
  },
  {
    id: 'sal_oct_2026',
    monthLabel: 'October 2026',
    eligibleDays: 22,
    eligibleHours: 48.5,
    qualifiedBeans: 0,
    netSalaryInr: 0,
    status: 'PAID' as const,
    note: 'Disbursed by backend finance batch · Settled 05 Nov 2026',
  },
  {
    id: 'sal_sep_2026',
    monthLabel: 'September 2026',
    eligibleDays: 6,
    eligibleHours: 9.0,
    qualifiedBeans: 0,
    netSalaryInr: 0,
    status: 'REJECTED' as const,
    note: 'Monthly hours below cycle threshold',
  },
];

const WITHDRAWALS = [
  {
    id: 'wd_01',
    referenceCode: 'WD-9041',
    requestedAtLabel: '02 Dec 2026',
    beansDebited: 0,
    referenceInrValue: 0,
    payoutMethodLabel: 'Bank Transfer (IMPS/NEFT)',
    maskedDestination: '•••• 4821',
    status: 'PENDING' as const,
    remarks: 'Awaiting backend finance & admin review',
  },
  {
    id: 'wd_02',
    referenceCode: 'WD-8819',
    requestedAtLabel: '18 Nov 2026',
    beansDebited: 0,
    referenceInrValue: 0,
    payoutMethodLabel: 'UPI Payout',
    maskedDestination: 'meei••••@upi',
    status: 'APPROVED' as const,
    remarks: 'Approved by Admin · Queued for settlement',
  },
  {
    id: 'wd_03',
    referenceCode: 'WD-8410',
    requestedAtLabel: '04 Nov 2026',
    beansDebited: 0,
    referenceInrValue: 0,
    payoutMethodLabel: 'Bank Transfer (IMPS/NEFT)',
    maskedDestination: '•••• 4821',
    status: 'PAID' as const,
    remarks: 'Completed payout settlement',
  },
  {
    id: 'wd_04',
    referenceCode: 'WD-7992',
    requestedAtLabel: '19 Oct 2026',
    beansDebited: 0,
    referenceInrValue: 0,
    payoutMethodLabel: 'UPI Payout',
    maskedDestination: 'meei••••@upi',
    status: 'REJECTED' as const,
    remarks: 'Verification mismatch',
  },
];

const DIRECT_REFERRALS = [
  {
    creatorId: 'dir_101',
    displayName: 'Aarav Verma',
    handle: '@aarav.live',
    joinedDateIso: '12 Nov 2026',
    referredCreatorBeansEarned: 18400,
    milestoneTargetBeans: 25000,
    commissionProgressPct: 73.6,
    serverComputedCommissionBeans: 1840,
    serverComputedCommissionInr: 920.0,
    payoutStatus: 'PAYABLE_READY' as const,
  },
  {
    creatorId: 'dir_102',
    displayName: 'Meera Nair',
    handle: '@meera.streams',
    joinedDateIso: '24 Nov 2026',
    referredCreatorBeansEarned: 9200,
    milestoneTargetBeans: 20000,
    commissionProgressPct: 46.0,
    serverComputedCommissionBeans: 920,
    serverComputedCommissionInr: 460.0,
    payoutStatus: 'PENDING_CLEARANCE' as const,
  },
];

export const CreatorCenterView: React.FC<CreatorCenterViewProps> = ({
  state,
  user,
  isVipSubscribed,
  onOpenVipUpgrade,
  onBackToProfile,
  existingApplications,
  onSubmitPremiumApplication,
  onOpenCreatorStudio,
  onShowToast,
  saWalletCredits = [],
  userModeration = null,
  meeiPublicId,
  isAdmin = false,
  onOpenAdminPanel,
  onOpenSvipPanel,
}) => {
  const [activeScreen, setActiveScreen] =
    useState<CreatorCenterScreenId>('HOME');
  const [beansFilter, setBeansFilter] = useState<StatusFilter>('ALL');
  const [withdrawalFilter, setWithdrawalFilter] = useState<StatusFilter>('ALL');
  const [premiumCategory, setPremiumCategory] = useState(
    'Travel & Lifestyle'
  );
  const [premiumNote, setPremiumNote] = useState('');
  const [submittingPremium, setSubmittingPremium] = useState(false);

  const { profile, theme } = state;
  const connectedName = profile.name || user?.displayName || 'Creator';
  const connectedAvatar = profile.avatarUrl || user?.photoURL || '';
  const connectedHandle =
    state.socials.find((s) => s.enabled && s.handle)?.handle ||
    (user?.email ? user.email.split('@')[0] : '@meei.creator');
  const publicUserId =
    meeiPublicId || (user?.uid ? user.uid.slice(0, 8).toUpperCase() : 'IN-MEEI01');

  const latestApplication = existingApplications[0] || null;

  const generateUniqueReferralLink = useCallback(() => {
    const cleanId = publicUserId.replace(/[^A-Z0-9]/gi, '').slice(0, 8) || 'MEEI';
    const nonce = `${Date.now().toString(36).slice(-4)}${Math.random()
      .toString(36)
      .substring(2, 6)}`.toUpperCase();
    return `https://meei.app/join?ref=${cleanId}-${nonce}`;
  }, [publicUserId]);

  const [referralLink, setReferralLink] = useState<string>(() =>
    generateUniqueReferralLink()
  );

  // Auto-generate a fresh unique referral link whenever the user opens Referral Center
  useEffect(() => {
    if (activeScreen === 'REFERRAL_COMMISSION') {
      setReferralLink(generateUniqueReferralLink());
    }
  }, [activeScreen, generateUniqueReferralLink]);

  const mySaCredits = useMemo(() => {
    const candidates = new Set([
      publicUserId.toUpperCase(),
      (user?.uid || '').toUpperCase(),
      'IN-MEEI01',
    ]);
    return saWalletCredits.filter((c) => candidates.has(c.targetUserId.toUpperCase()));
  }, [saWalletCredits, publicUserId, user?.uid]);

  const creditedBeansTotal = mySaCredits
    .filter((c) => c.creditKind === 'BEANS_SALARY')
    .reduce((sum, c) => sum + c.amount, 0);
  const approvedSalaryTotal = mySaCredits
    .filter((c) => c.creditKind === 'SALARY_APPROVAL')
    .reduce((sum, c) => sum + c.amount, 0);
  const creditedReferralBeans = mySaCredits
    .filter((c) => c.creditKind === 'REFERRAL_COMMISSION')
    .reduce((sum, c) => sum + c.amount, 0);
  const creditedDiamonds = mySaCredits
    .filter((c) => c.creditKind === 'DIAMONDS')
    .reduce((sum, c) => sum + c.amount, 0);

  const renderStatusText = (
    status: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED'
  ) => {
    const colorMap = {
      PENDING: 'text-amber-300',
      APPROVED: 'text-sky-300',
      PAID: 'text-emerald-300',
      REJECTED: 'text-rose-300',
    };
    const Icon =
      status === 'PENDING'
        ? Clock
        : status === 'APPROVED'
          ? CheckCircle2
          : status === 'PAID'
            ? ShieldCheck
            : XCircle;
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-bold tracking-wide ${colorMap[status]}`}
      >
        <Icon className="w-3 h-3 shrink-0" />
        <span>{status}</span>
      </span>
    );
  };

  const renderProgress = (
    label: string,
    current: number,
    target: number,
    unit: string,
    helper?: string
  ) => {
    const pct = Math.min(
      100,
      Math.max(0, Math.round((current / Math.max(1, target)) * 100))
    );
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#FBF6EF]">{label}</span>
          <span className="font-bold text-[#FFF0B8] tabular-nums">
            {current} / {target} {unit} ({pct}%)
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#120F0D] border border-white/10 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background:
                'linear-gradient(90deg, #F8E29C 0%, #D8A63E 50%, #9C6D16 100%)',
            }}
          />
        </div>
        {helper && <p className="text-[10.5px] text-[#9E9387]">{helper}</p>}
      </div>
    );
  };

  const handlePremiumSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPremium(true);
    try {
      const saved = await onSubmitPremiumApplication(
        premiumCategory,
        premiumNote
      );
      if (saved) {
        onShowToast('Premium application submitted for review');
      }
    } finally {
      setSubmittingPremium(false);
    }
  };

  return (
    <div
      className="relative w-full h-full flex flex-col overflow-hidden text-[#FBF6EF]"
      style={{ backgroundColor: '#171311' }}
    >
      {/* Top Creator Center Header + Profile Link */}
      <div className="shrink-0 px-3.5 pt-10 pb-2 bg-[#171311] border-b border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={
              activeScreen === 'HOME'
                ? onBackToProfile
                : () => setActiveScreen('HOME')
            }
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-full bg-[#241E1A] border border-white/10 text-xs font-semibold text-[#FBF6EF] hover:bg-[#2D2520] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{activeScreen === 'HOME' ? 'Profile' : 'Home'}</span>
          </button>

          <div className="min-w-0 text-center">
            <h1 className="font-serif text-sm font-bold text-[#FBF6EF] truncate">
              Creator Center
            </h1>
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D8CFC4] shrink-0">
            <Lock className="w-3 h-3 text-[#E6B84C]" />
            <span>Synced</span>
          </span>
        </div>

        {/* 8-Screen Horizontal Rail */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SCREEN_TABS.map((tab) => {
            const active = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveScreen(tab.id)}
                className={`px-3 py-1.5 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 transition-all min-h-[32px] ${
                  active
                    ? 'golden-shine-btn'
                    : 'bg-[#241E1A] border border-white/10 text-[#D8CFC4] hover:bg-[#2D2520]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Screen Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3.5">
        {userModeration && userModeration.banStatus !== 'ACTIVE' && (
          <div className="p-3 rounded-2xl bg-rose-950/75 border border-rose-400/50 text-rose-100 text-xs space-y-0.5">
            <div className="font-extrabold">
              SA Moderation Notice: {userModeration.banStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10.5px] text-rose-200/85">
              {userModeration.warningText || 'Contact MEEi SA Admin for review.'}
            </div>
          </div>
        )}
        {activeScreen === 'HOME' && (
          <>
            {/* Connected User Profile Summary */}
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-[#E6B84C] shrink-0">
                  <ResilientImage
                    src={connectedAvatar}
                    alt={connectedName}
                    fallbackLabel={connectedName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-bold text-[#FBF6EF] truncate">
                      {connectedName}
                    </h2>
                    {profile.verified && (
                      <BadgeCheck className="w-4 h-4 text-[#2D8CFF] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#D8CFC4] truncate">
                    {connectedHandle} · ID #{publicUserId}
                  </p>
                  {user?.email && (
                    <p className="text-[10.5px] text-[#9E9387] truncate">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-[#9E9387]">
                    Membership &amp; Theme
                  </p>
                  <p className="text-xs font-bold text-[#FBF6EF]">
                    {isVipSubscribed
                      ? 'Golden VIP Active'
                      : 'Standard Creator'}{' '}
                    · {theme.name}
                  </p>
                </div>

                {isVipSubscribed ? (
                  <span className="golden-shine-btn px-3 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0">
                    <Crown className="w-3 h-3" />
                    <span>VIP SHINE</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenVipUpgrade}
                    className="golden-shine-btn px-3 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Upgrade VIP</span>
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                {onOpenSvipPanel && (
                  <button
                    type="button"
                    onClick={onOpenSvipPanel}
                    className="flex-1 min-h-[38px] rounded-xl bg-[#241E1A] border border-[#E6B84C]/40 px-3 py-1.5 text-[11px] font-bold text-[#FFF0B8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Open SVIP Panel</span>
                  </button>
                )}
                {isAdmin && onOpenAdminPanel && (
                  <button
                    type="button"
                    onClick={onOpenAdminPanel}
                    className="flex-1 min-h-[38px] rounded-xl golden-shine-btn px-3 py-1.5 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>SA Admin Console</span>
                  </button>
                )}
              </div>

              {onOpenCreatorStudio && (
                <button
                  type="button"
                  onClick={onOpenCreatorStudio}
                  className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#2b170e] via-[#3a1d11] to-[#2b170e] border border-[#f5d680]/45 px-3.5 py-2 flex items-center justify-between text-left hover:border-[#f5d680]/80 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#e11d48]/20 border border-[#e11d48]/50 text-[#ff4d6d] flex items-center justify-center shrink-0">
                      <Video className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#FCE9B2] truncate">
                        Creator Studio · Go Live &amp; PK
                      </p>
                      <p className="text-[10px] text-[#D8CFC4] truncate">
                        1V1 PK, Multi PK, Audio Room &amp; Private Stage
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#f5d680] shrink-0" />
                </button>
              )}
            </section>

            {/* 4 KPI Tiles */}
            <section className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveScreen('BEANS_HISTORY')}
                className="p-3 rounded-2xl bg-[#241E1A] border border-[#E6B84C]/35 text-left flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between">
                  <Sparkles className="w-4 h-4 text-[#FFF0B8]" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#9E9387]" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#D8CFC4]">
                    Beans Balance
                  </p>
                  <p className="text-base font-extrabold text-[#FFF0B8] tabular-nums mt-0.5">
                    {creditedBeansTotal.toLocaleString()} Beans
                  </p>
                  <p className="text-[10px] text-[#9E9387] tabular-nums">
                    Ref ₹{(creditedBeansTotal * APPROVED_BEAN_REFERENCE_RATE_INR).toFixed(2)} · 💎 {creditedDiamonds.toLocaleString()}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('LIVE_TARGETS')}
                className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 text-left flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between">
                  <Calendar className="w-4 h-4 text-[#FBF6EF]" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#9E9387]" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#D8CFC4]">
                    Live Streaming Days
                  </p>
                  <p className="text-base font-extrabold text-[#FBF6EF] tabular-nums mt-0.5">
                    14 / 20 Days
                  </p>
                  <p className="text-[10px] text-[#9E9387]">
                    Min 60m/day rule
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('LIVE_TARGETS')}
                className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 text-left flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between">
                  <Clock className="w-4 h-4 text-[#FBF6EF]" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#9E9387]" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#D8CFC4]">
                    Eligible Live Hours
                  </p>
                  <p className="text-base font-extrabold text-[#FBF6EF] tabular-nums mt-0.5">
                    26.5 hrs
                  </p>
                  <p className="text-[10px] text-[#9E9387]">Target: 40 hrs</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('SALARY_REPORT')}
                className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 text-left flex flex-col justify-between min-h-[104px]"
              >
                <div className="flex items-center justify-between">
                  <Banknote className="w-4 h-4 text-[#FBF6EF]" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#9E9387]" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#D8CFC4]">
                    Monthly Salary
                  </p>
                  <p className="text-sm font-extrabold text-[#FBF6EF] mt-0.5">
                    {approvedSalaryTotal > 0
                      ? `₹${approvedSalaryTotal.toLocaleString()} Approved`
                      : 'Pending Audit'}
                  </p>
                  <p className="text-[10px] text-[#9E9387]">
                    SA Admin Verified
                  </p>
                </div>
              </button>
            </section>

            {/* Monthly Targets Progress */}
            <section className="p-3.5 rounded-2xl bg-[#241E1A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#FBF6EF]">
                  December 2026 Cycle
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveScreen('LIVE_TARGETS')}
                  className="text-[11px] font-semibold text-[#D8CFC4] inline-flex items-center gap-1"
                >
                  <span>Details</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              {renderProgress('Valid Streaming Days', 14, 20, 'days')}
              {renderProgress('Eligible Live Hours', 26.5, 40, 'hrs')}
              {renderProgress('Monthly Gift Beans', 0, 10000, 'Beans')}
            </section>

            {/* Modules Directory */}
            <section className="space-y-2">
              <h3 className="text-sm font-bold text-[#FBF6EF]">
                Creator Center Modules
              </h3>
              {[
                {
                  id: 'BEANS_HISTORY' as const,
                  title: 'Beans & Earnings History',
                  sub: 'Gift Beans ledger · ₹0.50/Bean ref rate',
                  icon: Sparkles,
                },
                {
                  id: 'LIVE_TARGETS' as const,
                  title: 'Live Activity & Monthly Targets',
                  sub: '14/20 days · 26.5/40 hrs',
                  icon: Video,
                },
                {
                  id: 'PREMIUM_ELIGIBILITY' as const,
                  title: 'Premium Eligibility & Application',
                  sub: latestApplication
                    ? 'Application queued for Admin review'
                    : 'Eligible to apply for Premium Creator',
                  icon: Award,
                },
                {
                  id: 'SALARY_REPORT' as const,
                  title: 'Monthly Live Salary Report',
                  sub: 'Server-audited monthly statements',
                  icon: FileSpreadsheet,
                },
                {
                  id: 'WITHDRAWAL_HISTORY' as const,
                  title: 'Withdrawal History',
                  sub: 'Payout audit log',
                  icon: Wallet,
                },
                {
                  id: 'SUBSCRIPTION_BENEFITS' as const,
                  title: 'Subscription & Creator Benefits',
                  sub: isVipSubscribed
                    ? 'Golden VIP active'
                    : 'Standard tier perks',
                  icon: ShieldCheck,
                },
                {
                  id: 'REFERRAL_COMMISSION' as const,
                  title: 'Referral Center',
                  sub: '2 direct invited creators · 2,760 Beans',
                  icon: UserCheck,
                },
              ].map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveScreen(mod.id)}
                    className="w-full p-3 rounded-2xl bg-[#241E1A] hover:bg-[#2D2520] border border-white/10 flex items-center gap-3 text-left transition-colors min-h-[56px]"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#2D2520] border border-white/10 flex items-center justify-center text-[#FFF0B8] shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#FBF6EF] truncate">
                        {mod.title}
                      </p>
                      <p className="text-[10.5px] text-[#9E9387] truncate mt-0.5">
                        {mod.sub}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9E9387] shrink-0" />
                  </button>
                );
              })}
            </section>
          </>
        )}

        {activeScreen === 'BEANS_HISTORY' && (
          <>
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-3">
              <div>
                <p className="text-[10px] font-semibold text-[#D8CFC4]">
                  Beans Wallet Summary
                </p>
                <h2 className="text-xl font-extrabold text-[#FBF6EF] tabular-nums mt-0.5">
                  0 Beans
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#171311] border border-white/10">
                  <p className="text-[10px] text-[#9E9387]">
                    Pending Settlement
                  </p>
                  <p className="text-xs font-bold text-[#FBF6EF] tabular-nums mt-0.5">
                    0 Beans
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#171311] border border-white/10">
                  <p className="text-[10px] text-[#9E9387]">Lifetime Earned</p>
                  <p className="text-xs font-bold text-[#FBF6EF] tabular-nums mt-0.5">
                    0 Beans
                  </p>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#171311] border border-[#E6B84C]/35 flex items-start gap-2">
                <Tag className="w-3.5 h-3.5 text-[#FFF0B8] shrink-0 mt-0.5" />
                <p className="text-[10.5px] text-[#D8CFC4] leading-snug">
                  Approved reference rate: ₹
                  {APPROVED_BEAN_REFERENCE_RATE_INR.toFixed(2)} per Bean. Actual
                  balances are server-authoritative.
                </p>
              </div>
            </section>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                ['ALL', 'PENDING', 'APPROVED', 'PAID', 'REJECTED'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBeansFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-bold border transition-colors ${
                    beansFilter === st
                      ? 'bg-[#2D2520] border-[#E6B84C] text-[#FFF0B8]'
                      : 'bg-[#241E1A] border-white/10 text-[#9E9387]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {LEDGER_ENTRIES.filter(
                (item) => beansFilter === 'ALL' || item.status === beansFilter
              ).map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#FBF6EF]">
                        {item.title}
                      </p>
                      <p className="text-[10.5px] text-[#9E9387] mt-0.5">
                        {item.sourceLabel} · {item.recordedAtLabel}
                      </p>
                    </div>
                    {renderStatusText(item.status)}
                  </div>
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] tabular-nums">
                    <span className="font-extrabold text-[#FFF0B8]">
                      +{item.beansAmount} Beans
                    </span>
                    <span className="text-[#D8CFC4]">
                      Ref ₹
                      {(
                        item.beansAmount * APPROVED_BEAN_REFERENCE_RATE_INR
                      ).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#9E9387]">{item.note}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {activeScreen === 'LIVE_TARGETS' && (
          <>
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-3">
              <h2 className="text-sm font-bold text-[#FBF6EF]">
                Broadcast Qualification Rules
              </h2>
              {renderProgress(
                'Valid Streaming Days',
                14,
                20,
                'days',
                'Only days with >= 60 valid broadcast minutes qualify'
              )}
              {renderProgress('Eligible Live Hours', 26.5, 40, 'hrs')}
              {renderProgress('Monthly Gift Beans Milestone', 0, 10000, 'Beans')}
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-[#FBF6EF]">
                Recent Broadcast Sessions
              </h3>
              {RECENT_SESSIONS.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#FBF6EF]">
                        {s.dateLabel}
                      </p>
                      <p className="text-[10.5px] text-[#9E9387]">
                        {s.roomTypeLabel}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                        s.validForSalary ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {s.validForSalary ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertCircle className="w-3 h-3" />
                      )}
                      <span>
                        {s.validForSalary ? 'Eligible (>= 60m)' : 'Below 60m'}
                      </span>
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] tabular-nums">
                    <span className="text-[#D8CFC4]">
                      Duration: {s.durationMinutes} mins (
                      {(s.durationMinutes / 60).toFixed(2)} hrs)
                    </span>
                    <span className="font-bold text-[#FFF0B8]">
                      Gifts: {s.beansReceived} Beans
                    </span>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {activeScreen === 'PREMIUM_ELIGIBILITY' && (
          <>
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#FBF6EF]">
                  Eligible to Apply
                </h2>
                <Award className="w-4 h-4 text-[#FFF0B8]" />
              </div>
              <p className="text-[11px] leading-relaxed text-[#D8CFC4]">
                Connected to {connectedName} ({connectedHandle}). Final
                eligibility and verification approval are managed by MEEi Admin.
              </p>
            </section>

            <section className="p-3.5 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2.5">
              <h3 className="text-sm font-bold text-[#FBF6EF]">
                Qualification Checklist
              </h3>
              {[
                {
                  label: '18+ Age & Account Age (>= 13 days)',
                  detail: '42 days · Required >= 13 days',
                },
                {
                  label: 'Valid Streaming Days This Cycle',
                  detail: '14 days · Required >= 12 days',
                },
                {
                  label: 'Eligible Broadcast Hours',
                  detail: '26.5 hrs · Required >= 20.0 hrs',
                },
                {
                  label: 'Zero Community Guideline Strikes',
                  detail: '0 strikes · Clean standing',
                },
              ].map((c) => (
                <div
                  key={c.label}
                  className="flex items-start gap-2.5 pb-2 border-b border-white/10 last:border-b-0 last:pb-0"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#FBF6EF]">
                      {c.label}
                    </p>
                    <p className="text-[10.5px] text-[#9E9387] mt-0.5">
                      {c.detail}
                    </p>
                  </div>
                </div>
              ))}
            </section>

            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-[#FBF6EF]">
                Submit Request for Admin Review
              </h3>

              {latestApplication ? (
                <div className="p-3 rounded-xl bg-[#171311] border border-[#E6B84C]/40 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FFF0B8]">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Status: {latestApplication.status}</span>
                  </div>
                  <p className="text-[11px] text-[#D8CFC4]">
                    Category: {latestApplication.category} · ID:{' '}
                    {latestApplication.id}
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePremiumSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#D8CFC4] mb-1">
                      Primary Live Category
                    </label>
                    <input
                      type="text"
                      required
                      value={premiumCategory}
                      onChange={(e) => setPremiumCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#171311] border border-white/10 text-xs text-[#FBF6EF] outline-none focus:border-[#E6B84C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#D8CFC4] mb-1">
                      Optional Note for Creator Operations
                    </label>
                    <textarea
                      rows={2}
                      value={premiumNote}
                      onChange={(e) => setPremiumNote(e.target.value)}
                      placeholder="Share schedule or content highlights..."
                      className="w-full px-3 py-2 rounded-xl bg-[#171311] border border-white/10 text-xs text-[#FBF6EF] outline-none focus:border-[#E6B84C]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingPremium}
                    className="w-full min-h-[44px] golden-shine-btn rounded-full text-xs font-extrabold disabled:opacity-60"
                  >
                    {submittingPremium
                      ? 'Submitting Request...'
                      : 'Apply for Premium Creator'}
                  </button>
                </form>
              )}
            </section>
          </>
        )}

        {activeScreen === 'SALARY_REPORT' && (
          <>
            <div className="p-3 rounded-2xl bg-[#2D2520] border border-[#E6B84C]/35 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#FFF0B8] shrink-0 mt-0.5" />
              <p className="text-[10.5px] leading-relaxed text-[#D8CFC4]">
                Salary is computed and approved by MEEi backend only.
                Subscription income and gift Beans accounting remain strictly
                separate.
              </p>
            </div>

            <div className="space-y-2.5">
              {SALARY_REPORTS.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#FBF6EF]">
                      {rep.monthLabel}
                    </h3>
                    {renderStatusText(rep.status)}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                    <div className="p-2 rounded-xl bg-[#171311] border border-white/10">
                      <p className="text-[9.5px] text-[#9E9387]">Days</p>
                      <p className="text-xs font-bold text-[#FBF6EF] mt-0.5">
                        {rep.eligibleDays}
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-[#171311] border border-white/10">
                      <p className="text-[9.5px] text-[#9E9387]">Hours</p>
                      <p className="text-xs font-bold text-[#FBF6EF] mt-0.5">
                        {rep.eligibleHours} hrs
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-[#171311] border border-white/10">
                      <p className="text-[9.5px] text-[#9E9387]">Beans</p>
                      <p className="text-xs font-bold text-[#FBF6EF] mt-0.5">
                        {rep.qualifiedBeans}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    <p className="text-sm font-extrabold text-[#FFF0B8] tabular-nums">
                      {rep.netSalaryInr === null
                        ? 'Pending Backend Calculation'
                        : `₹${rep.netSalaryInr.toFixed(2)}`}
                    </p>
                    <p className="text-[10.5px] text-[#D8CFC4] mt-0.5">
                      {rep.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {activeScreen === 'WITHDRAWAL_HISTORY' && (
          <>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                ['ALL', 'PENDING', 'APPROVED', 'PAID', 'REJECTED'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setWithdrawalFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-bold border transition-colors ${
                    withdrawalFilter === st
                      ? 'bg-[#2D2520] border-[#E6B84C] text-[#FFF0B8]'
                      : 'bg-[#241E1A] border-white/10 text-[#9E9387]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {WITHDRAWALS.filter(
                (w) =>
                  withdrawalFilter === 'ALL' || w.status === withdrawalFilter
              ).map((wd) => (
                <div
                  key={wd.id}
                  className="p-3.5 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] text-[#9E9387]">
                        {wd.requestedAtLabel}
                      </p>
                      <h3 className="text-sm font-bold text-[#FBF6EF]">
                        {wd.referenceCode}
                      </h3>
                    </div>
                    {renderStatusText(wd.status)}
                  </div>
                  <div className="space-y-1 text-[11px] pt-1.5 border-t border-white/10 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[#9E9387]">Beans Debited</span>
                      <span className="font-semibold text-[#FBF6EF]">
                        {wd.beansDebited} Beans
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9E9387]">Reference Value</span>
                      <span className="font-extrabold text-[#FFF0B8]">
                        ₹{wd.referenceInrValue.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9E9387]">Destination</span>
                      <span className="font-semibold text-[#FBF6EF]">
                        {wd.payoutMethodLabel} ({wd.maskedDestination})
                      </span>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-[#D8CFC4] pt-1.5 border-t border-white/10">
                    {wd.remarks}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        {activeScreen === 'SUBSCRIPTION_BENEFITS' && (
          <>
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold text-[#D8CFC4]">
                    Membership Status
                  </p>
                  <h2 className="text-base font-bold text-[#FBF6EF]">
                    {connectedName}
                  </h2>
                </div>
                {isVipSubscribed ? (
                  <span className="golden-shine-btn px-3 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>VIP SHINE</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenVipUpgrade}
                    className="golden-shine-btn px-3 py-1.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Join Golden VIP</span>
                  </button>
                )}
              </div>
              <div className="p-2.5 rounded-xl bg-[#171311] border border-[#E6B84C]/35 flex items-start gap-2">
                <Layers className="w-4 h-4 text-[#FFF0B8] shrink-0 mt-0.5" />
                <p className="text-[10.5px] leading-snug text-[#D8CFC4]">
                  Subscription memberships (Golden VIP), Gift Beans (₹0.50/Bean
                  reference rate), and Monthly Live Salary are strictly
                  separated in MEEi accounting.
                </p>
              </div>
            </section>

            <section className="space-y-2">
              {[
                {
                  title: 'VIP User ID Privilege (2x / Month)',
                  req: 'Golden VIP · Own Country Only',
                  desc: 'Change your User ID twice every month — switch between own country User IDs only.',
                  icon: Sparkles,
                  unlocked: isVipSubscribed,
                },
                {
                  title: '10 Mins/Day Creator Video Call + Top-Up',
                  req: 'Golden VIP · ₹100 / 20 Mins Extra',
                  desc: 'Get 10 mins/day video call with subscribed creator. After 10 mins finish, buy 20 extra mins for ₹100.',
                  icon: Video,
                  unlocked: isVipSubscribed,
                },
                {
                  title: 'VIP Golden Shine Badge on Profile',
                  req: 'Golden VIP Membership',
                  desc: 'Displays glowing VIP Golden Shine badge beside your profile name and inside Direct Inbox.',
                  icon: Crown,
                  unlocked: isVipSubscribed,
                },
                {
                  title: 'Direct Inbox Message Access',
                  req: 'Golden VIP Membership',
                  desc: 'Send private direct inbox messages directly with priority delivery.',
                  icon: UserCheck,
                  unlocked: isVipSubscribed,
                },
                {
                  title: 'Creator Center Performance View',
                  req: 'Active Creator Account',
                  desc: 'Read-only view of valid live days, eligible broadcast hours, and server-audited reports.',
                  icon: BarChart3,
                  unlocked: true,
                },
                {
                  title: 'Monthly Live Salary Program',
                  req: 'Cycle Targets & Admin Audit',
                  desc: 'Eligible for backend salary review when live days & eligible hours meet cycle rules.',
                  icon: Wallet,
                  unlocked: true,
                },
                {
                  title: 'Anti-Tamper Read-Only Ledger',
                  req: 'Backend Rules Enforced',
                  desc: 'Beans, salary, withdrawal status, and verification flags cannot be altered on client.',
                  icon: Lock,
                  unlocked: true,
                },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.title}
                    className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-8 h-8 rounded-full bg-[#2D2520] border border-white/10 flex items-center justify-center shrink-0 ${
                          b.unlocked ? 'text-[#FFF0B8]' : 'text-[#9E9387]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#FBF6EF]">
                          {b.title}
                        </p>
                        <p className="text-[10px] text-[#9E9387]">{b.req}</p>
                      </div>
                      <span
                        className={`text-[10px] font-bold ${
                          b.unlocked ? 'text-emerald-300' : 'text-[#9E9387]'
                        }`}
                      >
                        {b.unlocked ? 'ACTIVE' : 'LOCKED'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#D8CFC4] leading-snug">
                      {b.desc}
                    </p>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {activeScreen === 'REFERRAL_COMMISSION' && (
          <>
            {/* Auto-Generating Unique Referral Link + Copy Link */}
            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-[#E6B84C]/45 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#FFF0B8]">
                    Unique Referral Link (Auto-Generated)
                  </h2>
                  <p className="text-[10.5px] text-[#D8CFC4]">
                    A fresh unique invite link is generated automatically every time you open Referral Center.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReferralLink(generateUniqueReferralLink());
                    onShowToast('Generated fresh unique referral link');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#171311] border border-[#E6B84C]/40 text-[10px] font-bold text-[#FFF0B8] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>New Link</span>
                </button>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#171311] border border-white/15">
                <span className="flex-1 text-[11px] font-mono text-[#FFF0B8] truncate select-all">
                  {referralLink}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextWithFallback(referralLink);
                    onShowToast(ok ? 'Referral link copied!' : 'Copy unavailable');
                  }}
                  className="golden-shine-btn px-3 py-1.5 rounded-lg text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Link</span>
                </button>
              </div>
            </section>

            <section className="p-3.5 rounded-2xl bg-[#2D2520] border border-[#E6B84C]/35 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-[#FBF6EF]">
                  Personally Invited Creators ({DIRECT_REFERRALS.length})
                </h2>
                <p className="text-[10.5px] text-[#D8CFC4] mt-0.5">
                  Direct invites only · Server-computed commissions
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                <div className="p-2.5 rounded-xl bg-[#171311] border border-[#E6B84C]/30">
                  <p className="text-[9.5px] text-[#9E9387]">Total</p>
                  <p className="text-xs font-extrabold text-[#FFF0B8] mt-0.5">
                    {(2760 + creditedReferralBeans).toLocaleString()} B
                  </p>
                  <p className="text-[10px] text-[#D8CFC4]">
                    ₹{((2760 + creditedReferralBeans) * APPROVED_BEAN_REFERENCE_RATE_INR).toFixed(2)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#171311] border border-white/10">
                  <p className="text-[9.5px] text-[#9E9387]">Pending</p>
                  <p className="text-xs font-extrabold text-[#FBF6EF] mt-0.5">
                    920 B
                  </p>
                  <p className="text-[10px] text-[#D8CFC4]">₹460.00</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#171311] border border-emerald-400/30">
                  <p className="text-[9.5px] text-[#9E9387]">Payable</p>
                  <p className="text-xs font-extrabold text-emerald-300 mt-0.5">
                    {(1840 + creditedReferralBeans).toLocaleString()} B
                  </p>
                  <p className="text-[10px] text-[#D8CFC4]">
                    ₹{((1840 + creditedReferralBeans) * APPROVED_BEAN_REFERENCE_RATE_INR).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {DIRECT_REFERRALS.map((c) => (
                  <div
                    key={c.creatorId}
                    className="p-3 rounded-2xl bg-[#241E1A] border border-white/10 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#FBF6EF]">
                          {c.displayName}
                        </p>
                        <p className="text-[10px] text-[#9E9387]">
                          {c.handle} · Joined {c.joinedDateIso}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-xs font-extrabold text-[#FFF0B8]">
                          +{c.serverComputedCommissionBeans.toLocaleString()} B
                        </p>
                        <p
                          className={`text-[10px] font-bold ${
                            c.payoutStatus === 'PAYABLE_READY'
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {c.payoutStatus === 'PAYABLE_READY'
                            ? 'PAYABLE'
                            : 'PENDING'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10.5px] tabular-nums">
                      <span className="text-[#D8CFC4]">
                        {c.referredCreatorBeansEarned.toLocaleString()} /{' '}
                        {c.milestoneTargetBeans.toLocaleString()} B
                      </span>
                      <span className="font-bold text-[#FFF0B8]">
                        {c.commissionProgressPct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-[#171311] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${c.commissionProgressPct}%`,
                          background:
                            'linear-gradient(90deg, #F8E29C 0%, #D8A63E 50%, #9C6D16 100%)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Bottom Quick Bar inside Creator Center */}
      <div className="shrink-0 bg-[#171311] border-t border-white/10 px-2 py-1.5 grid grid-cols-5 gap-1">
        {(
          [
            { id: 'HOME', label: 'Home', icon: LayoutGrid },
            { id: 'BEANS_HISTORY', label: 'Beans', icon: Sparkles },
            { id: 'LIVE_TARGETS', label: 'Live', icon: Video },
            { id: 'SALARY_REPORT', label: 'Salary', icon: FileSpreadsheet },
            { id: 'SUBSCRIPTION_BENEFITS', label: 'Perks', icon: Crown },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveScreen(item.id)}
              className={`py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold transition-colors ${
                active
                  ? 'bg-[#2D2520] text-[#FFF0B8]'
                  : 'text-[#9E9387] hover:text-[#D8CFC4]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
