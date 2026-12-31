import React, { useRef } from 'react';
import { Download, Moon, ShieldCheck, Sun, Upload, X } from 'lucide-react';
import { AppSettings } from '../types';
import { Translations } from '../i18n';
import {
  isNativeOverlayGranted,
  isRunningInAndroidApk,
  openAppPermissionSettings,
  requestOverlayPermission,
} from '../androidBridge';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  t: Translations;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  open,
  settings,
  t,
  onClose,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onNotify,
}: SettingsModalProps) {
  const importRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  const inApk = isRunningInAndroidApk();
  const granted = inApk && isNativeOverlayGranted();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 dark:bg-black/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h2 className="text-sm font-semibold">{t.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--border-hairline)] px-5 py-1">
          {/* Display over other apps permissions */}
          <div className="py-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {t.overlayPermission}
              </span>
              {inApk && (
                <span
                  className={`text-xs font-medium ${
                    granted
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-teal-700 dark:text-teal-400'
                  }`}
                >
                  {granted ? t.overlayGranted : t.overlayNeeded}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.overlayPreviewNote}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (inApk) requestOverlayPermission();
                  else onNotify('Available inside installed Android APK');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t.openOverlaySettings}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (inApk) openAppPermissionSettings();
                  else onNotify('Available inside installed Android APK');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
              >
                <span>{t.openAppSettings}</span>
              </button>
            </div>
          </div>

          {/* Appearance */}
          <div className="py-4 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t.appearance}
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-[var(--surface)] text-teal-700 shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>{t.light}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-[var(--surface)] text-teal-400 shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>{t.dark}</span>
              </button>
            </div>
          </div>

          {/* Language */}
          <div className="py-4 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t.language}
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ lang: 'my' })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  settings.lang === 'my'
                    ? 'bg-[var(--surface)] text-teal-700 dark:text-teal-400 shadow-xs'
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
                    ? 'bg-[var(--surface)] text-teal-700 dark:text-teal-400 shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Backup */}
          <div className="py-4 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t.backup}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportJson}</span>
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.importJson}</span>
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onImportBackup(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
