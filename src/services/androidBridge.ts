import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeSmsItem {
  id: string;
  address: string;
  body: string;
  date: number;
}

interface SmsReaderPluginInterface {
  getRecentMessages(options: { daysBack?: number; limit?: number; prompt?: boolean }): Promise<{
    granted: boolean;
    messages: NativeSmsItem[];
  }>;
}

const SmsReader = registerPlugin<SmsReaderPluginInterface>('SmsReader');

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function readNativeBankSms(daysBack = 30, prompt = false): Promise<{
  supported: boolean;
  granted: boolean;
  messages: NativeSmsItem[];
}> {
  if (!isNativeAndroidApp()) {
    return { supported: false, granted: false, messages: [] };
  }
  try {
    const res = await SmsReader.getRecentMessages({ daysBack, limit: 400, prompt });
    return {
      supported: true,
      granted: Boolean(res.granted),
      messages: Array.isArray(res.messages) ? res.messages : [],
    };
  } catch {
    return { supported: true, granted: false, messages: [] };
  }
}

export function buildUpiPaymentUri(params: {
  pa: string;
  pn?: string;
  am?: number;
  tn?: string;
}): string {
  const q = new URLSearchParams();
  q.set('pa', params.pa.trim());
  if (params.pn?.trim()) q.set('pn', params.pn.trim());
  if (params.am && params.am > 0) q.set('am', params.am.toFixed(2));
  q.set('cu', 'INR');
  if (params.tn?.trim()) q.set('tn', params.tn.trim());
  return `upi://pay?${q.toString()}`;
}

export function parseUpiQrPayload(raw: string): {
  valid: boolean;
  pa: string;
  pn: string;
  am?: number;
  tn: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, pa: '', pn: '', tn: '' };
  }

  // Handle raw UPI ID directly (e.g. merchant@okaxis)
  if (/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(trimmed)) {
    return {
      valid: true,
      pa: trimmed,
      pn: trimmed.split('@')[0].replace(/[._-]+/g, ' '),
      tn: '',
    };
  }

  try {
    const normalized = trimmed.startsWith('upi://') ? trimmed : `upi://pay?${trimmed}`;
    const url = new URL(normalized);
    if (url.protocol !== 'upi:') {
      return { valid: false, pa: '', pn: '', tn: '' };
    }
    const pa = url.searchParams.get('pa')?.trim() ?? '';
    if (!pa || !pa.includes('@')) {
      return { valid: false, pa: '', pn: '', tn: '' };
    }
    const pn = url.searchParams.get('pn')?.trim() || pa.split('@')[0];
    const amStr = url.searchParams.get('am');
    const amNum = amStr ? Number(amStr) : undefined;
    const tn = url.searchParams.get('tn')?.trim() ?? '';
    return {
      valid: true,
      pa,
      pn,
      am: amNum && Number.isFinite(amNum) && amNum > 0 ? amNum : undefined,
      tn,
    };
  } catch {
    return { valid: false, pa: '', pn: '', tn: '' };
  }
}
