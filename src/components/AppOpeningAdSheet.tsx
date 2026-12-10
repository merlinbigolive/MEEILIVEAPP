import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Film,
  Globe,
  Image as ImageIcon,
  MapPin,
  Search,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { WORLD_COUNTRIES, getCountryNameByCode } from '../data/countries';
import { OpeningAdRecord, OpeningAdScopeType } from '../firebase';
import {
  MAX_OPENING_AD_BYTES,
  MAX_OPENING_AD_VIDEO_SECONDS,
  ValidatedOpeningAdFile,
  saveOpeningAdBlob,
  validateOpeningAdFile,
} from '../utils/openingAdMedia';

interface AppOpeningAdSheetProps {
  open: boolean;
  onClose: () => void;
  ownerName: string;
  userOpeningAds: OpeningAdRecord[];
  onSubmitOpeningAd: (params: {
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
    localObjectUrl?: string;
  }) => Promise<OpeningAdRecord | null>;
  onShowToast: (msg: string) => void;
}

export const AppOpeningAdSheet: React.FC<AppOpeningAdSheetProps> = ({
  open,
  onClose,
  ownerName,
  userOpeningAds,
  onSubmitOpeningAd,
  onShowToast,
}) => {
  const [title, setTitle] = useState(`${ownerName} · Grand Spotlight`);
  const [scopeType, setScopeType] = useState<OpeningAdScopeType>('own_country');
  const [selectedCountries, setSelectedCountries] = useState<string[]>(['IN']);
  const [countrySearch, setCountrySearch] = useState('');
  const [days, setDays] = useState<number>(3);
  const [validatedMedia, setValidatedMedia] = useState<ValidatedOpeningAdFile | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string>('');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return WORLD_COUNTRIES.filter((c) => c.code !== 'GLOBAL').filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const budgetInr = useMemo(() => {
    const baseDaily =
      scopeType === 'global'
        ? 2999
        : scopeType === 'countries'
          ? 899 + Math.max(1, selectedCountries.length) * 399
          : 599;
    return baseDaily * days;
  }, [scopeType, selectedCountries.length, days]);

  if (!open) return null;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMediaError(null);
    setValidating(true);
    try {
      const checked = await validateOpeningAdFile(file);
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      const objUrl = URL.createObjectURL(checked.blob);
      setLocalPreviewUrl(objUrl);
      setValidatedMedia(checked);
      onShowToast(
        `${checked.mediaKind === 'video' ? 'Video' : 'Banner Photo'} ready (${(
          checked.sizeBytes /
          (1024 * 1024)
        ).toFixed(2)} MB)`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'File rejected. Max 5 MB and max 10 seconds video allowed.';
      setMediaError(msg);
      setValidatedMedia(null);
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl('');
      }
    } finally {
      setValidating(false);
    }
  };

  const toggleCountry = (code: string) => {
    setSelectedCountries((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code].slice(0, 60)
    );
  };

  const handlePayAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatedMedia) {
      setMediaError('Please upload a full-size banner photo or video (max 5 MB, max 10s video).');
      return;
    }

    const finalCountries =
      scopeType === 'global'
        ? ['GLOBAL']
        : scopeType === 'own_country'
          ? ['IN']
          : selectedCountries.length > 0
            ? selectedCountries
            : ['IN'];

    setSubmitting(true);
    try {
      const mediaKey = `opad_media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveOpeningAdBlob(mediaKey, validatedMedia.blob);
      await onSubmitOpeningAd({
        title: title.trim() || `${ownerName} Opening Ad`,
        mediaKind: validatedMedia.mediaKind,
        mediaFileName: validatedMedia.fileName,
        mediaSizeBytes: validatedMedia.sizeBytes,
        mediaDurationSec: validatedMedia.durationSec,
        mediaKey,
        previewDataUrl: validatedMedia.previewDataUrl || undefined,
        scopeType,
        countries: finalCountries,
        budgetInr,
        localObjectUrl: localPreviewUrl || undefined,
      });
      setValidatedMedia(null);
      setLocalPreviewUrl('');
      onShowToast('Payment verified & App Opening Ad sent to Admin for approval!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-[#171311] border border-[#E6B84C]/45 text-[#FBF6EF] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-4 py-3.5 bg-[#241E1A] border-b border-[#E6B84C]/25 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFF0B8]">
              App Opening Screen Ad · 3s Skip Player
            </p>
            <h3 className="text-sm font-extrabold text-[#FBF6EF]">
              Upload Full-Size Opening Ad
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#171311] border border-white/15 flex items-center justify-center text-[#D8CFC4]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handlePayAndSubmit}
          className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3.5 text-xs"
        >
          {/* Strict Rules Banner */}
          <div className="rounded-xl bg-[#241E1A] border border-[#E6B84C]/35 p-2.5 text-[10.5px] text-[#D8CFC4] space-y-1">
            <div className="font-extrabold text-[#FFF0B8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Opening Ad Media Rules &amp; 3-Second Skip</span>
            </div>
            <p>
              Upload a full-size banner photo or vertical video up to{' '}
              <strong className="text-white">
                {(MAX_OPENING_AD_BYTES / (1024 * 1024)).toFixed(0)} MB
              </strong>{' '}
              and{' '}
              <strong className="text-white">
                {MAX_OPENING_AD_VIDEO_SECONDS} seconds max
              </strong>{' '}
              for video. App users can skip after 3 seconds.
            </p>
          </div>

          {/* Title */}
          <div>
            <label className="block text-[10.5px] font-bold text-[#D8CFC4] mb-1">
              Campaign Headline
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="e.g. Grand Live Show Tonight"
              className="w-full rounded-xl bg-[#100C0A] border border-white/15 px-3 py-2 text-xs text-[#FBF6EF]"
              required
            />
          </div>

          {/* Media Uploader */}
          <div className="space-y-2">
            <label className="block text-[10.5px] font-bold text-[#D8CFC4]">
              Full-Size Banner Photo or Video (Max 5 MB · Video Max 10s)
            </label>
            <label className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#E6B84C]/50 bg-[#241E1A]/80 p-4 cursor-pointer hover:bg-[#2D2520] transition-colors">
              <Upload className="w-5 h-5 text-[#FFF0B8]" />
              <span className="text-xs font-extrabold text-[#FFF0B8]">
                {validating
                  ? 'Checking size & video length...'
                  : validatedMedia
                    ? `Selected: ${validatedMedia.fileName}`
                    : 'Tap to Upload Full-Size Photo / Video'}
              </span>
              <span className="text-[10px] text-[#9E9387]">
                JPG, PNG, WebP, MP4, WebM · ≤ 5 MB · Video ≤ 10 sec
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleFilePick}
                className="sr-only"
              />
            </label>

            {mediaError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/70 border border-rose-400/50 px-3 py-2 text-[11px] font-semibold text-rose-200"
              >
                {mediaError}
              </div>
            )}

            {validatedMedia && localPreviewUrl && (
              <div className="rounded-2xl overflow-hidden border border-[#E6B84C]/40 bg-black relative">
                {validatedMedia.mediaKind === 'video' ? (
                  <video
                    src={localPreviewUrl}
                    controls
                    muted
                    playsInline
                    className="w-full h-44 object-cover"
                  />
                ) : (
                  <img
                    src={localPreviewUrl}
                    alt={validatedMedia.fileName}
                    className="w-full h-44 object-cover"
                  />
                )}
                <div className="px-3 py-1.5 bg-[#100C0A] flex items-center justify-between text-[10px] text-[#D8CFC4]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#FFF0B8]">
                    {validatedMedia.mediaKind === 'video' ? (
                      <Film className="w-3 h-3" />
                    ) : (
                      <ImageIcon className="w-3 h-3" />
                    )}
                    {validatedMedia.mediaKind.toUpperCase()}
                    {validatedMedia.mediaKind === 'video'
                      ? ` · ${validatedMedia.durationSec.toFixed(1)}s / 10s`
                      : ''}
                  </span>
                  <span>
                    {(validatedMedia.sizeBytes / (1024 * 1024)).toFixed(2)} MB / 5 MB
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Target Countries */}
          <div className="space-y-2">
            <label className="block text-[10.5px] font-bold text-[#D8CFC4]">
              Where should this App Opening Ad display?
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setScopeType('own_country');
                  setSelectedCountries(['IN']);
                }}
                className={`p-2 rounded-xl border text-[10.5px] font-extrabold flex flex-col items-center gap-1 ${
                  scopeType === 'own_country'
                    ? 'golden-shine-btn border-[#FFF0B8]'
                    : 'bg-[#241E1A] border-white/10 text-[#D8CFC4]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Own Country</span>
              </button>
              <button
                type="button"
                onClick={() => setScopeType('countries')}
                className={`p-2 rounded-xl border text-[10.5px] font-extrabold flex flex-col items-center gap-1 ${
                  scopeType === 'countries'
                    ? 'golden-shine-btn border-[#FFF0B8]'
                    : 'bg-[#241E1A] border-white/10 text-[#D8CFC4]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Other Countries</span>
              </button>
              <button
                type="button"
                onClick={() => setScopeType('global')}
                className={`p-2 rounded-xl border text-[10.5px] font-extrabold flex flex-col items-center gap-1 ${
                  scopeType === 'global'
                    ? 'golden-shine-btn border-[#FFF0B8]'
                    : 'bg-[#241E1A] border-white/10 text-[#D8CFC4]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Global</span>
              </button>
            </div>

            {scopeType === 'countries' && (
              <div className="rounded-2xl bg-[#241E1A] border border-white/10 p-2.5 space-y-2">
                <div className="flex items-center gap-1.5 rounded-xl bg-[#100C0A] border border-white/10 px-2.5 py-1.5">
                  <Search className="w-3.5 h-3.5 text-[#9E9387]" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Search any of 196 countries (e.g. UAE, US, India)..."
                    className="flex-1 bg-transparent text-[11px] text-[#FBF6EF] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto no-scrollbar">
                  {filteredCountries.slice(0, 80).map((c) => {
                    const active = selectedCountries.includes(c.code);
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => toggleCountry(c.code)}
                        className={`px-2 py-1 rounded-full text-[10px] font-bold border ${
                          active
                            ? 'bg-[#E6B84C] text-[#171311] border-[#FFF0B8]'
                            : 'bg-[#171311] text-[#D8CFC4] border-white/10'
                        }`}
                      >
                        {c.code} · {c.name}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#FFF0B8]">
                  Selected ({selectedCountries.length}):{' '}
                  {selectedCountries.map(getCountryNameByCode).join(', ')}
                </p>
              </div>
            )}
          </div>

          {/* Duration & Payment */}
          <div className="rounded-2xl bg-[#241E1A] border border-[#E6B84C]/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#D8CFC4]">Run Duration</span>
              <div className="flex gap-1">
                {[1, 3, 7, 14].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${
                      days === d
                        ? 'golden-shine-btn border-[#FFF0B8]'
                        : 'bg-[#171311] border-white/10 text-[#D8CFC4]'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
              <span className="text-xs font-bold text-[#D8CFC4]">Total Opening Ad Fee</span>
              <span className="text-base font-black text-[#FFF0B8] tabular-nums">
                ₹{budgetInr.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || validating || !validatedMedia}
              className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Processing Payment...'
                  : `Pay ₹${budgetInr.toLocaleString('en-IN')} & Submit to Admin`}
              </span>
            </button>
          </div>

          {/* User Submitted Opening Ads Queue */}
          {userOpeningAds.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                Your Submitted Opening Ads ({userOpeningAds.length})
              </p>
              {userOpeningAds.map((ad) => (
                <div
                  key={ad.adId}
                  className="rounded-xl bg-[#241E1A] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#FBF6EF] truncate">{ad.title}</p>
                    <p className="text-[10px] text-[#9E9387] truncate">
                      {ad.mediaKind.toUpperCase()} · {ad.countries.join(', ')} · ₹{ad.budgetInr}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                      ad.status === 'APPROVED'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : ad.status === 'REJECTED'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-200'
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
                      {ad.status === 'APPROVED'
                        ? 'APPROVED'
                        : ad.status === 'REJECTED'
                          ? 'REJECTED'
                          : 'PENDING ADMIN'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
