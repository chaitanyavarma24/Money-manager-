import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { INTENT_META, INTENT_ORDER } from '../data/defaults';
import { buildUpiPaymentUri, parseUpiQrPayload } from '../services/androidBridge';
import type { Category, IntentType, PaymentAccount } from '../types/finance';
import { formatINR } from '../utils/financeIntelligence';

export interface QrPaySubmission {
  pa: string;
  pn: string;
  amount: number;
  note: string;
  categoryId: string;
  accountId: string;
  intent: IntentType;
  isPlanned: boolean;
  split?: {
    friendName: string;
    owedAmount: number;
  };
}

export function QrPaySheet({
  isOpen,
  categories,
  accounts,
  currentAvoidableSpend,
  onClose,
  onLogAndLaunch,
}: {
  isOpen: boolean;
  categories: Category[];
  accounts: PaymentAccount[];
  currentAvoidableSpend: number;
  onClose: () => void;
  onLogAndLaunch: (payload: QrPaySubmission) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const upiAccounts = accounts.filter((a) => a.kind === 'upi');
  const defaultAccountId = upiAccounts[0]?.id ?? accounts[0]?.id ?? '';

  const [scanningCamera, setScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');

  // Parsed Payee & Intent form state
  const [payeeVpa, setPayeeVpa] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [categoryId, setCategoryId] = useState(expenseCategories[0]?.id ?? '');
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [intent, setIntent] = useState<IntentType>('planned');
  const [isPlanned, setIsPlanned] = useState(true);

  // Split with friend toggle
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [splitAmountStr, setSplitAmountStr] = useState('');

  // Ready UPI Launch state after logging
  const [launchedUri, setLaunchedUri] = useState<string | null>(null);
  const [copiedVpa, setCopiedVpa] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScanningCamera(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setCameraError('');
    setLaunchedUri(null);
    setCopiedVpa(false);
    setManualInput('');
    setPayeeVpa('');
    setPayeeName('');
    setAmountStr('');
    setNote('');
    setCategoryId(expenseCategories[0]?.id ?? '');
    setAccountId(defaultAccountId);
    setIntent('planned');
    setIsPlanned(true);
    setSplitEnabled(false);
    setFriendName('');
    setSplitAmountStr('');
  }, [isOpen, stopCamera, defaultAccountId]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const applyParsedQr = useCallback(
    (rawPayload: string): boolean => {
      const parsed = parseUpiQrPayload(rawPayload);
      if (!parsed.valid) return false;
      setPayeeVpa(parsed.pa);
      setPayeeName(parsed.pn);
      if (parsed.am) setAmountStr(String(parsed.am));
      if (parsed.tn) setNote(parsed.tn);
      setCameraError('');
      stopCamera();
      return true;
    },
    [stopCamera]
  );

  const startCameraScan = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser. Upload a QR screenshot or enter a UPI ID below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setScanningCamera(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data && applyParsedQr(code.data)) {
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('Could not start camera permission. You can upload a QR photo or enter a UPI ID below.');
      stopCamera();
    }
  };

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (!decoded?.data || !applyParsedQr(decoded.data)) {
          setCameraError('Could not find a valid UPI QR code inside that image.');
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!isOpen) return null;

  const numericAmount = Number(amountStr) || 0;
  const splitAmount = Number(splitAmountStr) || 0;
  const isImpulsiveWarning = intent === 'impulsive' || intent === 'regrettable';

  const handleProceedAndLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payeeVpa.includes('@')) {
      setCameraError('Enter or scan a valid UPI ID (e.g. name@bank).');
      return;
    }
    if (numericAmount <= 0) {
      setCameraError('Enter an amount greater than ₹0.');
      return;
    }

    const payload: QrPaySubmission = {
      pa: payeeVpa.trim(),
      pn: payeeName.trim() || payeeVpa.split('@')[0],
      amount: Math.round(numericAmount * 100) / 100,
      note: note.trim(),
      categoryId,
      accountId,
      intent,
      isPlanned,
      split:
        splitEnabled && friendName.trim() && splitAmount > 0
          ? { friendName: friendName.trim(), owedAmount: Math.round(splitAmount * 100) / 100 }
          : undefined,
    };

    onLogAndLaunch(payload);

    const uri = buildUpiPaymentUri({
      pa: payload.pa,
      pn: payload.pn,
      am: payload.amount,
      tn: payload.note || `IntentSpend: ${INTENT_META[payload.intent].label}`,
    });
    setLaunchedUri(uri);

    // On mobile/Android, immediately navigate to the upi:// deep link to open GPay/PhonePe/Paytm chooser
    if (/android/i.test(navigator.userAgent)) {
      window.location.href = uri;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Scan UPI QR and pay with intent"
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Scan & Pay with Intent
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR Pay"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <canvas ref={canvasRef} className="hidden" />

          {launchedUri ? (
            <div className="py-4 space-y-5 text-center">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Logged {formatINR(numericAmount)} to {payeeName || payeeVpa}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Intent saved ({INTENT_META[intent].label}). Tap below to complete payment in GPay, PhonePe, Paytm, or BHIM.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                  {payeeVpa}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(payeeVpa);
                    setCopiedVpa(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedVpa ? 'Copied' : 'Copy UPI ID'}</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={launchedUri}
                  className="flex-1 h-12 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <span>Open UPI App to Pay</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-12 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : !payeeVpa ? (
            /* Step 1: Scan Camera, Upload QR Screenshot, or Enter UPI ID */
            <div className="space-y-4">
              {scanningCamera ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border border-slate-700">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 border-2 border-teal-400/70 m-8 rounded-2xl pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Stop Camera
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={startCameraScan}
                    className="h-24 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 bg-slate-50 dark:bg-slate-800/60 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <Camera className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                    <span>Scan Live UPI QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-24 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 bg-slate-50 dark:bg-slate-800/60 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <ImagePlus className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                    <span>Upload QR Screenshot</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadQrImage}
                    className="hidden"
                  />
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Or Enter UPI ID / Paste QR Link
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      applyParsedQr('upi://pay?pa=chai.point@okaxis&pn=Chai%20Point&am=180&tn=Evening%20Snacks')
                    }
                    className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                  >
                    Try Demo QR
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. merchant@okhdfcbank or upi://pay?pa=..."
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!applyParsedQr(manualInput)) {
                        setCameraError('Enter a valid UPI ID (example@bank) or upi://pay link.');
                      }
                    }}
                    className="h-11 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </div>

              {cameraError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{cameraError}</p>
              )}
            </div>
          ) : (
            /* Step 2: Enter Amount, Spending Intent & Optional Split BEFORE Paying */
            <form onSubmit={handleProceedAndLaunch} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    Paying {payeeName || payeeVpa}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {payeeVpa}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPayeeVpa('')}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Amount (₹)
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    placeholder="0"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    className="w-full h-12 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-xl font-bold"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Pay From Account
                  </span>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full h-12 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Intent Check Before Payment */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Intent Check Before You Pay
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setIsPlanned(true)}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        isPlanned ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Planned
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlanned(false)}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        !isPlanned ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Unplanned
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {INTENT_ORDER.map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setIntent(i);
                        if (i === 'impulsive' || i === 'regrettable') setIsPlanned(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        intent === i
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                          : 'bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {INTENT_META[i].label}
                    </button>
                  ))}
                </div>

                {isImpulsiveWarning && numericAmount > 0 && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Pause check: paying {formatINR(numericAmount)} pushes your monthly avoidable spend to{' '}
                      <strong className="font-mono tabular-nums">
                        {formatINR(currentAvoidableSpend + numericAmount)}
                      </strong>
                      .
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Category
                  </span>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Payment Note
                  </span>
                  <input
                    type="text"
                    placeholder="Optional UPI remark"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </label>
              </div>

              {/* Optional Friend Split */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Split this bill (someone owes me)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={splitEnabled}
                    onChange={(e) => {
                      setSplitEnabled(e.target.checked);
                      if (e.target.checked && numericAmount > 0 && !splitAmountStr) {
                        setSplitAmountStr(String(Math.round(numericAmount / 2)));
                      }
                    }}
                    className="w-4 h-4 accent-teal-600"
                  />
                </label>

                {splitEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Friend's name (e.g. Rahul)"
                      value={friendName}
                      onChange={(e) => setFriendName(e.target.value)}
                      className="h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min="1"
                        placeholder="Amount owed (₹)"
                        value={splitAmountStr}
                        onChange={(e) => setSplitAmountStr(e.target.value)}
                        className="flex-1 h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          numericAmount > 0 &&
                          setSplitAmountStr(String(Math.round(numericAmount / 2)))
                        }
                        className="px-2.5 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        50%
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {cameraError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{cameraError}</p>
              )}

              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm cursor-pointer"
              >
                Log Intent & Open UPI App
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
