import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { IconCircle, Pill } from '../design';
import { useNavigation } from '../app/sheets';
import { isNativeAndroidApp, parseUpiQrPayload, pickPhoneContact, tenDigitMobile } from '../services/androidBridge';
import { useStore } from '../app/store';
import { hapticMedium } from '../services/haptics';

export function ScanPayScreen() {
  const { pop, replaceSheet, showToast } = useNavigation();
  const { state } = useStore();
  const reduced = useReducedMotion();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [detectedName, setDetectedName] = useState<string | null>(null);
  const [upiInputOpen, setUpiInputOpen] = useState(false);
  const [manualUpi, setManualUpi] = useState('');
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const proceedToPay = useCallback(
    (payload: { pa: string; pn: string; am?: number; uri?: string }) => {
      stopCamera();
      hapticMedium();
      setDetectedName(payload.pn || payload.pa);
      window.setTimeout(() => {
        replaceSheet('pay', {
          payeeName: payload.pn || payload.pa,
          payeeVpa: payload.pa,
          demoAmount: payload.am,
          payeeQr: payload.uri,
        });
      }, 280);
    },
    [replaceSheet, stopCamera]
  );

  const handleDecodedPayload = useCallback(
    (raw: string): boolean => {
      const parsed = parseUpiQrPayload(raw);
      if (!parsed.valid) return false;
      proceedToPay(parsed);
      return true;
    },
    [proceedToPay]
  );

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraBlocked(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setCameraBlocked(false);
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }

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
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data && handleDecodedPayload(decoded.data)) {
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        setCameraActive(false);
        setCameraBlocked(true);
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [handleDecodedPayload, stopCamera, attempt]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track) {
      showToast('Camera torch unavailable');
      return;
    }
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      showToast('Torch not supported on this device');
    }
  };

  const handleUploadQr = (e: ChangeEvent<HTMLInputElement>) => {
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
        if (!decoded?.data || !handleDecodedPayload(decoded.data)) {
          showToast('No valid UPI QR found in image');
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleManualSubmit = () => {
    if (!handleDecodedPayload(manualUpi)) {
      showToast('Enter a valid UPI ID (e.g. name@bank)');
    }
  };

  const payContact = async () => {
    if (!isNativeAndroidApp()) {
      showToast('Contacts open in the Android app');
      return;
    }
    const c = await pickPhoneContact();
    if (!c) return;
    const name = c.name || c.phone;
    const mob = tenDigitMobile(c.phone);
    const prior = state?.transactions.find(
      (t) => t.upiVpa && t.title.trim().toLowerCase() === name.trim().toLowerCase()
    )?.upiVpa;
    stopCamera();
    replaceSheet('pay', {
      payeeName: name,
      payeeVpa: prior ?? (mob ? `${mob}@upi` : ''),
      payeeVpaGuess: !prior,
    });
  };

  const retryCamera = () => {
    if (!cameraActive) setAttempt((n) => n + 1);
  };

  return (
    <div className="relative w-full h-full bg-[var(--cam-bg)] text-[var(--white)] overflow-hidden">
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadQr}
        className="hidden"
      />

      {/* Live camera feed when permitted, ambient dark vignette underneath */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 80% at 50% 40%, var(--card-2) 0%, var(--bg) 55%, var(--cam-bg) 100%)',
        }}
      />
      <video
        ref={videoRef}
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
          cameraActive ? 'opacity-85' : 'opacity-0 pointer-events-none'
        }`}
      />

      <div className="relative z-10 flex flex-col w-full h-full">
        {/* Header */}
        <div
          style={{ paddingTop: 'calc(var(--header-top) + env(safe-area-inset-top, 0px))' }}
          className="flex items-center justify-between px-[24px] shrink-0"
        >
          <IconCircle
            icon="close"
            size={42}
            iconSize={21}
            tone="glass"
            onClick={() => {
              stopCamera();
              pop();
            }}
            ariaLabel="Close scanner"
          />
          <span className="text-[18px] font-semibold">Scan any UPI QR</span>
          <IconCircle
            icon="bolt"
            size={42}
            iconSize={19}
            tone={torchOn ? 'yellow' : 'glass'}
            onClick={handleToggleTorch}
            ariaLabel="Toggle torch"
          />
        </div>

        {/* Centered QR frame + status line */}
        <div className="flex-1 flex flex-col items-center justify-center px-[24px] pb-[96px] min-h-0">
          <button
            type="button"
            onClick={retryCamera}
            aria-label="Scan UPI QR frame"
            className="intent-press relative w-[min(280px,68vw,40dvh)] aspect-square bg-transparent border-0 cursor-pointer shrink-0"
          >
            <span className="absolute inset-[15px] rounded-[18px] bg-white/8" />
            <span className="absolute left-0 top-0 w-[56px] h-[56px] border-l-[5px] border-t-[5px] border-[var(--white)] rounded-tl-[30px]" />
            <span className="absolute right-0 top-0 w-[56px] h-[56px] border-r-[5px] border-t-[5px] border-[var(--white)] rounded-tr-[30px]" />
            <span className="absolute left-0 bottom-0 w-[56px] h-[56px] border-l-[5px] border-b-[5px] border-[var(--white)] rounded-bl-[30px]" />
            <span className="absolute right-0 bottom-0 w-[56px] h-[56px] border-r-[5px] border-b-[5px] border-[var(--white)] rounded-br-[30px]" />

            {/* Animated mint scan line */}
            <motion.span
              aria-hidden="true"
              animate={reduced ? undefined : { top: ['8%', '90%'] }}
              transition={{ duration: 1.6, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
              style={{
                backgroundColor: 'var(--mint)',
                boxShadow: '0 0 12px 1px rgba(94, 221, 178, 0.45)',
              }}
              className="absolute left-[24px] right-[24px] top-[8%] h-[3px] rounded-[2px]"
            />
          </button>

          <button
            type="button"
            onClick={retryCamera}
            className="mt-[24px] min-h-[44px] max-w-[300px] [text-wrap:balance] text-center text-[15px] text-[var(--dark-chip-text)] bg-transparent border-0 cursor-pointer px-[12px]"
          >
            {detectedName
              ? `${detectedName} detected`
              : cameraActive
                ? 'Point at any UPI QR code'
                : cameraBlocked
                  ? 'Camera is off. Tap to try again, or upload a QR'
                  : 'Starting camera…'}
          </button>
        </div>
      </div>

      {/* Enter UPI ID inline drawer */}
      {upiInputOpen && (
        <div className="absolute left-[16px] right-[16px] bottom-[calc(96px+env(safe-area-inset-bottom,0px))] z-30 p-[12px] rounded-[24px] bg-[var(--card)] flex items-center gap-[8px]">
          <input
            type="text"
            value={manualUpi}
            onChange={(e) => setManualUpi(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleManualSubmit();
            }}
            placeholder="merchant@okicici or upi://pay?..."
            autoFocus
            className="flex-1 min-w-0 h-[42px] rounded-[21px] bg-[var(--card-2)] px-[14px] text-[14.5px] text-[var(--white)] placeholder:text-[var(--grey)] border-0 outline-none"
          />
          <Pill variant="light" className="!h-[42px]" onClick={handleManualSubmit}>
            Pay
          </Pill>
        </div>
      )}

      <div
        className="absolute left-[16px] right-[16px] z-20 flex gap-[8px]"
        style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
      >
        <Pill
          variant="light"
          leadingIcon="qr"
          className="flex-1 basis-0 min-w-0 !px-[10px] !h-[56px] !rounded-[28px] !text-[15px] max-[380px]:!text-[14px]"
          onClick={() => fileInputRef.current?.click()}
        >
          Upload<span className="max-[380px]:hidden">&nbsp;QR</span>
        </Pill>
        <Pill
          variant="dark"
          leadingIcon="people"
          className="flex-1 basis-0 min-w-0 !px-[10px] !h-[56px] !rounded-[28px] !text-[15px] max-[380px]:!text-[14px] !bg-white/12"
          onClick={() => void payContact()}
        >
          Contact
        </Pill>
        <Pill
          variant="dark"
          className="flex-1 basis-0 min-w-0 !px-[10px] !h-[56px] !rounded-[28px] !text-[15px] max-[380px]:!text-[14px] !bg-white/12"
          onClick={() => setUpiInputOpen((prev) => !prev)}
        >
          {upiInputOpen ? 'Hide' : 'UPI ID'}
        </Pill>
      </div>
    </div>
  );
}
