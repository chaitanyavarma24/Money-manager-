import { LocalNotifications } from '@capacitor/local-notifications';
import type { RecurringExpense } from '../types/finance';
import { isNativeAndroidApp } from './androidBridge';

/** Bill reminders use ids 1000-1999 so we can cancel and reschedule them as a set. */
const BILL_BASE = 1000;

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isNativeAndroidApp()) return false;
  try {
    const cur = await LocalNotifications.checkPermissions();
    if (cur.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

export async function notificationsAllowed(): Promise<boolean> {
  if (!isNativeAndroidApp()) return false;
  try {
    return (await LocalNotifications.checkPermissions()).display === 'granted';
  } catch {
    return false;
  }
}

function fmt(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

/** Reschedules a reminder at 9 am, `remindDaysBefore` days before each active bill. */
export async function scheduleBillReminders(bills: RecurringExpense[], enabled: boolean): Promise<void> {
  if (!isNativeAndroidApp()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter((n) => n.id >= BILL_BASE && n.id < BILL_BASE + 1000);
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
    if (!enabled || !(await notificationsAllowed())) return;

    const now = Date.now();
    const list = bills
      .filter((b) => b.isActive && b.type === 'expense')
      .map((b, i) => {
        const at = new Date(`${b.nextDueDate}T09:00:00`);
        at.setDate(at.getDate() - Math.max(0, b.remindDaysBefore ?? 2));
        const days = Math.max(0, b.remindDaysBefore ?? 2);
        return {
          id: BILL_BASE + i,
          title: `${b.title} · ${fmt(b.amount)}`,
          body: days === 0 ? 'Due today' : `Due in ${days} day${days > 1 ? 's' : ''}. Tap to mark it paid.`,
          schedule: { at, allowWhileIdle: true },
          extra: { route: 'bills', billId: b.id },
        };
      })
      .filter((n) => n.schedule.at.getTime() > now)
      .slice(0, 60);
    if (list.length) await LocalNotifications.schedule({ notifications: list });
  } catch {
    /* reminders are best effort */
  }
}

export function onNotificationTap(handler: (extra: Record<string, string>) => void): () => void {
  if (!isNativeAndroidApp()) return () => undefined;
  const sub = LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
    handler((ev.notification.extra ?? {}) as Record<string, string>);
  });
  return () => {
    void sub.then((h) => h.remove());
  };
}
