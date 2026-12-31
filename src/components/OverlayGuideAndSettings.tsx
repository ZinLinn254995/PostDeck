import { useRef } from 'react';
import {
  Download,
  ExternalLink,
  Layers,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { AppSettings, SimulationPost } from '../types';
import { Translations, formatBytes } from '../i18n';
import { isRunningInAndroidApk, openNativeOverlay } from '../androidBridge';

interface ApkGuideViewProps {
  t: Translations;
  onOpenWebOverlay: () => void;
  onNotify: (msg: string) => void;
}

export function ApkGuideView({
  t,
  onOpenWebOverlay,
  onNotify,
}: ApkGuideViewProps) {
  const inApk = isRunningInAndroidApk();

  const steps = [
    { title: t.apkStep1Title, desc: t.apkStep1Desc },
    { title: t.apkStep2Title, desc: t.apkStep2Desc },
    { title: t.apkStep3Title, desc: t.apkStep3Desc },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 max-w-4xl mx-auto w-full">
      <div className="border-b border-[var(--border-hairline)] pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {t.apkTitle}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          {t.apkSubtitle}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenWebOverlay}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-500 px-4 text-xs font-semibold text-black hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            <span>{t.overlayOpen}</span>
          </button>
          {inApk && (
            <button
              type="button"
              onClick={() => {
                const ok = openNativeOverlay();
                if (!ok) {
                  onNotify('Grant Display over other apps permission in Settings');
                }
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <ExternalLink className="h-4 w-4 text-amber-400" />
              <span>{t.launchNativeOverlay}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 clean workflow steps */}
      <div className="divide-y divide-[var(--border-hairline)] mt-2">
        {steps.map((s) => (
          <div key={s.title} className="py-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {s.title}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {s.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Repository Architecture Summary */}
      <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5">
        <div className="text-xs font-semibold text-[var(--text-primary)] mb-3">
          Included Android & CI Files
        </div>
        <div className="divide-y divide-[var(--border-hairline)] text-xs font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-amber-400">.github/workflows/build-apk.yml</span>
            <span className="font-sans text-[var(--text-secondary)]">
              Builds web studio + Android APK on every push to main
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-amber-400">android-app/.../MainActivity.kt</span>
            <span className="font-sans text-[var(--text-secondary)]">
              Tablet/Phone WebViewAssetLoader host, Share receiver & bridge
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-amber-400">android-app/.../OverlayShelfService.kt</span>
            <span className="font-sans text-[var(--text-secondary)]">
              Native SYSTEM_ALERT_WINDOW floating SAVE / POST shelf
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-amber-400">android-app/.../AndroidManifest.xml</span>
            <span className="font-sans text-[var(--text-secondary)]">
              Overlay, foreground service, FileProvider & ACTION_SEND intents
            </span>
          </div>
        </div>
      </div>

      {/* Real-world note */}
      <p className="mt-5 text-xs text-[var(--text-muted)] leading-relaxed max-w-2xl">
        {t.nativeOverlayNote}
      </p>
    </div>
  );
}

interface SettingsViewProps {
  settings: AppSettings;
  posts: SimulationPost[];
  t: Translations;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onRestoreDemo: () => void;
}

export function SettingsView({
  settings,
  posts,
  t,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onRestoreDemo,
}: SettingsViewProps) {
  const importRef = useRef<HTMLInputElement | null>(null);
  const avatarRef = useRef<HTMLInputElement | null>(null);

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
                className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-amber-500"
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
                className="h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-amber-500"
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
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportBackup}</span>
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.importBackup}</span>
            </button>
            <button
              type="button"
              onClick={onRestoreDemo}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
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
