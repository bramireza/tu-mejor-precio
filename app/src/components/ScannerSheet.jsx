import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Keyboard, Flashlight, Loader2, ImagePlus, X } from 'lucide-react';
import { BARCODE_FORMATS, decodeBarcodeFromPhoto, normalizeScannedCode } from '../utils/photoBarcode.js';
import { playClose, playError, playScanSuccess } from '../utils/feedbackSound.js';

export default function ScannerSheet({ open, onClose, onDetected, slideClass = '' }) {
  const [status, setStatus] = useState('starting');
  const [error, setError] = useState('');
  const [photoStatus, setPhotoStatus] = useState('');
  const [scanningPhoto, setScanningPhoto] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!open) return undefined;

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        playClose();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);

    handledRef.current = false;
    setError('');
    setPhotoStatus('');
    setScanningPhoto(false);
    setShowManual(false);
    setStatus('starting');
    setTorchOn(false);
    setTorchSupported(false);

    const qr = new Html5Qrcode('barcode-reader', {
      formatsToSupport: BARCODE_FORMATS,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false
    });
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      {
        fps: 15,
        disableFlip: false
      },
      (decodedText) => {
        if (handledRef.current) return;
        handledRef.current = true;
        playScanSuccess();
        qr.stop().catch(() => {}).finally(() => {
          onDetected(normalizeScannedCode(decodedText));
        });
      },
      () => {}
    )
      .then(() => {
        setStatus('active');
        try {
          const caps = qr.getRunningTrackCameraCapabilities?.();
          if (caps?.torchFeature?.().isSupported?.()) {
            setTorchSupported(true);
          }
        } catch {
          // Torch not available on this device
        }
      })
      .catch(() => {
        setStatus('error');
        setError('Sin acceso a la cámara. Puedes subir una foto o escribir el código.');
      });

    return () => {
      window.removeEventListener('keydown', handleKey);
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  const toggleTorch = async () => {
    try {
      const next = !torchOn;
      await scannerRef.current?.applyVideoConstraints({
        advanced: [{ torch: next }]
      });
      setTorchOn(next);
    } catch {
      // Ignore if unsupported
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanningPhoto(true);
    setPhotoStatus('');

    try {
      const decodedText = await decodeBarcodeFromPhoto(file, 'barcode-file-reader');
      if (!decodedText) {
        playError();
        setPhotoStatus('No pudimos leer un código en esa foto. Acerca más el código o escríbelo.');
        return;
      }
      playScanSuccess();
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      onDetected(decodedText);
    } catch {
      playError();
      setPhotoStatus('No pudimos leer un código en esa foto. Acerca más el código o escríbelo.');
    } finally {
      setScanningPhoto(false);
    }
  };

  const submitManual = (e) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (trimmed.length < 4) return;
    playScanSuccess();
    setManualCode('');
    onDetected(trimmed);
  };

  return (
    <section
      className={`flex-1 w-full bg-black flex flex-col overflow-hidden ${slideClass}`}
      aria-label="Escanear código de barras"
    >
      <div className="relative flex-1 w-full overflow-hidden bg-black">
        <div id="barcode-reader" className="w-full h-full" />
        <div id="barcode-file-reader" className="hidden" aria-hidden="true" />

        {/* Top floating controls */}
        <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/70 to-transparent">
          <div>
            <h2 className="text-sm font-bold text-white">Escanear código</h2>
            <p className="text-[11px] text-white/75">Apunta al código de barras o sube una foto</p>
          </div>
          <div className="flex items-center gap-2">
            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className="p-2.5 rounded-full bg-white/15 backdrop-blur-md text-white"
                style={torchOn ? { backgroundColor: 'var(--ios-tint)' } : undefined}
                aria-label="Activar linterna"
              >
                <Flashlight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playClose();
                onClose();
              }}
              className="p-2.5 rounded-full bg-white/15 backdrop-blur-md text-white"
              aria-label="Cerrar escáner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center reticle overlay */}
        {status === 'active' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
            <div className="relative w-full max-w-xs h-44">
              <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-white rounded-tl-2xl" />
              <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-white rounded-tr-2xl" />
              <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-white rounded-bl-2xl" />
              <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-white rounded-br-2xl" />
              <div className="absolute inset-x-3 top-3 bottom-3 overflow-hidden">
                <div className="h-0.5 w-full bg-[#34C759] shadow-[0_0_12px_#34C759] animate-scanline" />
              </div>
            </div>
            <span className="mt-5 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-sm text-xs font-medium text-white">
              Centra el código de barras en el marco
            </span>
          </div>
        )}

        {status === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/85">
            <Loader2 className="w-7 h-7 animate-spin" />
            <span className="text-xs">Activando cámara...</span>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <p className="text-xs text-white/90 bg-white/10 border border-white/15 px-4 py-3 rounded-2xl max-w-xs">
              {error}
            </p>
          </div>
        )}

        {/* Bottom floating action bar inside camera */}
        <div className="absolute bottom-0 inset-x-0 z-10 px-4 pb-4 pt-6 bg-gradient-to-t from-black/85 via-black/55 to-transparent space-y-2.5">
          {photoStatus && (
            <p className="text-xs text-center text-red-300 bg-black/70 px-3 py-2 rounded-xl">
              {photoStatus}
            </p>
          )}

          {showManual && (
            <form onSubmit={submitManual} className="flex gap-2 max-w-md mx-auto">
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Escribe el código (ej: 2032354082331)"
                className="flex-1 rounded-xl px-3.5 py-2.5 text-sm font-mono bg-white/95 text-black focus:outline-none"
              />
              <button type="submit" className="ios-btn-primary px-4 py-2.5 text-sm shrink-0">
                Buscar
              </button>
            </form>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />

          <div className="flex items-center justify-center gap-2.5 max-w-md mx-auto">
            <button
              type="button"
              disabled={scanningPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2.5 px-3 rounded-xl bg-white/15 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {scanningPhoto ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Leyendo foto...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" />
                  <span>Subir foto</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-white/15 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
              style={showManual ? { backgroundColor: 'var(--ios-tint)' } : undefined}
            >
              <Keyboard className="w-4 h-4" />
              <span>Escribir código</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
