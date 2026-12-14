import { App as CapApp } from '@capacitor/app';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNativeAndroidApp, openExternal } from './androidBridge';

/**
 * The code repo is private, so CI publishes each signed APK to this public
 * releases-only repo. The app reads it to find and install updates.
 */
export const RELEASES_REPO = 'teja-bot5/intent-releases';
export const RELEASES_PAGE = `https://github.com/${RELEASES_REPO}/releases/latest`;

export interface UpdateInfo {
  current: string;
  latest?: string;
  apkUrl?: string;
  sizeMb?: number;
  notes?: string;
  available: boolean;
  /** Why we couldn't check (offline, no release yet) */
  error?: string;
}

interface AppUpdaterPlugin {
  canInstall(): Promise<{ allowed: boolean }>;
  openInstallPermission(): Promise<void>;
  downloadAndInstall(o: { url: string; version: string }): Promise<{ status: 'installing' | 'needs-permission' }>;
  addListener(event: 'progress', cb: (e: { percent: number }) => void): Promise<PluginListenerHandle>;
}
const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

function parts(v: string): number[] {
  return v.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
}

export function isNewer(latest: string, current: string): boolean {
  const a = parts(latest);
  const b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

export async function currentVersion(): Promise<string> {
  if (!isNativeAndroidApp()) return 'web';
  try {
    return (await CapApp.getInfo()).version;
  } catch {
    return '';
  }
}

/** Release notes: the first lines of the merge message, without the install boilerplate. */
function cleanNotes(body?: string): string {
  if (!body) return '';
  return body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/install or update|download the `\.apk`|^merge pull request/i.test(l))
    .slice(0, 8)
    .join('\n');
}

export async function checkForUpdate(): Promise<UpdateInfo> {
  const current = await currentVersion();
  try {
    const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (res.status === 404) return { current, available: false, error: 'No release published yet' };
    if (!res.ok) return { current, available: false, error: 'Could not reach GitHub' };
    const json = (await res.json()) as {
      tag_name?: string;
      body?: string;
      assets?: Array<{ name: string; browser_download_url: string; size: number }>;
    };
    const latest = (json.tag_name ?? '').replace(/^v/i, '');
    const apk = json.assets?.find((a) => a.name.endsWith('.apk') && !a.name.includes('debug'));
    return {
      current,
      latest,
      apkUrl: apk?.browser_download_url,
      sizeMb: apk ? Math.round((apk.size / 1_048_576) * 10) / 10 : undefined,
      notes: cleanNotes(json.body),
      available: Boolean(apk && latest && current && current !== 'web' && isNewer(latest, current)),
    };
  } catch {
    return { current, available: false, error: 'You look offline' };
  }
}

export type InstallOutcome = 'installing' | 'needs-permission' | 'opened-browser' | 'failed';

/**
 * Downloads the APK inside the app (with progress) and opens Android's installer.
 * Falls back to the browser outside the Android app.
 */
export async function installUpdate(info: UpdateInfo, onProgress: (pct: number) => void): Promise<InstallOutcome> {
  if (!info.apkUrl) return 'failed';
  if (!isNativeAndroidApp()) {
    openExternal(info.apkUrl);
    return 'opened-browser';
  }
  let sub: PluginListenerHandle | undefined;
  try {
    const { allowed } = await AppUpdater.canInstall();
    if (!allowed) {
      await AppUpdater.openInstallPermission();
      return 'needs-permission';
    }
    sub = await AppUpdater.addListener('progress', (e) => onProgress(e.percent));
    const res = await AppUpdater.downloadAndInstall({ url: info.apkUrl, version: info.latest ?? 'latest' });
    return res.status;
  } catch {
    return 'failed';
  } finally {
    void sub?.remove();
  }
}
