import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  FileCheck2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  ArtisanProfile,
  CertificationRecord,
  CraftPassport,
  Language,
  VerificationStatus,
} from '../types/domain';
import { localizeText, STATUS_LABELS } from '../lib/i18n';
import { playFlagChime, playVerifyChime } from '../lib/sounds';

interface AdminQrScannerProps {
  lang: Language;
  passports: CraftPassport[];
  certifications: CertificationRecord[];
  artisans: ArtisanProfile[];
  onReviewCertification: (certId: string, artisanId: string, status: VerificationStatus) => Promise<void>;
  onOpenPassport: (passportId: string) => void;
}

function extractPassportOrCode(raw: string): string {
  const trimmed = raw.trim();
  try {
    if (trimmed.includes('passport=')) {
      const url = new URL(trimmed);
      const param = url.searchParams.get('passport');
      if (param) return param.trim().toUpperCase();
    }
  } catch {
    // Plain text code, not a URL
  }
  const match = trimmed.match(/GS-CP-[A-Z0-9-]+/i);
  if (match) return match[0].toUpperCase();
  return trimmed;
}

export function AdminQrScanner({
  lang,
  passports,
  certifications,
  artisans,
  onReviewCertification,
  onOpenPassport,
}: AdminQrScannerProps) {
  const kn = lang === 'kn';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lastRaw, setLastRaw] = useState<string | null>(null);
  const [matchedCode, setMatchedCode] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleDecoded = (rawText: string) => {
    const code = extractPassportOrCode(rawText);
    const upper = code.trim().toUpperCase();
    const matchedPass = passports.find(
      (p) => p.passportId.toUpperCase() === upper || p.productId.toUpperCase() === upper,
    );
    const matchedC = certifications.find(
      (c) => c.id.toUpperCase() === upper || (c.referenceCode ?? '').toUpperCase() === upper,
    );
    if (upper) {
      if (!matchedPass && !matchedC) {
        playFlagChime();
      } else if (
        matchedPass?.verificationTier === 'platform_verified' ||
        matchedC?.status === 'verified'
      ) {
        playVerifyChime();
      }
    }
    setLastRaw(rawText);
    setMatchedCode(code);
    setManualCode(code);
    setActionNotice(null);
    stopCamera();
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (decoded?.data) {
        handleDecoded(decoded.data);
        return;
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setCameraError(null);
    setActionNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        kn
          ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಸ್ಕ್ಯಾನಿಂಗ್ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗೆ QR ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಕೋಡ್ ನಮೂದಿಸಿ.'
          : 'Camera scanning is unavailable on this browser. Upload a QR screenshot or type the code below.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
          rafRef.current = requestAnimationFrame(scanFrame);
        }
      });
    } catch {
      setCameraError(
        kn
          ? 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ದೊರೆಯಲಿಲ್ಲ. ದಯವಿಟ್ಟು QR ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ID ನಮೂದಿಸಿ.'
          : 'Camera permission was denied or no camera was detected. Use QR image upload or manual code lookup.',
      );
      setScanning(false);
    }
  };

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (decoded?.data) {
          handleDecoded(decoded.data);
        } else {
          setUploadError(
            kn
              ? 'ಈ ಚಿತ್ರದಲ್ಲಿ ಯಾವುದೇ QR ಕೋಡ್ ಕಂಡುಬಂದಿಲ್ಲ. ಸ್ಪಷ್ಟವಾದ QR ಚಿತ್ರವನ್ನು ಪ್ರಯತ್ನಿಸಿ.'
              : 'No QR code detected in that image. Try a sharper screenshot of the Craft Passport QR.',
          );
        }
      };
      img.onerror = () => setUploadError(kn ? 'ಅಮಾನ್ಯ ಚಿತ್ರ.' : 'Invalid image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const q = matchedCode.trim().toUpperCase();
  const matchedPassport = q
    ? passports.find(
        (p) => p.passportId.toUpperCase() === q || p.productId.toUpperCase() === q,
      ) ?? null
    : null;
  const matchedCert = q
    ? certifications.find(
        (c) =>
          c.id.toUpperCase() === q ||
          (c.referenceCode ?? '').toUpperCase() === q ||
          (matchedPassport && c.artisanId === matchedPassport.artisanId),
      ) ?? null
    : null;
  const matchedArtisan = matchedPassport
    ? artisans.find((a) => a.id === matchedPassport.artisanId) ?? null
    : matchedCert
      ? artisans.find((a) => a.id === matchedCert.artisanId) ?? null
      : null;

  const handleCertDecision = async (status: VerificationStatus) => {
    if (!matchedCert) return;
    await onReviewCertification(matchedCert.id, matchedCert.artisanId, status);
    setActionNotice(
      kn
        ? `ದಾಖಲೆ ಸ್ಥಿತಿಯನ್ನು '${STATUS_LABELS[status]?.kn ?? status}' ಎಂದು ನವೀಕರಿಸಲಾಗಿದೆ.`
        : `Certificate updated to ${STATUS_LABELS[status]?.en ?? status} and recorded in Audit Log.`,
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-up">
      {/* Scanner Column */}
      <div className="lg:col-span-6 bg-[#1C2329] text-white rounded-3xl p-6 space-y-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E6B85C] inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              {kn ? 'ಆಡಳಿತಾಧಿಕಾರಿ ಮಾತ್ರ' : 'Admin-Only Verification Tool'}
            </p>
            <h2 className="font-display text-2xl mt-1">
              {kn ? 'QR ಪ್ರಮಾಣಪತ್ರ ಸ್ಕ್ಯಾನರ್' : 'QR Certificate Scanner'}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {kn
                ? 'ಕ್ಯಾಮೆರಾ ಬಳಸಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ, QR ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ಅಥವಾ ಪಾಸ್‌ಪೋರ್ಟ್ ಕೋಡ್ ನಮೂದಿಸಿ.'
                : 'Scan a Channapatna Craft Passport or GI certificate via camera, image upload, or manual ID.'}
            </p>
          </div>
          {scanning ? (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#B33B22] hover:bg-[#93301B] text-xs font-semibold cursor-pointer shrink-0"
            >
              <CameraOff className="w-3.5 h-3.5" />
              {kn ? 'ನಿಲ್ಲಿಸಿ' : 'Stop'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6B85C] hover:bg-[#D5A548] text-[#1C2329] text-xs font-bold cursor-pointer shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              {kn ? 'ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ' : 'Start Camera'}
            </button>
          )}
        </div>

        {/* Viewfinder */}
        <div className="relative aspect-[4/3] rounded-2xl bg-[#11161A] border border-slate-700 overflow-hidden flex items-center justify-center">
          <video ref={videoRef} className={`w-full h-full object-cover ${scanning ? 'block' : 'hidden'}`} playsInline muted />
          <canvas ref={canvasRef} className="hidden" />

          {!scanning && (
            <div className="text-center px-6 space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl border-2 border-dashed border-[#E6B85C]/60 flex items-center justify-center">
                <QrCode className="w-8 h-8 text-[#E6B85C]" />
              </div>
              <p className="text-xs text-slate-300">
                {kn
                  ? 'ಸ್ಕ್ಯಾನ್ ಮಾಡಲು "ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ" ಒತ್ತಿ ಅಥವಾ ಕೆಳಗಿನ ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಬಳಸಿ.'
                  : 'Press "Start Camera" to scan live, or upload any QR screenshot below.'}
              </p>
            </div>
          )}

          {/* Corner brackets + animated scan line */}
          <div className="pointer-events-none absolute inset-6 border border-white/10 rounded-xl">
            <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-2 border-l-2 border-[#E6B85C] rounded-tl-lg" />
            <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-2 border-r-2 border-[#E6B85C] rounded-tr-lg" />
            <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-2 border-l-2 border-[#E6B85C] rounded-bl-lg" />
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-2 border-r-2 border-[#E6B85C] rounded-br-lg" />
            {scanning && (
              <div className="scan-beam absolute left-2 right-2 top-3 h-0.5 bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_12px_#34D399]" />
            )}
          </div>
        </div>

        {cameraError && (
          <p className="text-xs text-amber-200 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3.5 py-2.5">
            {cameraError}
          </p>
        )}

        {/* Upload QR Screenshot */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-600 bg-slate-800/70 hover:bg-slate-700/70 text-xs font-semibold text-white cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5 text-[#E6B85C]" />
            <span>{kn ? 'QR ಚಿತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload QR Image'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadQrImage} />
          </label>
        </div>
        {uploadError && <p className="text-xs text-rose-300">{uploadError}</p>}

        {/* Manual lookup fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualCode.trim()) handleDecoded(manualCode);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={kn ? 'ಉದಾ: GS-CP-1001 ಅಥವಾ ದಾಖಲೆ ID' : 'e.g. GS-CP-1001 or Cert Ref'}
              className="w-full pl-9 pr-3 py-2.5 text-xs font-mono bg-slate-900/90 border border-slate-600 rounded-xl text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E6B85C]/50"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#134739] hover:bg-[#195C4A] text-xs font-semibold text-white cursor-pointer shrink-0"
          >
            {kn ? 'ಪರಿಶೀಲಿಸಿ' : 'Verify'}
          </button>
        </form>

        {/* Quick demo sample IDs */}
        {passports.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-400 mr-1">
              {kn ? 'ತ್ವರಿತ ಪರೀಕ್ಷೆ:' : 'Quick test:'}
            </span>
            {passports.slice(0, 3).map((p) => (
              <button
                key={p.passportId}
                type="button"
                onClick={() => handleDecoded(p.passportId)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-mono text-[#E6B85C] cursor-pointer"
              >
                {p.passportId}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleDecoded('GS-FAKE-9999')}
              className="px-2.5 py-1 rounded-lg bg-[#B33B22]/20 hover:bg-[#B33B22]/35 border border-[#B33B22]/60 text-[11px] font-mono text-[#FFD5CC] cursor-pointer"
            >
              {kn ? 'ನಕಲಿ QR ಪರೀಕ್ಷೆ' : 'Test Fake QR'}
            </button>
          </div>
        )}
      </div>

      {/* Verification Result Column */}
      <div className="lg:col-span-6 bg-[#FFFDF8] border border-[#E2D4BA] rounded-3xl p-6 space-y-5 flex flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[#F0E6D2] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#134739]/10 text-[#134739] flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-xl text-[#1E1711]">
                {kn ? 'ದೃಢೀಕರಣ ಫಲಿತಾಂಶ' : 'Verification Result'}
              </h3>
              <p className="text-xs text-[#5D5044]">
                {matchedCode
                  ? `ID: ${matchedCode}`
                  : kn
                    ? 'ಫಲಿತಾಂಶ ನೋಡಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'
                    : 'Scan or enter a Craft Passport / Certificate ID'}
              </p>
            </div>
          </div>
        </div>

        {actionNotice && (
          <div className="p-3 rounded-xl bg-[#134739]/10 border border-[#134739]/25 text-xs font-semibold text-[#134739] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {actionNotice}
          </div>
        )}

        {!matchedCode ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
            <ShieldCheck className="w-10 h-10 text-[#C27E14]/70" />
            <p className="text-sm font-semibold text-[#1E1711]">
              {kn ? 'ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಸಿದ್ಧವಾಗಿದೆ' : 'Ready to inspect authenticity'}
            </p>
            <p className="text-xs text-[#5D5044] max-w-xs leading-relaxed">
              {kn
                ? 'QR ಪಾಸ್‌ಪೋರ್ಟ್ ಅಥವಾ GI ಪ್ರಮಾಣಪತ್ರವನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ತಕ್ಷಣ ಕುಶಲಕರ್ಮಿಯ ವಿವರ ಮತ್ತು ದೃಢೀಕರಣ ಆಯ್ಕೆಗಳು ಕಾಣುತ್ತವೆ.'
                : 'Instantly inspect artisan origin, GI claim tier, expiry date, and record Approve or Reject actions directly to the Audit Log.'}
            </p>
          </div>
        ) : !matchedPassport && !matchedCert ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
            <ShieldAlert className="w-10 h-10 text-[#B33B22]" />
            <p className="text-sm font-semibold text-[#B33B22]">
              {kn ? 'ಯಾವುದೇ ದಾಖಲೆ ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching record found'}
            </p>
            <p className="text-xs text-[#5D5044] max-w-sm">
              {kn
                ? `ಕೋಡ್ "${matchedCode}" ಗಾಗಿ ಯಾವುದೇ ಪಾಸ್‌ಪೋರ್ಟ್ ಅಥವಾ ಪ್ರಮಾಣಪತ್ರ ಲಭ್ಯವಿಲ್ಲ.`
                : `No Craft Passport or Certificate matched "${matchedCode}". Confirm the code or flag it as suspicious.`}
            </p>
            {lastRaw && lastRaw !== matchedCode && (
              <p className="text-[11px] font-mono text-[#5D5044] bg-[#F0E6D2] px-3 py-1 rounded-lg break-all max-w-sm">
                Raw: {lastRaw}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {matchedPassport && (
              <div className="p-4 rounded-2xl bg-[#FAF4E8] border border-[#E2D4BA] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#134739]">
                      {kn ? 'ಕ್ರಾಫ್ಟ್ ಪಾಸ್‌ಪೋರ್ಟ್' : 'Craft Passport Found'}
                    </p>
                    <h4 className="font-display text-lg text-[#1E1711] mt-0.5">
                      {matchedPassport.productName}
                    </h4>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-[#134739] text-white">
                    {matchedPassport.passportId}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#5D5044]">{kn ? 'ಕುಶಲಕರ್ಮಿ' : 'Artisan'}</dt>
                    <dd className="font-semibold text-[#1E1711]">{matchedPassport.artisanName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5D5044]">{kn ? 'ಕಾರ್ಯಾಗಾರ' : 'Workshop'}</dt>
                    <dd className="font-semibold text-[#1E1711]">{matchedPassport.workshopName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5D5044]">{kn ? 'ಮೂಲ' : 'Origin'}</dt>
                    <dd className="font-medium text-[#1E1711]">{matchedPassport.origin}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5D5044]">{kn ? 'ಸ್ಥಿತಿ' : 'Claim Tier'}</dt>
                    <dd className="font-semibold text-[#134739] capitalize">
                      {matchedPassport.verificationTier.replace(/_/g, ' ')}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => onOpenPassport(matchedPassport.passportId)}
                  className="text-xs font-semibold text-[#134739] hover:underline cursor-pointer"
                >
                  {kn ? 'ಪೂರ್ಣ ಪಾಸ್‌ಪೋರ್ಟ್ ತೆರೆಯಿರಿ →' : 'Open Full Public Passport →'}
                </button>
              </div>
            )}

            {matchedArtisan && (
              <div className="p-4 rounded-2xl bg-white border border-[#E2D4BA] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#5D5044]">{kn ? 'ನೋಂದಾಯಿತ ಕುಶಲಕರ್ಮಿ' : 'Registered Artisan'}</p>
                  <p className="text-sm font-semibold text-[#1E1711]">
                    {localizeText(lang, matchedArtisan.name, matchedArtisan.nameKn)}
                  </p>
                  <p className="text-xs text-[#5D5044]">{matchedArtisan.location}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F0E6D2] text-[#1E1711]">
                  {STATUS_LABELS[matchedArtisan.verificationStatus]?.[lang] ?? matchedArtisan.verificationStatus}
                </span>
              </div>
            )}

            {matchedCert ? (
              <div className="p-4 rounded-2xl bg-white border border-[#C27E14]/40 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#C27E14]">{matchedCert.docType}</p>
                    <h4 className="text-sm font-bold text-[#1E1711]">{matchedCert.title}</h4>
                    <p className="text-xs text-[#5D5044] mt-0.5">
                      {matchedCert.issuer || 'Self-submitted'}
                      {matchedCert.referenceCode ? ` · Ref ${matchedCert.referenceCode}` : ''}
                      {matchedCert.expiryDate ? ` · Exp ${matchedCert.expiryDate}` : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FAF4E8] border border-[#E2D4BA] text-[#1E1711]">
                    {STATUS_LABELS[matchedCert.status]?.[lang] ?? matchedCert.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCertDecision('verified')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#134739] hover:bg-[#0D352A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {kn ? 'ದೃಢೀಕರಿಸಿ' : 'Platform Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCertDecision('under_review')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2D4BA] hover:bg-[#F0E6D2] text-[#1E1711] text-xs font-semibold cursor-pointer"
                  >
                    {kn ? 'ಪರಿಶೀಲನೆಯಲ್ಲಿ' : 'Mark Under Review'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCertDecision('rejected')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#B33B22]/30 text-[#B33B22] hover:bg-[#B33B22]/10 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {kn ? 'ತಿರಸ್ಕರಿಸಿ / ಫ್ಲಾಗ್' : 'Flag / Reject'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#FAF4E8] border border-dashed border-[#E2D4BA] text-xs text-[#5D5044]">
                {kn
                  ? 'ಈ ಪಾಸ್‌ಪೋರ್ಟ್‌ಗೆ ಪ್ರತ್ಯೇಕವಾಗಿ ಸಲ್ಲಿಸಿದ GI ಪ್ರಮಾಣಪತ್ರ ದಾಖಲೆ ಇನ್ನೂ ಲಗತ್ತಿಸಿಲ್ಲ (ಕುಶಲಕರ್ಮಿ ಸ್ವಯಂ ಘೋಷಣೆ).'
                  : 'No formal GI certificate document is attached yet — this passport currently carries an artisan self-claim tier.'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
