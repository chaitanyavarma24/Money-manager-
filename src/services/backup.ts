import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { IntentSpendStoreState } from '../types/finance';
import { isNativeAndroidApp } from './androidBridge';
import { normalizeState } from './storage';

export interface BackupFile {
  app: 'intent';
  version: 1;
  exportedAt: string;
  data: IntentSpendStoreState;
}

function fileName(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `intent-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

/** Writes a JSON backup and opens the share sheet (Drive, WhatsApp, Files...). */
export async function exportBackup(state: IntentSpendStoreState): Promise<'shared' | 'downloaded'> {
  const payload: BackupFile = { app: 'intent', version: 1, exportedAt: new Date().toISOString(), data: state };
  const json = JSON.stringify(payload, null, 1);
  const name = fileName();
  if (isNativeAndroidApp()) {
    const res = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Intent backup', url: res.uri, dialogTitle: 'Save your Intent backup' });
    return 'shared';
  }
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}

/** Validates a backup file the user picked. Throws a readable message when it is not ours. */
export async function readBackup(file: File): Promise<IntentSpendStoreState> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not a backup');
  }
  // New backups wrap the data; backups from the first IntentSpend version are the bare state.
  const p = parsed as Partial<BackupFile> & Partial<IntentSpendStoreState>;
  const data = (p?.app === 'intent' ? p.data : p) as Partial<IntentSpendStoreState> | undefined;
  if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) {
    throw new Error('That file is not an Intent backup');
  }
  return normalizeState(data);
}
