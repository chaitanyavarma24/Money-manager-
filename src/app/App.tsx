import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { NavPill, Toast, toneToVar } from '../design';
import { NavigationProvider, useNavigation } from './sheets';
import { StoreProvider, useStore } from './store';
import { UpdateProvider } from './update';
import { useEffect } from 'react';
import { useNativeLifecycle } from './native';
import type { PushRoute, RouteParams, SheetRoute, TabRoute } from './routes';
import {
  BudgetsScreen,
  DesignShowcaseScreen,
  HomeScreen,
  InsightsScreen,
  LedgerScreen,
  LogSheetScreen,
  LoggedScreen,
  PaySheetScreen,
  PeopleScreen,
  PersonDetailScreen,
  ProfileScreen,
  ScanPayScreen,
  SettingsScreen,
  SmsReviewScreen,
  SplitSheetScreen,
  TransactionDetailScreen,
  WalletScreen,
  WorthItScreen,
  WorthItSummaryScreen,
} from '../screens';

const SHEET_EASE = [0.32, 0.72, 0, 1] as const;

function renderTabScreen(tab: TabRoute) {
  switch (tab) {
    case 'people':
      return <PeopleScreen />;
    case 'home':
      return <HomeScreen />;
    case 'insights':
      return <InsightsScreen />;
    case 'wallet':
      return <WalletScreen />;
  }
}

function renderPushScreen(route: PushRoute, params?: RouteParams) {
  switch (route) {
    case 'transaction-detail':
      return <TransactionDetailScreen transactionId={params?.transactionId} />;
    case 'budgets':
      return <BudgetsScreen />;
    case 'worth-it':
      return <WorthItScreen />;
    case 'worth-it-summary':
      return <WorthItSummaryScreen session={params?.worthItSession} />;
    case 'person-detail':
      return <PersonDetailScreen personId={params?.personId} />;
    case 'profile':
      return <ProfileScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'design-showcase':
      return <DesignShowcaseScreen />;
  }
}

function renderSheetScreen(route: SheetRoute, params?: RouteParams) {
  switch (route) {
    case 'ledger':
      return <LedgerScreen />;
    case 'log':
      return <LogSheetScreen transactionId={params?.transactionId} />;
    case 'scan-pay':
      return <ScanPayScreen />;
    case 'pay':
      return (
        <PaySheetScreen
          payeeName={params?.payeeName}
          payeeVpa={params?.payeeVpa}
          payeeVpaGuess={params?.payeeVpaGuess}
          payeeQr={params?.payeeQr}
          demoAmount={params?.demoAmount}
        />
      );
    case 'sms-review':
      return <SmsReviewScreen />;
    case 'split':
      return <SplitSheetScreen personId={params?.personId} transactionId={params?.transactionId} />;
  }
}

function AppShell() {
  const {
    activeTab,
    setTab,
    pushStack,
    sheetStack,
    loggedState,
    revealState,
    toast,
    dismissToast,
    registerFrameRef,
  } = useNavigation();

  const reduced = useReducedMotion();
  const nav = useNavigation();
  const store = useStore();
  useNativeLifecycle();
  useEffect(() => {
    if (import.meta.env.DEV) {
      (window as unknown as { __intent?: unknown }).__intent = { nav, store };
    }
  }, [nav, store]);

  const hasPush = pushStack.length > 0;
  const hasSheet = sheetStack.length > 0;

  // Root layer background animation (behind push or behind sheet)
  const rootLayerAnimate = reduced
    ? { opacity: 1 }
    : hasPush
      ? { x: '-28%', scale: 1, filter: 'brightness(0.6)' }
      : hasSheet
        ? { x: '0%', scale: 0.93, filter: 'brightness(0.55)' }
        : { x: '0%', scale: 1, filter: 'brightness(1)' };

  return (
    <div className="intent-app-root">
      <div ref={registerFrameRef} className="intent-app-column">
        {/* Tab Layer + Floating NavPill */}
        <motion.div
          animate={rootLayerAnimate}
          transition={{
            duration: reduced ? 0.15 : hasSheet && !hasPush ? 0.52 : 0.44,
            ease: SHEET_EASE,
          }}
          className="absolute inset-0 overflow-hidden bg-[var(--bg)]"
          // Layers under a pushed screen or sheet can't be tapped or focused (TalkBack, keyboard).
          inert={hasPush || hasSheet}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: 10, scale: 0.99 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduced ? 0.15 : 0.32,
                ease: SHEET_EASE,
              }}
              className="absolute inset-0"
            >
              {renderTabScreen(activeTab)}
            </motion.div>
          </AnimatePresence>

          {/* NavPill stays anchored on root tab screens */}
          <NavPill activeTab={activeTab} onSelect={setTab} />
        </motion.div>

        {/* Push Stack */}
        <AnimatePresence>
          {pushStack.map((entry, idx) => {
            const isTopPush = idx === pushStack.length - 1;
            const isCoveredByPush = idx < pushStack.length - 1;
            const isCoveredBySheet = isTopPush && hasSheet;

            const animateState = reduced
              ? { opacity: 1 }
              : isCoveredByPush
                ? { x: '-28%', scale: 1, filter: 'brightness(0.6)' }
                : isCoveredBySheet
                  ? { x: '0%', scale: 0.93, filter: 'brightness(0.55)' }
                  : { x: '0%', scale: 1, filter: 'brightness(1)' };

            return (
              <motion.div
                key={entry.id}
                initial={reduced ? { opacity: 0 } : { x: '100%' }}
                animate={animateState}
                exit={reduced ? { opacity: 0 } : { x: '100%' }}
                transition={{
                  duration: reduced ? 0.15 : isTopPush ? 0.46 : 0.42,
                  ease: SHEET_EASE,
                }}
                style={{ zIndex: 20 + idx }}
                className="absolute inset-0 bg-[var(--bg)] overflow-hidden"
                inert={isCoveredByPush || hasSheet}
              >
                {renderPushScreen(entry.route, entry.params)}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Sheet Stack */}
        <AnimatePresence>
          {sheetStack.map((entry, idx) => {
            const isTopSheet = idx === sheetStack.length - 1;
            return (
              <motion.div
                key={entry.id}
                initial={reduced ? { opacity: 0 } : { y: '100%' }}
                animate={
                  reduced
                    ? { opacity: 1 }
                    : isTopSheet
                      ? { y: '0%', scale: 1, filter: 'brightness(1)' }
                      : { y: '0%', scale: 0.95, filter: 'brightness(0.75)' }
                }
                exit={reduced ? { opacity: 0 } : { y: '100%' }}
                transition={{
                  duration: reduced ? 0.15 : 0.52,
                  ease: SHEET_EASE,
                }}
                style={{ zIndex: 40 + idx }}
                className="absolute inset-0 overflow-hidden"
                inert={!isTopSheet}
              >
                {renderSheetScreen(entry.route, entry.params)}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Circular Confirm Reveal */}
        <AnimatePresence>
          {revealState && (
            <motion.div
              key="intent-reveal"
              initial={
                reduced
                  ? { opacity: 0 }
                  : { clipPath: `circle(0px at ${revealState.x}px ${revealState.y}px)` }
              }
              animate={
                reduced
                  ? { opacity: 1 }
                  : { clipPath: `circle(1000px at ${revealState.x}px ${revealState.y}px)` }
              }
              exit={{ opacity: 0 }}
              transition={{
                duration: reduced ? 0.15 : 0.56,
                ease: SHEET_EASE,
              }}
              style={{ backgroundColor: toneToVar(revealState.tone) }}
              className="absolute inset-0 z-[45] pointer-events-none"
            />
          )}
        </AnimatePresence>

        {/* Full-Screen Logged Confirmation */}
        <AnimatePresence>
          {loggedState && <LoggedScreen key="intent-logged" state={loggedState} />}
        </AnimatePresence>

        {/* Floating Toast with optional Undo */}
        <Toast
          message={toast?.message ?? null}
          onUndo={
            toast?.undo
              ? () => {
                  const fn = toast.undo;
                  dismissToast();
                  fn?.();
                }
              : undefined
          }
          onDismiss={dismissToast}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <NavigationProvider>
          <UpdateProvider>
          <AppShell />
          </UpdateProvider>
        </NavigationProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
