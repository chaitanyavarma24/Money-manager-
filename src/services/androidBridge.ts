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
  takeIncoming(): Promise<{ messages: NativeSmsItem[] }>;
  consumeLaunchRoute(): Promise<{ route?: string | null }>;
  permissionStatus(): Promise<{ granted: boolean }>;
}

const SmsReader = registerPlugin<SmsReaderPluginInterface>('SmsReader');

/** Bank SMS caught by the background receiver while the app was closed. */
export async function takeIncomingSms(): Promise<NativeSmsItem[]> {
  if (!isNativeAndroidApp()) return [];
  try {
    const res = await SmsReader.takeIncoming();
    return Array.isArray(res.messages) ? res.messages : [];
  } catch {
    return [];
  }
}

/** Screen a notification asked to open (e.g. "sms-review"). */
export async function consumeLaunchRoute(): Promise<string | null> {
  if (!isNativeAndroidApp()) return null;
  try {
    return (await SmsReader.consumeLaunchRoute()).route ?? null;
  } catch {
    return null;
  }
}

export async function smsPermissionGranted(): Promise<boolean> {
  if (!isNativeAndroidApp()) return false;
  try {
    return Boolean((await SmsReader.permissionStatus()).granted);
  } catch {
    return false;
  }
}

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
  /** The scanned QR's link. Its fields (mc, tr, tid, sign, mode...) are kept so merchant payments go through. */
  base?: string;
}): string {
  if (params.base) {
    try {
      const q = new URL(params.base).searchParams;
      const signed = q.has('sign');
      // A signed or fixed-amount QR must reach the UPI app exactly as printed.
      if (!signed && !q.get('am') && params.am && params.am > 0) q.set('am', params.am.toFixed(2));
      if (!q.get('cu')) q.set('cu', 'INR');
      if (!signed && !q.get('tn') && params.tn?.trim()) q.set('tn', params.tn.trim());
      return `upi://pay?${q.toString()}`;
    } catch {
      /* fall through to a plain link */
    }
  }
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
  /** Normalised upi://pay link when the input was a QR link (not a bare UPI ID) */
  uri?: string;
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
      uri: normalized,
    };
  } catch {
    return { valid: false, pa: '', pn: '', tn: '' };
  }
}

/** Opens a link outside the app (WhatsApp, browser download). Capacitor hands non-app URLs to Android. */
export function openExternal(url: string): void {
  if (isNativeAndroidApp()) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}

interface UpiPluginInterface {
  pay(o: { uri: string }): Promise<{ status: 'success' | 'pending' | 'failed' | 'cancelled' | 'unknown' | 'no-app'; raw?: string }>;
  pickContact(): Promise<{ name?: string; phone?: string; cancelled?: boolean }>;
}
const Upi = registerPlugin<UpiPluginInterface>('Upi');

export type UpiOutcome = 'success' | 'pending' | 'failed' | 'cancelled' | 'unknown' | 'no-app';

/** Opens the "Pay with" chooser (GPay, PhonePe, Paytm...) and returns what the UPI app reported. */
export async function payWithUpiApp(uri: string): Promise<UpiOutcome> {
  if (!isNativeAndroidApp()) {
    window.location.href = uri;
    return 'unknown';
  }
  try {
    return (await Upi.pay({ uri })).status;
  } catch {
    return 'unknown';
  }
}

/** Phone contact picker. No contacts permission needed: Android shares only the one you pick. */
export async function pickPhoneContact(): Promise<{ name: string; phone: string } | null> {
  if (!isNativeAndroidApp()) return null;
  try {
    const r = await Upi.pickContact();
    if (r.cancelled || !r.phone) return null;
    return { name: r.name ?? '', phone: r.phone };
  } catch {
    return null;
  }
}

/** Last 10 digits of an Indian mobile number, or null. */
export function tenDigitMobile(phone: string): string | null {
  const d = phone.replace(/\D/g, '');
  const m = d.length >= 10 ? d.slice(-10) : '';
  return /^[6-9]\d{9}$/.test(m) ? m : null;
}
