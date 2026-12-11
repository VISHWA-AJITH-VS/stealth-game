import React, { useState } from 'react';
import { ASSETS } from '../game/catalog';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MobileApkModalProps {
  onClose: () => void;
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const MobileApkModal: React.FC<MobileApkModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [downloadNote, setDownloadNote] = useState('');

  const handleDownloadCapacitorConfig = () => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://shadow-heist.app';
    const config = JSON.stringify(
      {
        appId: 'com.leostudios.shadowheist',
        appName: 'Shadow Heist',
        webDir: 'dist',
        bundledWebRuntime: false,
        server: {
          androidScheme: 'https',
          cleartext: false,
        },
        android: {
          backgroundColor: '#0B0E14',
          allowMixedContent: false,
          captureInput: true,
        },
        pwaManifestUrl: `${appUrl}/manifest.webmanifest`,
      },
      null,
      2
    );
    downloadTextFile('capacitor.config.json', config, 'application/json;charset=utf-8');
    setDownloadNote('Downloaded capacitor.config.json for Android APK / AAB compilation.');
  };

  const handleDownloadApkBuildScript = () => {
    const script = `#!/usr/bin/env bash
# Shadow Heist — Leo Studios Android APK & AAB Build Script
# Requirements: Node.js 20+, Java 17+, and Android SDK (Android Studio)
set -e

echo "1. Installing dependencies & building web bundle..."
npm install
npm run build

echo "2. Adding Capacitor Android wrapper (com.leostudios.shadowheist)..."
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Shadow Heist" "com.leostudios.shadowheist" --web-dir dist || true
npx cap add android || true
npx cap sync android

echo "3. Compiling signed-ready Debug APK..."
cd android
./gradlew assembleDebug
echo "Done! Your Android APK is ready at:"
echo "  android/app/build/outputs/apk/debug/app-debug.apk"
echo ""
echo "For Google Play Store AAB release, run:"
echo "  ./gradlew bundleRelease"
`;
    downloadTextFile('build-shadow-heist-apk.sh', script, 'text/x-shellscript;charset=utf-8');
    setDownloadNote('Downloaded build-shadow-heist-apk.sh — run in project root with Android SDK installed.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-xl bg-[#111723] border border-slate-700/90 rounded-lg overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0D121C]">
          <div className="flex items-center gap-3">
            <img
              src={ASSETS.appIcon}
              alt="Shadow Heist Android app icon"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg border border-[#E5A93C]/40 object-cover"
            />
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-100 leading-tight">
                Android Mobile &amp; APK Export
              </h2>
              <p className="text-xs text-slate-400">com.leostudios.shadowheist · Landscape Fullscreen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Android Mobile modal"
            className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto custom-scroll">
          {/* Option 1: Instant Mobile PWA Install */}
          <div className="bg-[#0B0F17] border border-[#E5A93C]/40 rounded-md p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#E5A93C] mb-1">
                  1. Instant Mobile Install (No PC Required)
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Install Shadow Heist straight onto your Android or iOS home screen as a fullscreen landscape mobile game with offline play and on-screen touch controls.
                </p>
              </div>
              {isInstalled ? (
                <span className="text-xs font-semibold text-emerald-400 whitespace-nowrap">Installed</span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="px-4 py-2 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-semibold text-xs rounded cursor-pointer whitespace-nowrap shrink-0"
                >
                  Install on Phone
                </button>
              ) : null}
            </div>

            {!isInstalled && !isInstallable && (
              <p className="mt-3 text-xs text-slate-400 border-t border-slate-800 pt-2.5">
                {isIOS
                  ? 'On iPhone/iPad Safari: Tap the Share icon and choose "Add to Home Screen".'
                  : 'On Android Chrome: Open this link on your phone, tap the menu (⋮), and tap "Install app" or "Add to Home screen".'}
              </p>
            )}
          </div>

          {/* Option 2: Download Real Android APK Build Package */}
          <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4">
            <h3 className="text-sm font-semibold text-slate-100 mb-1">
              2. Build Signed Android APK / Google Play AAB
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-3.5">
              Because web browsers cannot sign native Android binary `.apk` files without the Android SDK &amp; Gradle toolchain, download the ready-to-run Capacitor build kit below (or paste this PWA’s Shared URL into PWABuilder to generate an `.apk` in the cloud).
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadApkBuildScript}
                className="px-4 py-2 bg-[#38B2AC] hover:bg-teal-400 text-[#0B0E14] font-semibold text-xs rounded cursor-pointer whitespace-nowrap"
              >
                Download APK Build Script (.sh)
              </button>
              <button
                type="button"
                onClick={handleDownloadCapacitorConfig}
                className="px-4 py-2 bg-[#162030] hover:bg-[#1E2C42] border border-slate-700 text-slate-100 font-semibold text-xs rounded cursor-pointer whitespace-nowrap"
              >
                Download capacitor.config.json
              </button>
            </div>

            {downloadNote && (
              <p className="mt-3 text-xs text-emerald-400 font-medium">{downloadNote}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
