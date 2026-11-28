import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, QrCode, Upload, XCircle } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { useToast } from '../components/Toast';
import { Avatar, StatusIndicator } from '../components/UiPrimitives';
import { decodeMemberQrPayload, todayIsoDate } from '../lib/utils';

export function QrScannerPage() {
  const { members, attendance, checkInMember, checkOutMember } = useGymData();
  const { showToast } = useToast();

  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [lastResult, setLastResult] = useState<{
    ok: boolean;
    message: string;
    memberName?: string;
    memberCode?: string;
    photoUrl?: string;
    status?: string;
  } | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);

  const processQrText = async (rawText: string) => {
    if (processingRef.current || !mountedRef.current) return;
    processingRef.current = true;

    try {
      const decoded = decodeMemberQrPayload(rawText);
      const member = members.find(
        (m) =>
          (decoded.memberId && m.id === decoded.memberId) ||
          (decoded.memberCode && m.memberCode.toLowerCase() === decoded.memberCode.toLowerCase())
      );

      if (!member) {
        if (mountedRef.current) {
          setLastResult({
            ok: false,
            message: `Unrecognized QR pass ("${rawText.slice(0, 40)}"). Member not found.`,
          });
          showToast('Member QR not recognized.', 'error');
        }
        return;
      }

      if (member.status !== 'active') {
        if (mountedRef.current) {
          setLastResult({
            ok: false,
            message: `Access denied: ${member.fullName} membership is ${member.status.toUpperCase()}.`,
            memberName: member.fullName,
            memberCode: member.memberCode,
            photoUrl: member.photoUrl,
            status: member.status,
          });
          showToast(`Access denied (${member.status}).`, 'error');
        }
        return;
      }

      const today = todayIsoDate();
      const openSession = attendance.find(
        (a) => a.memberId === member.id && a.dateKey === today && a.status === 'checked_in'
      );

      if (openSession) {
        await checkOutMember(openSession.id);
        if (mountedRef.current) {
          setLastResult({
            ok: true,
            message: `Checked out ${member.fullName} (checked in at ${openSession.checkInTime}).`,
            memberName: member.fullName,
            memberCode: member.memberCode,
            photoUrl: member.photoUrl,
            status: 'checked_out',
          });
        }
      } else {
        await checkInMember(member, 'qr');
        if (mountedRef.current) {
          setLastResult({
            ok: true,
            message: `Verified & checked in ${member.fullName} via QR.`,
            memberName: member.fullName,
            memberCode: member.memberCode,
            photoUrl: member.photoUrl,
            status: 'checked_in',
          });
        }
      }
    } catch (err) {
      if (mountedRef.current) {
        const msg = err instanceof Error ? err.message : 'Scan processing error.';
        setLastResult({ ok: false, message: msg });
        showToast(msg, 'error');
      }
    } finally {
      setTimeout(() => {
        processingRef.current = false;
      }, 1500);
    }
  };

  const safelyDisposeScanner = async (instance: Html5Qrcode | null) => {
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors if stream already halted
    }
    try {
      instance.clear();
    } catch {
      // Ignore clear errors if DOM already unmounted
    }
  };

  const startCamera = async () => {
    if (starting || scanning) return;
    setStarting(true);
    try {
      if (scannerRef.current) {
        await safelyDisposeScanner(scannerRef.current);
        scannerRef.current = null;
      }

      const qr = new Html5Qrcode('irongrid-qr-reader');
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          processQrText(decodedText);
        },
        () => {}
      );

      if (!mountedRef.current) {
        await safelyDisposeScanner(qr);
        scannerRef.current = null;
        return;
      }
      setScanning(true);
    } catch (err) {
      if (mountedRef.current) {
        showToast(
          err instanceof Error
            ? `Camera unavailable: ${err.message}. Use QR image upload or Member ID input.`
            : 'Could not start camera.',
          'error'
        );
        setScanning(false);
      }
      await safelyDisposeScanner(scannerRef.current);
      scannerRef.current = null;
    } finally {
      if (mountedRef.current) {
        setStarting(false);
      }
    }
  };

  const stopCamera = async () => {
    const active = scannerRef.current;
    scannerRef.current = null;
    await safelyDisposeScanner(active);
    if (mountedRef.current) {
      setScanning(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const active = scannerRef.current;
      scannerRef.current = null;
      void safelyDisposeScanner(active);
    };
  }, []);

  const handleQrFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const qr = new Html5Qrcode('irongrid-qr-file-helper');
      const result = await qr.scanFile(file, true);
      try {
        qr.clear();
      } catch {
        // Ignore clear errors
      }
      await processQrText(result);
    } catch {
      showToast('No valid QR code detected in the uploaded image.', 'error');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await processQrText(manualInput);
    setManualInput('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-display font-bold text-white">QR Attendance Scanner</h2>
        <p className="text-sm text-zinc-400">
          Scan member QR pass via camera, upload QR image, or enter Member ID for instant check-in/out.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera & Image Scanner */}
        <div className="lg:col-span-7 bg-[#121418] border border-[#242830] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-display font-semibold text-white">Live Camera Reader</h3>
            <div className="flex items-center gap-2">
              {!scanning ? (
                <button
                  type="button"
                  disabled={starting}
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  {starting ? 'Starting...' : 'Start Camera'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  <CameraOff className="w-4 h-4" />
                  Stop Camera
                </button>
              )}

              <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/50">
                <Upload className="w-3.5 h-3.5" />
                Scan QR File
                <input type="file" accept="image/*" onChange={handleQrFileScan} className="hidden" />
              </label>
            </div>
          </div>

          <div className="relative w-full min-h-[280px] bg-[#090A0C] border border-[#242830] rounded-lg overflow-hidden">
            {/* Keep html5-qrcode mount target strictly empty so React never removes nodes owned by html5-qrcode */}
            <div id="irongrid-qr-reader" className="w-full min-h-[280px]" />
            {!scanning && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center p-6 space-y-2">
                  <QrCode className="w-10 h-10 text-zinc-600 mx-auto" />
                  <p className="text-xs text-zinc-400">
                    Click "Start Camera" to scan a member's QR pass, or upload a QR image.
                  </p>
                </div>
              </div>
            )}
          </div>
          <div id="irongrid-qr-file-helper" className="hidden" />
        </div>

        {/* Barcode / Member ID Fallback + Verification Result */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleManualSubmit}
            className="bg-[#121418] border border-[#242830] rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-display font-semibold text-white">
              Quick Code / USB Scanner Input
            </h3>
            <p className="text-xs text-zinc-400">
              Type or scan a Member Code (e.g. <span className="font-mono">IGM-101</span>) to toggle check-in/out.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="IGM-101 or QR JSON..."
                className="flex-1 px-3 py-2 text-sm bg-[#0D0F12] border border-[#242830] rounded-lg text-white font-mono focus:outline-none focus:border-[#22C55E]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A]"
              >
                Verify
              </button>
            </div>
          </form>

          {lastResult && (
            <div
              className={`bg-[#121418] border rounded-xl p-5 space-y-3 ${
                lastResult.ok ? 'border-[#22C55E]/50' : 'border-red-500/50'
              }`}
            >
              <div className="flex items-start gap-3">
                {lastResult.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">
                    {lastResult.ok ? 'Attendance Verified' : 'Check-In Blocked'}
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">{lastResult.message}</p>
                </div>
              </div>
              {lastResult.memberName && (
                <div className="pt-3 border-t border-[#1F232B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={lastResult.photoUrl} name={lastResult.memberName} size="sm" />
                    <div>
                      <p className="text-xs font-medium text-white">{lastResult.memberName}</p>
                      <p className="text-[11px] font-mono text-zinc-400">{lastResult.memberCode}</p>
                    </div>
                  </div>
                  {lastResult.status && <StatusIndicator status={lastResult.status} />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
