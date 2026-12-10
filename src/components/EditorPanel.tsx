import React from 'react';
import {
  Palette,
  User,
  Share2,
  LayoutGrid,
  PlaySquare,
  ShoppingBag,
  PanelBottom,
  RotateCcw,
  Plus,
  Trash2,
  Upload,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  BANNER_PRESETS,
  GENERATED_IMAGES,
  THEME_PRESETS,
} from '../data/defaults';
import { CreatorAppState, EditorSection } from '../types/creator';
import { processUploadedImage } from '../utils/imageUpload';

interface EditorPanelProps {
  state: CreatorAppState;
  activeSection: EditorSection;
  onSelectSection: (section: EditorSection) => void;
  onChangeState: (updater: (prev: CreatorAppState) => CreatorAppState) => void;
  onReset: () => void;
  isAdmin?: boolean;
  onOpenAdminPanel?: () => void;
}

const SECTIONS: { id: EditorSection; label: string; icon: React.ReactNode }[] = [
  { id: 'theme', label: 'Theme', icon: <Palette className="w-3.5 h-3.5" /> },
  { id: 'profile', label: 'Profile', icon: <User className="w-3.5 h-3.5" /> },
  { id: 'socials', label: 'Socials', icon: <Share2 className="w-3.5 h-3.5" /> },
  { id: 'hub', label: 'Quick Hub', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'video', label: 'Video', icon: <PlaySquare className="w-3.5 h-3.5" /> },
  { id: 'content', label: 'Shop & Posts', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
  { id: 'footer', label: 'Footer', icon: <PanelBottom className="w-3.5 h-3.5" /> },
];

export const EditorPanel: React.FC<EditorPanelProps> = ({
  state,
  activeSection,
  onSelectSection,
  onChangeState,
  onReset,
  isAdmin = false,
  onOpenAdminPanel,
}) => {
  const { theme, profile, socials, quickHub, featuredVideo, posts, products, footer } =
    state;

  const inputClass =
    'w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100 outline-none focus:border-stone-900 dark:focus:border-stone-300 transition-colors';

  const labelClass =
    'block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5';

  const cardClass =
    'rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-4';

  return (
    <div className="flex flex-col h-full">
      {/* Sub-Navigation Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {SECTIONS.map((sec) => {
            const isActive = sec.id === activeSection;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelectSection(sec.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  isActive
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950'
                    : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                {sec.icon}
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Scrollable Editor Form Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {activeSection === 'theme' && (
          <>
            <section className={cardClass}>
              <div>
                <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                  Visual Theme Presets
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  Apply an editorial palette across iOS, Android, and exported native code.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(THEME_PRESETS).map(([key, preset]) => {
                  const selected = state.themeKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        onChangeState((prev) => ({
                          ...prev,
                          themeKey: key,
                          theme: { ...preset },
                        }))
                      }
                      className={`p-3 rounded-xl border text-left transition-all min-h-[72px] ${
                        selected
                          ? 'border-stone-900 dark:border-stone-100 bg-stone-100 dark:bg-stone-800'
                          : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 hover:border-stone-400 dark:hover:border-stone-600'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-2">
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.canvasBg }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.cardBg }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.accentColor }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 block truncate">
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={cardClass}>
              <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                Colors & Card Geometry
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 cursor-pointer min-h-[56px]">
                  <div>
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 block">
                      Canvas Background
                    </span>
                    <span className="text-[11px] font-mono text-stone-500 uppercase">
                      {theme.canvasBg}
                    </span>
                  </div>
                  <input
                    type="color"
                    value={theme.canvasBg}
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, canvasBg: e.target.value },
                      }))
                    }
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 cursor-pointer min-h-[56px]">
                  <div>
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 block">
                      Card Surface
                    </span>
                    <span className="text-[11px] font-mono text-stone-500 uppercase">
                      {theme.cardBg}
                    </span>
                  </div>
                  <input
                    type="color"
                    value={theme.cardBg}
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, cardBg: e.target.value },
                      }))
                    }
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 cursor-pointer min-h-[56px]">
                  <div>
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 block">
                      Accent Color
                    </span>
                    <span className="text-[11px] font-mono text-stone-500 uppercase">
                      {theme.accentColor}
                    </span>
                  </div>
                  <input
                    type="color"
                    value={theme.accentColor}
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, accentColor: e.target.value },
                      }))
                    }
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>
              </div>

              <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-stone-900 dark:text-stone-100">
                    Corner Radius Scale
                  </span>
                  <span className="font-mono tabular-nums text-stone-600 dark:text-stone-300">
                    {theme.radius}px
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={28}
                  value={theme.radius}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      theme: {
                        ...prev.theme,
                        radius: parseInt(e.target.value, 10),
                      },
                    }))
                  }
                  className="w-full accent-stone-900 dark:accent-stone-200 cursor-pointer"
                />
              </div>
            </section>
          </>
        )}

        {activeSection === 'profile' && (
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                Creator Identity & Hero
              </h2>
              {isAdmin ? (
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-200 cursor-pointer min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={profile.verified}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, verified: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-blue-600 rounded"
                    />
                    <span>Verified Badge</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={profile.goldenBadgeEnabled !== false}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: {
                            ...prev.profile,
                            goldenBadgeEnabled: e.target.checked,
                          },
                        }))
                      }
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                    <span>Golden Badge</span>
                  </label>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    Verify Tick ({profile.verified ? 'Active' : 'Off'}) &amp; Golden Badge — Managed by MEEi Admin
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Display Name</label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, name: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Role Tagline</label>
                <input
                  type="text"
                  value={profile.tagline}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, tagline: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Bio Summary</label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, bio: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">
                    Golden Shine Paid Subscription &amp; VIP Badge
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    {isAdmin
                      ? 'Admin Control: configure VIP membership availability & pricing'
                      : 'Verify Tick, Subscription Price & Golden Badge are controlled exclusively by MEEi Admin'}
                  </span>
                </div>
                {isAdmin ? (
                  <div className="flex items-center gap-2">
                    {onOpenAdminPanel && (
                      <button
                        type="button"
                        onClick={onOpenAdminPanel}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 text-stone-950 text-[11px] font-bold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Admin Sync</span>
                      </button>
                    )}
                    <input
                      type="checkbox"
                      checked={profile.subscriptionEnabled}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: {
                            ...prev.profile,
                            subscriptionEnabled: e.target.checked,
                          },
                        }))
                      }
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Admin Only</span>
                  </span>
                )}
              </div>

              {isAdmin && profile.subscriptionEnabled ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Button Label</label>
                    <input
                      type="text"
                      value={profile.subscriptionLabel}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: {
                            ...prev.profile,
                            subscriptionLabel: e.target.value,
                          },
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Monthly Price (USD)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      max={999}
                      value={profile.subscriptionMonthlyPrice}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: {
                            ...prev.profile,
                            subscriptionMonthlyPrice:
                              parseFloat(e.target.value) || 9.99,
                          },
                        }))
                      }
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-500/20 text-[11px] text-stone-600 dark:text-stone-300">
                  <span>
                    Plan: <strong>{profile.subscriptionLabel}</strong> ·{' '}
                    <strong>${profile.subscriptionMonthlyPrice.toFixed(2)}/mo</strong>
                  </span>
                  <span>
                    Golden Badge:{' '}
                    <strong>
                      {profile.goldenBadgeEnabled !== false ? 'Active' : 'Inactive'}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className={labelClass}>Hero Script Overlay</label>
              <textarea
                rows={2}
                value={profile.scriptText}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, scriptText: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Cover / Banner Photo
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-[11px] font-semibold cursor-pointer hover:opacity-90 transition-opacity min-h-[32px]">
                    <Upload className="w-3 h-3" />
                    <span>Upload Cover</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const dataUrl = await processUploadedImage(file, 1200);
                          onChangeState((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, bannerUrl: dataUrl },
                          }));
                        } catch {
                          // Ignore invalid file
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={profile.bannerUrl}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, bannerUrl: e.target.value },
                    }))
                  }
                  placeholder="Paste cover image URL"
                  className={inputClass}
                />
                <div className="flex flex-wrap gap-2">
                  {BANNER_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, bannerUrl: preset.url },
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors min-h-[36px]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Profile Photo
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-[11px] font-semibold cursor-pointer hover:opacity-90 transition-opacity min-h-[32px]">
                    <Upload className="w-3 h-3" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const dataUrl = await processUploadedImage(file, 512);
                          onChangeState((prev) => ({
                            ...prev,
                            profile: { ...prev.profile, avatarUrl: dataUrl },
                          }));
                        } catch {
                          // Ignore invalid file
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={profile.avatarUrl}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, avatarUrl: e.target.value },
                    }))
                  }
                  placeholder="Paste profile photo URL"
                  className={inputClass}
                />
                <div className="flex flex-wrap gap-2">
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onChangeState((prev) => ({
                          ...prev,
                          profile: { ...prev.profile, avatarUrl: preset.url },
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors min-h-[36px]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {activeSection === 'socials' && (
          <section className={cardClass}>
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                Social Connections
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Toggle platforms on or off and edit your profile handles.
              </p>
            </div>

            <div className="divide-y divide-stone-200 dark:divide-stone-800">
              {socials.map((item, index) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-2.5"
                >
                  <label className="inline-flex items-center gap-2.5 min-w-[120px] cursor-pointer min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          socials: prev.socials.map((s, i) =>
                            i === index ? { ...s, enabled: e.target.checked } : s
                          ),
                        }))
                      }
                      className="w-4 h-4 accent-stone-900 dark:accent-stone-100 rounded"
                    />
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      {item.name}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={item.handle}
                    placeholder="Handle"
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        socials: prev.socials.map((s, i) =>
                          i === index ? { ...s, handle: e.target.value } : s
                        ),
                      }))
                    }
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={item.url}
                    placeholder="Profile URL"
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        socials: prev.socials.map((s, i) =>
                          i === index ? { ...s, url: e.target.value } : s
                        ),
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'hub' && (
          <section className={cardClass}>
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                Quick Hub Grid
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Customize the 4 featured lookbook and travel shortcut cards.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {quickHub.map((cat, index) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 space-y-2.5"
                >
                  <div>
                    <label className={labelClass}>Card Title</label>
                    <input
                      type="text"
                      value={cat.title}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          quickHub: prev.quickHub.map((c, i) =>
                            i === index ? { ...c, title: e.target.value } : c
                          ),
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Subtitle</label>
                    <input
                      type="text"
                      value={cat.subtitle}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          quickHub: prev.quickHub.map((c, i) =>
                            i === index ? { ...c, subtitle: e.target.value } : c
                          ),
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Cover Image Path</label>
                    <input
                      type="text"
                      value={cat.image}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          quickHub: prev.quickHub.map((c, i) =>
                            i === index ? { ...c, image: e.target.value } : c
                          ),
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'video' && (
          <section className={cardClass}>
            <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
              Featured Video Spotlight
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Kicker Label</label>
                <input
                  type="text"
                  value={featuredVideo.badge}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      featuredVideo: {
                        ...prev.featuredVideo,
                        badge: e.target.value,
                      },
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Video Title</label>
                <input
                  type="text"
                  value={featuredVideo.title}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      featuredVideo: {
                        ...prev.featuredVideo,
                        title: e.target.value,
                      },
                    }))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                rows={2}
                value={featuredVideo.description}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    featuredVideo: {
                      ...prev.featuredVideo,
                      description: e.target.value,
                    },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Thumbnail Path</label>
                <input
                  type="text"
                  value={featuredVideo.thumbnailUrl}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      featuredVideo: {
                        ...prev.featuredVideo,
                        thumbnailUrl: e.target.value,
                      },
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Action Button Text</label>
                <input
                  type="text"
                  value={featuredVideo.ctaLabel}
                  onChange={(e) =>
                    onChangeState((prev) => ({
                      ...prev,
                      featuredVideo: {
                        ...prev.featuredVideo,
                        ctaLabel: e.target.value,
                      },
                    }))
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>
        )}

        {activeSection === 'content' && (
          <>
            <section className={cardClass}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                    Shop Favorites
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Products sync directly with the interactive shopping bag.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeState((prev) => ({
                      ...prev,
                      products: [
                        ...prev.products,
                        {
                          id: `prod_${Date.now()}`,
                          name: 'Linen Scarf',
                          price: 45,
                          subtitle: 'Resort Edition',
                          image: GENERATED_IMAGES.outfitsLookbook,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item</span>
                </button>
              </div>

              <div className="space-y-3">
                {products.map((prod, index) => (
                  <div
                    key={prod.id}
                    className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={prod.name}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          products: prev.products.map((p, i) =>
                            i === index ? { ...p, name: e.target.value } : p
                          ),
                        }))
                      }
                      className={inputClass}
                      placeholder="Product name"
                    />
                    <div className="flex items-center gap-2 sm:w-32 shrink-0">
                      <span className="text-xs font-semibold text-stone-500">$</span>
                      <input
                        type="number"
                        step="1"
                        value={prod.price}
                        onChange={(e) =>
                          onChangeState((prev) => ({
                            ...prev,
                            products: prev.products.map((p, i) =>
                              i === index
                                ? { ...p, price: parseFloat(e.target.value) || 0 }
                                : p
                            ),
                          }))
                        }
                        className={`${inputClass} tabular-nums`}
                      />
                    </div>
                    <input
                      type="text"
                      value={prod.image}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          products: prev.products.map((p, i) =>
                            i === index ? { ...p, image: e.target.value } : p
                          ),
                        }))
                      }
                      className={inputClass}
                      placeholder="Image path"
                    />
                    {products.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState((prev) => ({
                            ...prev,
                            products: prev.products.filter((_, i) => i !== index),
                          }))
                        }
                        aria-label={`Remove ${prod.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className={cardClass}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
                    Latest Stories
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Tap any card in the preview to open its full reader sheet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeState((prev) => ({
                      ...prev,
                      posts: [
                        ...prev.posts,
                        {
                          id: `post_${Date.now()}`,
                          title: 'Sunset Guide to Oia',
                          readTime: '4 min read',
                          date: 'Dec 09',
                          image: GENERATED_IMAGES.heroBanner,
                          excerpt:
                            'Quiet caldera viewpoints and coastal walking paths away from afternoon crowds.',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Story</span>
                </button>
              </div>

              <div className="space-y-3">
                {posts.map((post, index) => (
                  <div
                    key={post.id}
                    className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={post.title}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          posts: prev.posts.map((p, i) =>
                            i === index ? { ...p, title: e.target.value } : p
                          ),
                        }))
                      }
                      className={inputClass}
                      placeholder="Post title"
                    />
                    <input
                      type="text"
                      value={post.image}
                      onChange={(e) =>
                        onChangeState((prev) => ({
                          ...prev,
                          posts: prev.posts.map((p, i) =>
                            i === index ? { ...p, image: e.target.value } : p
                          ),
                        }))
                      }
                      className={inputClass}
                      placeholder="Image path"
                    />
                    {posts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState((prev) => ({
                            ...prev,
                            posts: prev.posts.filter((_, i) => i !== index),
                          }))
                        }
                        aria-label={`Remove ${post.title}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {activeSection === 'footer' && (
          <section className={cardClass}>
            <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
              Profile Footer
            </h2>

            <div>
              <label className={labelClass}>Footer Signature</label>
              <input
                type="text"
                value={footer.brandLabel}
                onChange={(e) =>
                  onChangeState((prev) => ({
                    ...prev,
                    footer: { ...prev.footer, brandLabel: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
