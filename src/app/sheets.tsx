import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { IntentDotTone } from '../design';
import type {
  PushRoute,
  RouteParams,
  SheetRoute,
  StackEntry,
  TabRoute,
  WalletSegment,
} from './routes';

import type { IntentType, TransactionType } from '../types/finance';

export interface LoggedOverlayState {
  amount: number;
  subtitle: string;
  nudgeLine: string;
  tone: IntentDotTone;
}

export interface LogDraft {
  kind: TransactionType;
  expr: string;
  merchant: string;
  accountId: string;
  categoryId: string;
  intent: IntentType;
  categoryOverridden: boolean;
  intentOverridden: boolean;
}

interface ToastState {
  message: string;
  undo?: () => void;
}

interface RevealState {
  tone: IntentDotTone;
  x: number;
  y: number;
}

interface NavigationContextValue {
  activeTab: TabRoute;
  walletSegment: WalletSegment;
  pushStack: Array<StackEntry<PushRoute>>;
  sheetStack: Array<StackEntry<SheetRoute>>;
  loggedState: LoggedOverlayState | null;
  revealState: RevealState | null;
  toast: ToastState | null;
  logDraft: LogDraft | null;
  setLogDraft: (draft: LogDraft | null) => void;
  setTab: (tab: TabRoute) => void;
  setWalletSegment: (seg: WalletSegment) => void;
  push: (route: PushRoute, params?: RouteParams) => void;
  replacePush: (route: PushRoute, params?: RouteParams) => void;
  openSheet: (route: SheetRoute, params?: RouteParams) => void;
  replaceSheet: (route: SheetRoute, params?: RouteParams) => void;
  pop: () => boolean;
  resetToTab: (tab: TabRoute) => void;
  triggerLoggedReveal: (
    origin: { clientX: number; clientY: number },
    payload: LoggedOverlayState
  ) => void;
  closeLogged: () => void;
  showToast: (message: string, undo?: () => void) => void;
  dismissToast: () => void;
  registerFrameRef: (el: HTMLDivElement | null) => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabRoute>('home');
  const [walletSegment, setWalletSegment] = useState<WalletSegment>('accounts');
  const [pushStack, setPushStack] = useState<Array<StackEntry<PushRoute>>>([]);
  const [sheetStack, setSheetStack] = useState<Array<StackEntry<SheetRoute>>>([]);
  const [loggedState, setLoggedState] = useState<LoggedOverlayState | null>(null);
  const [revealState, setRevealState] = useState<RevealState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [logDraft, setLogDraft] = useState<LogDraft | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const registerFrameRef = useCallback((el: HTMLDivElement | null) => {
    frameRef.current = el;
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, undo ? 4000 : 2600);
  }, []);

  const setTab = useCallback((tab: TabRoute) => {
    setActiveTab(tab);
  }, []);

  const push = useCallback((route: PushRoute, params?: RouteParams) => {
    setPushStack((prev) => [...prev, { id: nextId(route), route, params }]);
  }, []);

  const replacePush = useCallback((route: PushRoute, params?: RouteParams) => {
    setPushStack((prev) => {
      const copy = prev.slice(0, -1);
      return [...copy, { id: nextId(route), route, params }];
    });
  }, []);

  const openSheet = useCallback((route: SheetRoute, params?: RouteParams) => {
    setSheetStack((prev) => [...prev, { id: nextId(route), route, params }]);
  }, []);

  const replaceSheet = useCallback((route: SheetRoute, params?: RouteParams) => {
    setSheetStack((prev) => {
      const copy = prev.slice(0, -1);
      return [...copy, { id: nextId(route), route, params }];
    });
  }, []);

  const resetToTab = useCallback((tab: TabRoute) => {
    setLoggedState(null);
    setSheetStack([]);
    setPushStack([]);
    setActiveTab(tab);
  }, []);

  const closeLogged = useCallback(() => {
    setLoggedState(null);
    setSheetStack([]);
    setPushStack([]);
    setActiveTab('home');
  }, []);

  const triggerLoggedReveal = useCallback(
    (origin: { clientX: number; clientY: number }, payload: LoggedOverlayState) => {
      const rect = frameRef.current?.getBoundingClientRect();
      const x = rect ? origin.clientX - rect.left : 195;
      const y = rect ? origin.clientY - rect.top : 420;

      setRevealState({ tone: payload.tone, x, y });
      window.setTimeout(() => {
        setSheetStack([]);
        setPushStack([]);
        setLoggedState(payload);
      }, 540);
      window.setTimeout(() => {
        setRevealState(null);
      }, 780);
    },
    []
  );

  /**
   * Pops top sheet -> top pushed screen -> returns to home tab.
   * Returns true if navigation handled the back event; false if already at Home root.
   */
  const pop = useCallback((): boolean => {
    if (loggedState) {
      closeLogged();
      return true;
    }
    if (sheetStack.length > 0) {
      setSheetStack((prev) => prev.slice(0, -1));
      return true;
    }
    if (pushStack.length > 0) {
      setPushStack((prev) => prev.slice(0, -1));
      return true;
    }
    if (activeTab !== 'home') {
      setActiveTab('home');
      return true;
    }
    return false;
  }, [activeTab, closeLogged, loggedState, pushStack.length, sheetStack.length]);

  // Wire Android hardware back button (Capacitor App / Cordova backbutton) + Escape key
  useEffect(() => {
    const handleHardwareBack = (e?: Event) => {
      const handled = pop();
      if (handled) {
        e?.preventDefault?.();
        return;
      }
      const cap = (window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: { App?: { exitApp?: () => void } };
        };
      }).Capacitor;
      if (cap?.isNativePlatform?.()) {
        cap.Plugins?.App?.exitApp?.();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pop();
      }
    };

    const onCordovaBack = (e: Event) => handleHardwareBack(e);
    document.addEventListener('backbutton', onCordovaBack);
    window.addEventListener('keydown', onKeyDown);

    // Capacitor 7 App plugin listener when available in native WebView
    const cap = (window as unknown as {
      Capacitor?: {
        Plugins?: {
          App?: {
            addListener?: (
              ev: string,
              cb: () => void
            ) => Promise<{ remove: () => void }> | { remove: () => void };
          };
        };
      };
    }).Capacitor;

    let capHandle: { remove: () => void } | null = null;
    const maybePromise = cap?.Plugins?.App?.addListener?.('backButton', () => handleHardwareBack());
    if (maybePromise && 'then' in maybePromise) {
      void maybePromise.then((h) => {
        capHandle = h;
      });
    } else if (maybePromise) {
      capHandle = maybePromise;
    }

    return () => {
      document.removeEventListener('backbutton', onCordovaBack);
      window.removeEventListener('keydown', onKeyDown);
      capHandle?.remove?.();
    };
  }, [pop]);

  const value = useMemo<NavigationContextValue>(
    () => ({
      activeTab,
      walletSegment,
      pushStack,
      sheetStack,
      loggedState,
      revealState,
      toast,
      logDraft,
      setLogDraft,
      setTab,
      setWalletSegment,
      push,
      replacePush,
      openSheet,
      replaceSheet,
      pop,
      resetToTab,
      triggerLoggedReveal,
      closeLogged,
      showToast,
      dismissToast,
      registerFrameRef,
    }),
    [
      activeTab,
      walletSegment,
      pushStack,
      sheetStack,
      loggedState,
      revealState,
      toast,
      logDraft,
      setTab,
      push,
      replacePush,
      openSheet,
      replaceSheet,
      pop,
      resetToTab,
      triggerLoggedReveal,
      closeLogged,
      showToast,
      dismissToast,
      registerFrameRef,
    ]
  );

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used inside NavigationProvider');
  return ctx;
}
