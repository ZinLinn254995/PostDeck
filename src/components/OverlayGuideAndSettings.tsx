import { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Layers,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { AppSettings, SimulationPost } from '../types';
import { Translations, formatBytes } from '../i18n';
import {
  closeNativeOverlay,
  collapseToNativeBubble,
  isNativeOverlayGranted,
  isRunningInAndroidApk,
  openAppPermissionSettings,
  requestOverlayPermission,
} from '../androidBridge';

interface SettingsViewProps {
  settings: AppSettings;
  posts: SimulationPost[];
  t: Translations;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenWebBubble: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onRestoreDemo: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsView({
  settings,
  posts,
  t,
  onUpdateSettings,
  onOpenWebBubble,
  onExportBackup,
  onImportBackup,
  onRestoreDemo,
  onNotify,
}: SettingsViewProps) {
  const importRef = useRef<HTMLInputElement | null>(null);
  const avatarRef = useRef<HTMLInputElement | null>(null);
  const inApk = isRunningInAndroidApk();
  const [overlayGranted, setOverlayGranted] = useState<boolean>(() =>
    inApk ? isNativeOverlayGranted() : true
  );

  /* Refresh permission status whenever user returns from Android Settings */
  useEffect(() => {
    if (!inApk) return;
    const refresh = () => setOverlayGranted(isNativeOverlayGranted());
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [inApk]);

  const totalBytes = posts.reduce(
    (acc, p) => acc + p.media.reduce((s, m) => s + (m.sizeBytes || 0), 0),
    0
  );

  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({
          profile: { ...settings.profile, avatarUrl: reader.result },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 max-w-3xl mx-auto w-full">
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {t.navSettings}
        </h1>
      </div>

      <div className="divide-y divide-[var(--border-hairline)]">
        {/* Permissions & Floating Bubble (Direct access to Android Settings) */}
        <section className="py-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Permissions & Floating Bubble
            </h2>
            <span
              className={`text-xs font-medium ${
                overlayGranted
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
            >
              {inApk
                ? overlayGranted
                  ? 'Overlay Allowed'
                  : 'Permission Required'
                : 'Preview Mode'}
            </span>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {t.nativeOverlayNote}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (inApk) {
                  requestOverlayPermission();
                } else {
                  onOpenWebBubble();
                  onNotify('Floating bubble enabled (preview)');
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Display over other apps Settings</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (inApk) {
                  openAppPermissionSettings();
                } else {
                  onNotify('Available inside the installed Android app');
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>App Permission Settings</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (inApk) {
                  const ok = collapseToNativeBubble(false);
                  if (!ok) {
                    onNotify('Please allow Display over other apps first');
                  }
                } else {
                  onOpenWebBubble();
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:border-teal-600 cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>Open Floating Bubble</span>
            </button>

            {inApk && (
              <button
                type="button"
                onClick={() => {
                  closeNativeOverlay();
                  onNotify('Floating bubble closed');
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Stop Bubble
              </button>
            )}
          </div>
        </section>

        {/* Appearance & Language */}
        <section className="py-6 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t.settingsAppearance}
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm text-[var(--text-secondary)]">Theme</span>
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>{t.settingsThemeDark}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>{t.settingsThemeLight}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm text-[var(--text-secondary)]">
              {t.settingsLanguage}
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ lang: 'my' })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.lang === 'my'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                မြန်မာ
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ lang: 'en' })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.lang === 'en'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </section>

        {/* Creator Profile */}
        <section className="py-6 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t.settingsProfile}
          </h2>
          <div className="flex items-center gap-4">
            <img
              src={settings.profile.avatarUrl}
              alt={settings.profile.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full object-cover bg-[var(--surface-elevated)] shrink-0"
            />
            <button
              type="button"
              onClick={() => avatarRef.current?.click()}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              Change Avatar
            </button>
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAvatarUpload(file);
                e.target.value = '';
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t.settingsCreatorName}
              </span>
              <input
                value={settings.profile.name}
                onChange={(e) =>
                  onUpdateSettings({
                    profile: { ...settings.profile, name: e.target.value },
                  })
                }
                className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t.settingsCreatorHandle}
              </span>
              <input
                value={settings.profile.handle}
                onChange={(e) =>
                  onUpdateSettings({
                    profile: { ...settings.profile, handle: e.target.value },
                  })
                }
                className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
              />
            </label>
          </div>
        </section>

        {/* Backup & Storage */}
        <section className="py-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t.settingsBackup}
            </h2>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {posts.length} posts · {formatBytes(totalBytes)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportBackup}</span>
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.importBackup}</span>
            </button>
            <button
              type="button"
              onClick={onRestoreDemo}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.resetDemo}</span>
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
