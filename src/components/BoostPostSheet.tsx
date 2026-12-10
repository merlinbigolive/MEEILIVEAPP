import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Megaphone,
  Plus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
} from '../firebase';
import { ResilientImage } from './ResilientImage';

export interface BoostablePostOption {
  id: string;
  title: string;
  mediaType: AdPostMediaType;
  thumbnail?: string;
}

interface BoostPostSheetProps {
  initialPost?: BoostablePostOption | null;
  availablePosts: BoostablePostOption[];
  userAdPromotions: AdPromotionRecord[];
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
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const GLOBAL_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'UAE',
  'Canada',
  'Australia',
  'Singapore',
  'Indonesia',
  'Germany',
  'France',
  'Japan',
  'Brazil',
  'Saudi Arabia',
  'Malaysia',
  'Nepal',
  'Bangladesh',
];

const INDIA_CITIES = [
  'Mumbai',
  'Delhi NCR',
  'Bengaluru',
  'Hyderabad',
  'Kolkata',
  'Chennai',
  'Pune',
  'Jaipur',
  'Ahmedabad',
  'Lucknow',
  'Chandigarh',
  'Surat',
];

const GLOBAL_CITIES = [
  'Dubai',
  'London',
  'New York',
  'Toronto',
  'Singapore',
  'Sydney',
  'Tokyo',
  'Jakarta',
  'Berlin',
  'Paris',
];

const GENDER_OPTIONS = ['All', 'Female', 'Male', 'Other'];

const BUDGET_PRESETS = [199, 499, 999, 2499];

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const BoostPostSheet: React.FC<BoostPostSheetProps> = ({
  initialPost,
  availablePosts,
  userAdPromotions,
  onSubmitAdPromotion,
  onClose,
  onShowToast,
}) => {
  const [selectedPostId, setSelectedPostId] = useState<string>(
    initialPost?.id || availablePosts[0]?.id || 'post_default'
  );
  const selectedPost = useMemo(
    () =>
      availablePosts.find((p) => p.id === selectedPostId) ||
      initialPost || {
        id: 'post_default',
        title: 'Creator Spotlight Post',
        mediaType: 'post' as AdPostMediaType,
      },
    [availablePosts, selectedPostId, initialPost]
  );

  const [scopeType, setScopeType] = useState<AdScopeType>('own_country');
  const [selectedCountries, setSelectedCountries] = useState<string[]>(['India']);
  const [selectedCities, setSelectedCities] = useState<string[]>(['Mumbai', 'Delhi NCR']);
  const [customCityInput, setCustomCityInput] = useState('');

  const [ageMin, setAgeMin] = useState<number>(18);
  const [ageMax, setAgeMax] = useState<number>(35);
  const [genders, setGenders] = useState<string[]>(['All']);

  const [startAt, setStartAt] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 15 * 60 * 1000))
  );
  const [endAt, setEndAt] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
  );

  const [budgetInr, setBudgetInr] = useState<number>(499);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'wallet'>('upi');
  const [submitting, setSubmitting] = useState(false);

  const cityPool = useMemo(
    () => (scopeType === 'global' ? [...INDIA_CITIES, ...GLOBAL_CITIES] : INDIA_CITIES),
    [scopeType]
  );

  const estimatedReach = useMemo(() => {
    const scopeMultiplier =
      scopeType === 'global' ? 22 : scopeType === 'own_country' ? 16 : 12;
    return Math.round(Math.max(99, budgetInr) * scopeMultiplier);
  }, [budgetInr, scopeType]);

  const handleChangeScope = (next: AdScopeType) => {
    setScopeType(next);
    if (next === 'own_country') {
      setSelectedCountries(['India']);
      setSelectedCities([]);
    } else if (next === 'specific_cities') {
      setSelectedCountries(['India']);
      if (selectedCities.length === 0) {
        setSelectedCities(['Mumbai', 'Delhi NCR']);
      }
    } else {
      setSelectedCountries(['India', 'United States', 'UAE', 'United Kingdom']);
    }
  };

  const toggleCountry = (country: string) => {
    setSelectedCountries((prev) => {
      if (prev.includes(country)) {
        return prev.length > 1 ? prev.filter((c) => c !== country) : prev;
      }
      return [...prev, country];
    });
  };

  const toggleCity = (city: string) => {
    setSelectedCities((prev) =>
      prev.includes(city) ? prev.filter((c) => c !== city) : [...prev, city]
    );
  };

  const handleAddCustomCity = () => {
    const clean = customCityInput.trim();
    if (!clean) return;
    if (!selectedCities.includes(clean)) {
      setSelectedCities((prev) => [...prev, clean]);
    }
    setCustomCityInput('');
  };

  const toggleGender = (g: string) => {
    if (g === 'All') {
      setGenders(['All']);
      return;
    }
    setGenders((prev) => {
      const withoutAll = prev.filter((x) => x !== 'All');
      const next = withoutAll.includes(g)
        ? withoutAll.filter((x) => x !== g)
        : [...withoutAll, g];
      return next.length === 0 ? ['All'] : next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitAdPromotion) return;

    const startMs = new Date(startAt).getTime();
    const endMs = new Date(endAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      onShowToast('End date & time must be after start date & time');
      return;
    }
    if (scopeType === 'specific_cities' && selectedCities.length === 0) {
      onShowToast('Select at least 1 city for specific city targeting');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitAdPromotion({
        postId: selectedPost.id,
        postTitle: selectedPost.title,
        postMediaType: selectedPost.mediaType,
        postThumbnail: selectedPost.thumbnail,
        scopeType,
        countries:
          scopeType === 'own_country'
            ? ['India']
            : selectedCountries.length > 0
              ? selectedCountries
              : ['India'],
        cities: scopeType === 'own_country' ? [] : selectedCities,
        ageMin,
        ageMax: Math.max(ageMin, ageMax),
        genders,
        startAtIso: startAt.replace('T', ' '),
        endAtIso: endAt.replace('T', ' '),
        budgetInr,
        estimatedReach,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-2">
      {/* Sheet Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h4 className="font-serif text-base font-bold text-white truncate">
              Boost Post · Paid Promotion
            </h4>
            <p className="text-[10.5px] text-amber-200/75 truncate">
              Choose location, age, gender, schedule &amp; submit for Admin approval
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full bg-stone-800 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* 1. Select Post */}
        <div className="p-3 rounded-2xl bg-stone-950 border border-white/10 space-y-2">
          <label className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 block">
            1. Select Post / Video to Boost
          </label>
          <div className="flex items-center gap-2.5">
            {selectedPost.thumbnail && (
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/15">
                <ResilientImage
                  src={selectedPost.thumbnail}
                  alt={selectedPost.title}
                  fallbackLabel={selectedPost.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <select
              value={selectedPost.id}
              onChange={(e) => setSelectedPostId(e.target.value)}
              className="flex-1 min-w-0 rounded-xl bg-stone-900 border border-white/15 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-amber-400"
            >
              {availablePosts.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.mediaType === 'reel' ? 'Reel' : p.mediaType === 'long_video' ? 'Video' : 'Post'}]{' '}
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2. Target Location (Own Country / Specific Cities / Global) */}
        <div className="p-3 rounded-2xl bg-stone-950 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              <span>2. Where to Show Ad</span>
            </span>
            <span className="text-[10px] text-stone-400">
              {selectedCountries.length} country · {selectedCities.length || 'All'} cities
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['own_country', 'Own Country'],
                ['specific_cities', 'Specific Cities'],
                ['global', 'Global'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleChangeScope(key)}
                className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold border transition-colors ${
                  scopeType === key
                    ? 'bg-amber-400 text-stone-950 border-amber-300'
                    : 'bg-stone-900 text-stone-300 border-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {scopeType === 'global' && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-stone-400 inline-flex items-center gap-1">
                  <Globe className="w-3 h-3 text-amber-300" />
                  <span>Select Countries</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCountries([...GLOBAL_COUNTRIES])}
                  className="text-[10px] font-bold text-amber-300 hover:underline"
                >
                  Select All Countries
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
                {GLOBAL_COUNTRIES.map((country) => {
                  const active = selectedCountries.includes(country);
                  return (
                    <button
                      key={country}
                      type="button"
                      onClick={() => toggleCountry(country)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-stone-900 border-white/10 text-stone-400'
                      }`}
                    >
                      {country}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scopeType !== 'own_country' && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-semibold text-stone-400 block">
                Select Cities (tap multiple or add custom city)
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
                {Array.from(new Set([...cityPool, ...selectedCities])).map((city) => {
                  const active = selectedCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleCity(city)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-stone-900 border-white/10 text-stone-400'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={customCityInput}
                  onChange={(e) => setCustomCityInput(e.target.value)}
                  placeholder="Add any city (e.g. Indore, Dubai...)"
                  className="flex-1 min-w-0 rounded-lg bg-stone-900 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCity}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-800 border border-white/15 text-[10.5px] font-bold text-amber-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Target Age & Gender */}
        <div className="p-3 rounded-2xl bg-stone-950 border border-white/10 space-y-2.5">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
            <Users className="w-3 h-3" />
            <span>3. Audience Age &amp; Gender</span>
          </span>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['All (13–65)', 13, 65],
                ['18–24', 18, 24],
                ['25–34', 25, 34],
                ['35–44', 35, 44],
                ['45+', 45, 65],
              ] as const
            ).map(([label, minV, maxV]) => {
              const active = ageMin === minV && ageMax === maxV;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setAgeMin(minV);
                    setAgeMax(maxV);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                    active
                      ? 'bg-amber-400 text-stone-950 border-amber-300'
                      : 'bg-stone-900 text-stone-300 border-white/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-stone-400 block mb-0.5">Min Age</label>
              <input
                type="number"
                min={13}
                max={80}
                value={ageMin}
                onChange={(e) => {
                  const val = Math.max(13, Math.min(80, Number(e.target.value) || 13));
                  setAgeMin(val);
                  if (val > ageMax) setAgeMax(val);
                }}
                className="w-full rounded-lg bg-stone-900 border border-white/15 px-2.5 py-1.5 text-xs text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[10px] text-stone-400 block mb-0.5">Max Age</label>
              <input
                type="number"
                min={ageMin}
                max={99}
                value={ageMax}
                onChange={(e) =>
                  setAgeMax(Math.max(ageMin, Math.min(99, Number(e.target.value) || 45)))
                }
                className="w-full rounded-lg bg-stone-900 border border-white/15 px-2.5 py-1.5 text-xs text-white tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="text-[10px] text-stone-400 block mb-1">Target Gender</span>
            <div className="grid grid-cols-4 gap-1.5">
              {GENDER_OPTIONS.map((g) => {
                const active = genders.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGender(g)}
                    className={`py-1.5 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      active
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-stone-900 border-white/10 text-stone-400'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Schedule Date & Time */}
        <div className="p-3 rounded-2xl bg-stone-950 border border-white/10 space-y-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>4. Ad Start &amp; End Date/Time</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-stone-400 block mb-0.5">Start Date &amp; Time</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                required
                className="w-full rounded-lg bg-stone-900 border border-white/15 px-2.5 py-1.5 text-[11px] text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-stone-400 block mb-0.5">End Date &amp; Time</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                required
                className="w-full rounded-lg bg-stone-900 border border-white/15 px-2.5 py-1.5 text-[11px] text-white"
              />
            </div>
          </div>
        </div>

        {/* 5. Budget & Payment */}
        <div className="p-3 rounded-2xl bg-stone-950 border border-amber-400/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
              <Wallet className="w-3 h-3" />
              <span>5. Ad Budget &amp; Payment</span>
            </span>
            <span className="text-[10.5px] font-bold text-emerald-300 tabular-nums">
              Est. {estimatedReach.toLocaleString()} Reach
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBudgetInr(amt)}
                className={`py-1.5 rounded-lg text-[11px] font-extrabold border tabular-nums ${
                  budgetInr === amt
                    ? 'bg-amber-400 text-stone-950 border-amber-300'
                    : 'bg-stone-900 text-stone-200 border-white/10'
                }`}
              >
                ₹{amt}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['upi', 'UPI Instant'],
                ['card', 'Card'],
                ['wallet', 'MEEi Wallet'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPaymentMethod(key)}
                className={`py-1.5 rounded-lg text-[10px] font-bold border ${
                  paymentMethod === key
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-stone-900 border-white/10 text-stone-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-full golden-shine-btn font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            <span>
              {submitting
                ? 'Processing Payment & Submitting...'
                : `Pay ₹${budgetInr} & Submit for Admin Approval`}
            </span>
          </button>
        </div>
      </form>

      {/* Submitted Promotions Status List */}
      {userAdPromotions.length > 0 && (
        <div className="p-3 rounded-2xl bg-stone-950 border border-white/10 space-y-2">
          <h5 className="text-[10.5px] font-bold uppercase tracking-wider text-stone-400">
            My Ad Campaigns ({userAdPromotions.length})
          </h5>
          <div className="space-y-2">
            {userAdPromotions.slice(0, 5).map((ad) => (
              <div
                key={ad.promoId}
                className="p-2.5 rounded-xl bg-stone-900 border border-white/10 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{ad.postTitle}</p>
                  <p className="text-[10px] text-stone-400 truncate">
                    ₹{ad.budgetInr} · {ad.countries.slice(0, 2).join(', ')} · Ages {ad.ageMin}–{ad.ageMax}
                  </p>
                  {ad.adminNote && (
                    <p className="text-[9.5px] text-amber-200/80 truncate mt-0.5">
                      Admin: {ad.adminNote}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                    ad.status === 'APPROVED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : ad.status === 'REJECTED'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {ad.status === 'APPROVED' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : ad.status === 'REJECTED' ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  <span>
                    {ad.status === 'PENDING_ADMIN_APPROVAL' ? 'Pending' : ad.status}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
