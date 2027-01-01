import { useMemo, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import {
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  RotateCcw,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo.jsx';
import { useApp } from '../../context/AppContext.jsx';

const TABLE_PRESETS = ['Main', '1', '2', '3', '4', '5', '6', '7', '8'];

export default function AdminQRGenerator({ logoUrl = '' }) {
  const { t } = useApp();
  const tq = t.adminQR || {};
  const [baseUrl, setBaseUrl] = useState(() => window.location.origin);
  const [tableInput, setTableInput] = useState('5');
  const [copiedLink, setCopiedLink] = useState(false);
  const qrCanvasRef = useRef(null);

  const isMainMenu =
    !tableInput.trim() || tableInput.trim().toLowerCase() === 'main menu';

  const qrUrl = useMemo(() => {
    const cleanBase = (baseUrl || window.location.origin).replace(/\/+$/, '');
    if (isMainMenu) return cleanBase;
    return `${cleanBase}/?table=${encodeURIComponent(tableInput.trim())}`;
  }, [baseUrl, tableInput, isMainMenu]);

  const badgeLabel = isMainMenu ? 'MAIN MENU' : `TABLE #${tableInput.trim()}`;

  /**
   * Renders a high-res luxury printable stand card onto an offscreen canvas
   * containing the QR code and returns its PNG data URL.
   */
  const buildStandCardDataUrl = async () => {
    const sourceQr = qrCanvasRef.current?.querySelector('canvas');
    if (!sourceQr) return null;

    const width = 900;
    const height = 1280;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Dark luxury background
    ctx.fillStyle = '#1E1612';
    ctx.fillRect(0, 0, width, height);

    // Gold outer border
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, width - 72, height - 72);

    // Draw custom logo or default /logo.png (/logo.jpg fallback) at top
    let headerOffset = 0;
    const logoCandidates =
      logoUrl && logoUrl.trim()
        ? [logoUrl.trim(), '/logo.png', '/logo.jpg']
        : ['/logo.png', '/logo.jpg'];

    for (const src of logoCandidates) {
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = src;
        });
        ctx.save();
        ctx.beginPath();
        ctx.arc(width / 2, 112, 44, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, width / 2 - 44, 68, 88, 88);
        ctx.restore();
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(width / 2, 112, 44, 0, Math.PI * 2);
        ctx.stroke();
        headerOffset = 58;
        break;
      } catch {
        // Try next candidate or fallback to text-only header
      }
    }

    // Header text
    ctx.fillStyle = '#D4AF37';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GERBA ANO COFFEE', width / 2, 120 + headerOffset);

    ctx.fillStyle = '#F5EFE6';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('Garba Cafe', width / 2, 195 + headerOffset);

    ctx.fillStyle = '#F5EFE6';
    ctx.font = '30px sans-serif';
    ctx.fillText('Scan to View Our Menu', width / 2, 260 + headerOffset);

    // Table badge pill
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 170, 298 + headerOffset, 340, 64, 32);
    ctx.fill();

    ctx.fillStyle = '#1E1612';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(badgeLabel, width / 2, 340 + headerOffset);

    // White QR container card
    const qrCardTop = 402 + headerOffset;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 260, qrCardTop, 520, 520, 32);
    ctx.fill();

    // Draw QR code centered
    ctx.drawImage(sourceQr, width / 2 - 220, qrCardTop + 40, 440, 440);

    // Footer features
    ctx.fillStyle = '#D4AF37';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('EN · OM · አማ   |   ETB / USD   |   LIVE TABLE ORDERING', width / 2, 1060);

    ctx.fillStyle = '#C8B9A6';
    ctx.font = '22px sans-serif';
    ctx.fillText(qrUrl, width / 2, 1180);

    return canvas.toDataURL('image/png', 1.0);
  };

  const handleDownloadPng = async () => {
    const dataUrl = await buildStandCardDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `garba-cafe-${badgeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleDownloadPdf = async () => {
    const dataUrl = await buildStandCardDataUrl();
    if (!dataUrl) return;
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a5',
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    pdf.addImage(dataUrl, 'PNG', 8, 8, pageWidth - 16, pageHeight - 16);
    pdf.save(`garba-cafe-${badgeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Controls */}
      <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-[#1A140E]/90 p-5 text-[#FAF8F5] shadow-luxury sm:p-6">
        <div>
          <h2 className="font-serif text-xl font-bold">
            {tq.title || 'Table QR Stand Generator'}
          </h2>
          <p className="text-xs text-[#CDB085]">
            {tq.subtitle || 'Generate printable table stand cards for instant QR ordering.'}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold uppercase text-[#C5A880]">
              {tq.baseUrlLabel || 'Menu Base URL'}
            </label>
            <button
              type="button"
              onClick={() => setBaseUrl(window.location.origin)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4AF37]/30 bg-[#120D08] px-2 py-0.5 text-[10px] font-bold text-[#F3DC8A] transition hover:border-[#D4AF37]/60 active:scale-95"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              {tq.useCurrentUrl || 'Use Current URL'}
            </button>
          </div>
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] px-3.5 py-2.5 text-sm text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase text-[#C5A880]">
            {tq.tableInputLabel || 'Table Number (or "Main Menu")'}
          </label>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {TABLE_PRESETS.map((preset) => {
              const targetVal = preset === 'Main' ? 'Main Menu' : preset;
              const active =
                preset === 'Main'
                  ? isMainMenu
                  : tableInput.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTableInput(targetVal)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold transition active:scale-95 ${
                    active
                      ? 'border-[#D4AF37] bg-gradient-to-r from-[#E6C665] to-[#D4AF37] text-[#12100E]'
                      : 'border-[#D4AF37]/25 bg-[#120D08] text-[#CDB085] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {preset === 'Main' ? tq.mainShort || 'Main' : preset}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={tableInput}
            onChange={(e) => setTableInput(e.target.value)}
            placeholder="5"
            className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] px-3.5 py-2.5 text-sm text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/25 bg-[#120D08] px-3.5 py-2.5 text-xs">
          <div className="min-w-0 flex-1">
            <span className="font-bold text-[#C5A880]">{tq.qrUrlLabel || 'Generated Link'}: </span>
            <span className="block truncate font-semibold text-[#F3DC8A]">
              {qrUrl}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#FDE68A] transition hover:bg-[#D4AF37]/25 active:scale-95"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>{tq.copiedLink || 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{tq.copyLink || 'Copy'}</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-3 text-xs font-extrabold text-[#12100E] shadow-sm transition hover:brightness-105 active:scale-95"
          >
            <Download className="h-4 w-4 shrink-0" />
            {tq.downloadPng || 'Download High-Res PNG'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[#D4AF37]/40 bg-[#120D08] px-4 py-3 text-xs font-bold text-[#F3DC8A] transition hover:bg-[#D4AF37]/10 active:scale-95"
          >
            <FileText className="h-4 w-4 shrink-0" />
            {tq.printPdf || 'Download Print PDF'}
          </button>
        </div>
      </div>

      {/* Live Stand Card Preview */}
      <div className="flex items-center justify-center">
        <div className="w-full max-w-sm rounded-[2rem] border-4 border-garba-darkGold/70 bg-[#1E1612] p-7 text-center text-[#F5EFE6] shadow-2xl">
          <BrandLogo logoUrl={logoUrl} size="md" className="mx-auto" />
          <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.22em] text-garba-darkGold">
            Gerba ano Coffee
          </p>
          <h3 className="mt-1 font-serif text-2xl font-bold text-white">
            Garba Cafe
          </h3>
          <p className="mt-1 text-xs text-[#F5EFE6]/80">
            {tq.scanToView || 'Scan to View Our Menu'}
          </p>

          <div className="mt-3 inline-block rounded-full bg-garba-darkGold px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[#1E1612]">
            {badgeLabel}
          </div>

          <div
            ref={qrCanvasRef}
            className="mx-auto mt-5 inline-flex rounded-2xl bg-white p-4 shadow-lg"
          >
            <QRCodeCanvas
              value={qrUrl}
              size={220}
              level="H"
              includeMargin={false}
            />
          </div>

          <div className="mt-5 flex items-center justify-center gap-4 text-[11px] font-semibold text-garba-darkGold">
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" /> EN · OM · አማ
            </span>
            <span className="inline-flex items-center gap-1">
              <Smartphone className="h-3.5 w-3.5" /> {tq.liveOrder || 'Live Order'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" /> ETB / USD
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
