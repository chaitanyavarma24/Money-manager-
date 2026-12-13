import { App as CapApp } from '@capacitor/app';
import { isNativeAndroidApp, openExternal } from './androidBridge';

const REPO = 'chaitanyavarma24/Money-manager-';
export const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

export interface UpdateInfo {
  current: string;
  latest?: string;
  apkUrl?: string;
  available: boolean;
  /** Why we couldn't check (offline, private repo, no release yet) */
  error?: string;
}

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

/** Asks GitHub for the newest release and its APK. Works when the repository is public. */
export async function checkForUpdate(): Promise<UpdateInfo> {
  const current = await currentVersion();
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) return { current, available: false, error: 'No public release to check' };
    if (!res.ok) return { current, available: false, error: 'Could not reach GitHub' };
    const json = (await res.json()) as { tag_name?: string; assets?: Array<{ name: string; browser_download_url: string }> };
    const latest = (json.tag_name ?? '').replace(/^v/i, '');
    const apk = json.assets?.find((a) => a.name.endsWith('.apk'));
    return {
      current,
      latest,
      apkUrl: apk?.browser_download_url,
      available: Boolean(latest && current && current !== 'web' && isNewer(latest, current)),
    };
  } catch {
    return { current, available: false, error: 'You look offline' };
  }
}

/** Opens the APK download in the phone's browser; Android then offers to install it over this one. */
export function openUpdate(info: UpdateInfo): void {
  openExternal(info.apkUrl ?? RELEASES_PAGE);
}
