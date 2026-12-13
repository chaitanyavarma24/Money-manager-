import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { isNativeAndroidApp } from '../services/androidBridge';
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
    void scanSms(firstTime ? 30 : 3, firstTime).then((res) => {
      if (res.added > 0) {
        navRef.current.showToast(
          firstTime ? `Found ${res.added} payments in your SMS` : `${res.added} new from SMS`
        );
      }
    });
  }, [loading, state, scanSms, mutate]);

  // Resume scan
  useEffect(() => {
    if (!isNativeAndroidApp()) return;
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return;
      void scanSms(3).then((res) => {
        if (res.added > 0) navRef.current.showToast(`${res.added} new from SMS`);
      });
    });
    return () => {
      void sub.then((h) => h.remove());
    };
  }, [scanSms]);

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
