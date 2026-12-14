import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertTriangle, Camera, CameraOff, CheckCircle2, QrCode } from 'lucide-react';
import { api } from '../api/client';
import { formatISTDate } from '../utils/format';
import { GlassCard, StatusBadge } from '../components/UI';

export default function QRCheckInPage() {
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const scannerRef = useRef(null);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const submitQR = async (tokenOrCode) => {
    setError('');
    try {
      const payload = tokenOrCode.startsWith('IPQR-') ? { qrToken: tokenOrCode } : { query: tokenOrCode };
      const res = await api.post('/attendance/check-in', { ...payload, method: 'qr' });
      setResult(res);
      setManualCode('');
    } catch (err) {
      setError(err.message);
    }
  };

  const startScanner = async () => {
    setError('');
    try {
      const scanner = new Html5Qrcode('qr-reader-box');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopScanner();
          await submitQR(decodedText);
        }
      );
      setScanning(true);
    } catch (err) {
      setError(
        'Camera not accessible or permission denied. You can use a USB QR scanner or type/paste the QR token or Member Code below.'
      );
      setScanning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">QR Check-In Kiosk</h1>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Scan member QR passes using device camera, handheld USB scanner, or manual token entry.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <QrCode className="w-5 h-5 text-indigo-600" /> Camera Scanner
            </h2>
            {!scanning ? (
              <button onClick={startScanner} className="btn-primary text-xs">
                <Camera className="w-4 h-4" /> Start Camera
              </button>
            ) : (
              <button onClick={stopScanner} className="btn-danger text-xs">
                <CameraOff className="w-4 h-4" /> Stop Camera
              </button>
            )}
          </div>

          <div
            id="qr-reader-box"
            className="w-full min-h-[260px] rounded-2xl bg-slate-900/10 dark:bg-slate-950/60 border border-dashed border-slate-400/50 flex items-center justify-center overflow-hidden"
          >
            {!scanning && (
              <p className="text-xs text-slate-500 p-6 text-center">
                Click "Start Camera" to scan a member QR code, or enter/scan into the kiosk input on the right.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualCode.trim()) submitQR(manualCode.trim());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan USB QR or enter IP-0001 / IPQR-..."
              className="input-field"
              autoFocus
            />
            <button type="submit" className="btn-primary">
              Verify
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-5 flex flex-col justify-center">
          {!result ? (
            <div className="text-center py-12 text-slate-500">
              <QrCode className="w-14 h-14 mx-auto opacity-30 mb-3" />
              <p className="font-semibold">Waiting for scan...</p>
              <p className="text-xs mt-1">Member verification, expiry warning, and pending dues appear here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  result.warnings?.length
                    ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200'
                }`}
              >
                {result.warnings?.length ? (
                  <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                )}
                <div>
                  <p className="font-extrabold text-base">
                    {result.warnings?.length ? 'Check-In Recorded with Alerts' : 'Access Granted'}
                  </p>
                  <p className="text-xs">{formatISTDate(result.attendance?.checkInTime, true)}</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/60 dark:bg-slate-800/60 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-lg">{result.attendance?.memberId?.name}</span>
                  <StatusBadge status={result.statusAtCheckIn} />
                </div>
                <p className="text-xs text-slate-500">
                  ID: {result.attendance?.memberId?.memberCode} • Phone: {result.attendance?.memberId?.phone}
                </p>
                <p className="text-xs">
                  Expiry: <strong>{formatISTDate(result.attendance?.memberId?.expiryDate)}</strong>{' '}
                  {result.daysRemaining !== null && `(${result.daysRemaining}d remaining)`}
                </p>
                {result.warnings?.length > 0 && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {result.warnings.join(' ')}
                  </p>
                )}
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
