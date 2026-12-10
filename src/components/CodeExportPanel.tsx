import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Smartphone } from 'lucide-react';
import { CodeTab, CreatorAppState } from '../types/creator';
import { generatePlatformCode } from '../utils/codeGenerators';
import { PWAInstallButton } from './PWAInstallControl';

interface CodeExportPanelProps {
  state: CreatorAppState;
  onDownloadHtml: () => void;
  onDownloadJson: () => void;
  onShowToast: (msg: string) => void;
}

const CODE_TABS: { id: CodeTab; label: string; subtitle: string }[] = [
  { id: 'reactNative', label: 'React Native', subtitle: 'iOS & Android' },
  { id: 'swiftui', label: 'SwiftUI', subtitle: 'iOS Native' },
  { id: 'compose', label: 'Jetpack Compose', subtitle: 'Android Material 3' },
  { id: 'tokens', label: 'tokens.ts', subtitle: 'Design Tokens' },
];

export const CodeExportPanel: React.FC<CodeExportPanelProps> = ({
  state,
  onDownloadHtml,
  onDownloadJson,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<CodeTab>('reactNative');
  const [copied, setCopied] = useState(false);

  const codeOutput = generatePlatformCode(activeTab, state);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeOutput);
      setCopied(true);
      onShowToast('Code copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onShowToast('Unable to copy automatically');
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Tokens & Mobile Install / Export */}
      <div className="lg:col-span-4 space-y-5">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-stone-700 dark:text-stone-300" />
            <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
              Mobile App & Export
            </h2>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1.5 leading-relaxed">
            Install CreatorKit directly on Android or iOS, or export production source files synced with your live customizations.
          </p>

          <div className="mt-4 flex flex-col gap-2.5">
            <a
              href="/meei_complete_source_code.zip"
              download="meei-complete-source-code.zip"
              onClick={() => onShowToast('Downloading MEEi complete source code ZIP kit...')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 px-4 py-2.5 text-xs font-bold hover:opacity-90 transition-opacity min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>Download Complete Source Code (.zip)</span>
            </a>

            <PWAInstallButton variant="card" />

            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-4 py-2.5 text-xs font-semibold text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>Download Standalone HTML</span>
            </button>

            <button
              type="button"
              onClick={onDownloadJson}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-4 py-2.5 text-xs font-semibold text-stone-900 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors min-h-[44px]"
            >
              <FileCode2 className="w-4 h-4" />
              <span>Export JSON Configuration</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
          <h3 className="font-serif text-base font-bold text-stone-900 dark:text-stone-100">
            Active Design Tokens
          </h3>

          <div className="divide-y divide-stone-200 dark:divide-stone-800 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-5 h-5 rounded-md border border-black/15"
                  style={{ backgroundColor: state.theme.canvasBg }}
                />
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  Canvas
                </span>
              </div>
              <code className="font-mono text-stone-900 dark:text-stone-100">
                {state.theme.canvasBg.toUpperCase()}
              </code>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-5 h-5 rounded-md border border-black/15"
                  style={{ backgroundColor: state.theme.cardBg }}
                />
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  Card Surface
                </span>
              </div>
              <code className="font-mono text-stone-900 dark:text-stone-100">
                {state.theme.cardBg.toUpperCase()}
              </code>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-5 h-5 rounded-md border border-black/15"
                  style={{ backgroundColor: state.theme.accentColor }}
                />
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  Accent
                </span>
              </div>
              <code className="font-mono text-stone-900 dark:text-stone-100">
                {state.theme.accentColor.toUpperCase()}
              </code>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="font-medium text-stone-700 dark:text-stone-300">
                Corner Radius
              </span>
              <code className="font-mono tabular-nums text-stone-900 dark:text-stone-100">
                {state.theme.radius}px
              </code>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Live Multi-Platform Code Viewer */}
      <div className="lg:col-span-8 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CODE_TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950'
                      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px]"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>

        <div className="px-4 py-2 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 text-xs text-stone-500 dark:text-stone-400">
          {CODE_TABS.find((t) => t.id === activeTab)?.label} ·{' '}
          {CODE_TABS.find((t) => t.id === activeTab)?.subtitle}
        </div>

        <pre className="p-4 text-xs font-mono text-stone-800 dark:text-stone-200 bg-stone-50/50 dark:bg-stone-950 overflow-x-auto leading-relaxed max-h-[540px]">
          <code>{codeOutput}</code>
        </pre>
      </div>
    </div>
  );
};
