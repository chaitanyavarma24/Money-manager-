import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { consumeLaunchRoute, isNativeAndroidApp } from '../services/androidBridge';
import { ensureNotificationPermission, onNotificationTap, scheduleBillReminders } from '../services/notifications';
import { checkForUpdate } from '../services/updates';
import { useUpdate } from './update';
import { useNavigation } from './sheets';
import { useStore } from './store';

/**
 * Android glue:
 * - first launch asks for SMS access once (plain system popup) and scans 30 days
 * - every later launch and every return to the app scans the last 3 days
 * - hardware back closes the top layer, then goes Home, then exits
 */
export function useNativeLifecycle(): void {
  const nav = useNavigation();
  const { state, loading, scanSms, mutate } = useStore();
  const { showUpdate } = useUpdate();
  const navRef = useRef(nav);
  navRef.current = nav;
  const started = useRef(false);

  // Launch scan
  useEffect(() => {
    if (!isNativeAndroidApp() || loading || !state || started.current) return;
    started.current = true;
    const firstTime = !state.preferences.smsPromptedAt;
    if (firstTime) {
      mutate((prev) => ({ ...prev, preferences: { ...prev.preferences, smsPromptedAt: new Date().toISOString() } }));
    }
    void (async () => {
      const res = await scanSms(firstTime ? 30 : 3, firstTime);
      if (firstTime) await ensureNotificationPermission();
      const route = await consumeLaunchRoute();
      if (route === 'sms-review') navRef.current.openSheet('sms-review');
      else if (res.added > 0) {
        navRef.current.showToast(firstTime ? `Found ${res.added} payments in your SMS` : `${res.added} new from SMS`);
      }
    })();
  }, [loading, state, scanSms, mutate]);

  // Resume scan
  useEffect(() => {
    if (!isNativeAndroidApp()) return;
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return;
      void (async () => {
        const res = await scanSms(3);
        const route = await consumeLaunchRoute();
        if (route === 'sms-review') navRef.current.openSheet('sms-review');
        else if (res.added > 0) navRef.current.showToast(`${res.added} new from SMS`);
      })();
    });
    return () => {
      void sub.then((h) => h.remove());
    };
  }, [scanSms]);

  // Look for a newer version when the app opens and whenever it comes back to the front
  // (at most every 30 minutes, so it stays light on data).
  useEffect(() => {
    if (!isNativeAndroidApp() || loading) return;
    const KEY = 'intent_update_checked';
    let shown = false;
    const check = () => {
      try {
        const last = Number(localStorage.getItem(KEY) || 0);
        if (Date.now() - last < 30 * 60_000) return;
      } catch {
        /* ignore */
      }
      void checkForUpdate().then((u) => {
        if (u.error) return; // offline: try again next time
        try {
          localStorage.setItem(KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
        if (u.available && !shown) {
          shown = true;
          showUpdate(u);
        }
      });
    };
    const t = window.setTimeout(check, 3000);
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) check();
    });
    return () => {
      window.clearTimeout(t);
      void sub.then((h) => h.remove());
    };
  }, [loading, showUpdate]);

  // Bill reminders follow the bills list and the setting
  const recurring = state?.recurring;
  const billsOn = state?.preferences.billReminders !== false;
  useEffect(() => {
    if (!isNativeAndroidApp() || !recurring) return;
    void scheduleBillReminders(recurring, billsOn);
  }, [recurring, billsOn]);

  useEffect(
    () =>
      onNotificationTap((extra) => {
        if (extra.route === 'bills') {
          navRef.current.resetToTab('people');
          navRef.current.setWalletSegment('bills');
        }
      }),
    []
  );

  // Hardware back
  useEffect(() => {
    if (!isNativeAndroidApp()) return;
    const sub = CapApp.addListener('backButton', () => {
      const n = navRef.current;
      if (n.loggedState) {
        n.closeLogged();
        return;
      }
      if (n.toast) n.dismissToast();
      if (n.pop()) return;
      if (n.activeTab !== 'home') {
        n.setTab('home');
        return;
      }
      void CapApp.exitApp();
    });
    return () => {
      void sub.then((h) => h.remove());
    };
  }, []);

}
