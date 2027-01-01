import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Facebook,
  Globe,
  HelpCircle,
  Instagram,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  Navigation,
  Phone,
  Send,
  Sun,
  Wifi,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

function parseTimeToMinutes(timeStr, fallbackMinutes) {
  if (!timeStr) return fallbackMinutes;
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return fallbackMinutes;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function isCafeOpenEthiopia(workingHours) {
  try {
    let openMinutes = 390; // 6:30 AM
    let closeMinutes = 1290; // 9:30 PM

    if (typeof workingHours === 'string') {
      const rangeMatch = workingHours.match(
        /(\d{1,2}:\d{2}\s*[AP]M)\s*[-–]\s*(\d{1,2}:\d{2}\s*[AP]M)/i
      );
      if (rangeMatch) {
        openMinutes = parseTimeToMinutes(rangeMatch[1], 390);
        closeMinutes = parseTimeToMinutes(rangeMatch[2], 1290);
      }
    }

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Addis_Ababa',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    const totalMinutes = (hour % 24) * 60 + minute;
    return totalMinutes >= openMinutes && totalMinutes < closeMinutes;
  } catch {
    return true;
  }
}

function formatSocialUrl(key, raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;

  const handle = val.replace(/^@/, '');
  switch (key) {
    case 'tiktok':
      return `https://www.tiktok.com/@${handle}`;
    case 'telegram':
      return `https://t.me/${handle}`;
    case 'instagram':
      return `https://www.instagram.com/${handle}`;
    case 'facebook':
      return `https://www.facebook.com/${handle}`;
    case 'whatsapp': {
      const digits = val.replace(/[^\d+]/g, '').replace(/^\+/, '');
      return digits ? `https://wa.me/${digits}` : val;
    }
    default:
      return `https://${val}`;
  }
}

export default function ProfilePage({ settings }) {
  const {
    theme,
    setTheme,
    lang,
    setLang,
    currency,
    setCurrency,
    getLocalizedText,
    t,
    installPromptEvent,
    isAppInstalled,
    isInAppBrowser,
    triggerInstallPrompt,
  } = useApp();

  const [copiedWifi, setCopiedWifi] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(false);

  const handleInstallApp = async () => {
    if (installPromptEvent) {
      await triggerInstallPrompt();
    } else {
      setShowInstallHint((v) => !v);
    }
  };

  const isOpen = useMemo(
    () => isCafeOpenEthiopia(settings?.workingHours),
    [settings?.workingHours]
  );

  const cafePhone = settings?.phone || '+251 911 000 000';
  const wifiName = settings?.wifiName || settings?.wifiSsid || 'Garba_Cafe_Guest';
  const wifiPassword = settings?.wifiPassword || 'GerbaAno2026';

  const handleCopyWifi = async () => {
    try {
      await navigator.clipboard.writeText(wifiPassword);
    } catch {
      const el = document.createElement('textarea');
      el.value = wifiPassword;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedWifi(true);
    setTimeout(() => setCopiedWifi(false), 2500);
  };

  const socialLinks = settings?.socialLinks || {};
  const socials = [
    { key: 'tiktok', label: 'TikTok', url: formatSocialUrl('tiktok', socialLinks.tiktok), Icon: Music2 },
    { key: 'telegram', label: 'Telegram', url: formatSocialUrl('telegram', socialLinks.telegram), Icon: Send },
    { key: 'whatsapp', label: 'WhatsApp', url: formatSocialUrl('whatsapp', socialLinks.whatsapp), Icon: MessageCircle },
    { key: 'instagram', label: 'Instagram', url: formatSocialUrl('instagram', socialLinks.instagram), Icon: Instagram },
    { key: 'facebook', label: 'Facebook', url: formatSocialUrl('facebook', socialLinks.facebook), Icon: Facebook },
  ].filter((s) => Boolean(s.url));

  const openParts = String(t.profile.openNow || 'OPEN NOW • Welcoming Guests').split('•');
  const openHeadline = (openParts[0] || 'OPEN NOW').trim();
  const openSubtitle = (openParts.slice(1).join('•') || 'Welcoming Guests').trim();

  const sanitizeExternalUrl = (raw, fallback = '') => {
    const val = String(raw || '').trim();
    if (!val) return fallback;
    if (/^https?:\/\//i.test(val) || val.startsWith('/')) return val;
    return fallback;
  };

  const mapEmbedUrl = sanitizeExternalUrl(
    settings?.googleMapEmbedUrl,
    'https://maps.google.com/maps?q=5.6438531,38.2379223+(GERBA+ANNO+COFFEE)&t=&z=18&ie=UTF8&iwloc=&output=embed'
  );
  const mapDirectionsUrl = sanitizeExternalUrl(
    settings?.googleMapDirectionsUrl,
    'https://www.google.com/maps/place/GERBA+ANNO+COFFEE/@5.6438531,38.2379223,17z/data=!3m1!4b1!4m6!3m5!1s0x17ba4bd382068b43:0x86005fecde4d94c8!8m2!3d5.6438531!4d38.2379223!16s%2Fg%2F11_1jsg29q'
  );

  return (
    <div className="space-y-4 pb-6">
      {/* 1. Live Operating Status Luxury Radar Beacon */}
      <div
        className={`rounded-2xl p-3.5 flex items-center gap-3 transition-all duration-300 ${
          isOpen
            ? 'bg-gradient-to-r from-[#07170E]/95 via-[#0D2417]/90 to-[#07170E]/95 border border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
            : 'bg-gradient-to-r from-[#1A0D0D]/95 via-[#261212]/90 to-[#1A0D0D]/95 border border-rose-500/35 shadow-[0_0_20px_rgba(244,63,94,0.15)]'
        }`}
      >
        <span className="relative flex h-3.5 w-3.5 shrink-0">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              isOpen ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          <span
            className={`relative inline-flex rounded-full h-3.5 w-3.5 ${
              isOpen ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
        </span>

        {isOpen ? (
          <p className="text-xs sm:text-sm leading-snug">
            <span className="font-bold text-emerald-400 tracking-wider text-xs sm:text-sm">
              {openHeadline}
            </span>
            <span className="mx-1.5 text-emerald-400/70">•</span>
            <span className="font-medium text-[#F5ECD8]">
              {openSubtitle} ({t.profile.closesAt})
            </span>
          </p>
        ) : (
          <p className="text-xs sm:text-sm font-semibold text-rose-200 leading-snug">
            {t.profile.closedNow}
          </p>
        )}
      </div>

      {/* 2. Spacious, Untruncated Guest Wi-Fi Card with Full-Width Action Row */}
      <section className="rounded-2xl p-4 bg-[#1A140E]/90 border border-[#D4AF37]/30 shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex flex-col gap-3.5 text-[#FAF8F5]">
        {/* Top Row: Ambient Wi-Fi Icon + Badge + Untruncated Network Name */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.2)]">
            <Wifi className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#E6C665]">
              {t.profile.guestWifi}
            </span>
            <p className="mt-1 break-words font-serif text-lg font-bold tracking-wide text-[#FAF8F5]">
              {wifiName}
            </p>
          </div>
        </div>

        {/* Middle Row: Clean Password Display Pill */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/20 bg-black/30 px-3.5 py-2.5">
          <span className="text-xs font-medium text-[#FAF8F5]/70">
            {t.profile.passLabel || 'Pass:'}
          </span>
          <span className="font-mono text-sm font-bold tracking-wider text-[#F3DC8A] select-all">
            {wifiPassword}
          </span>
        </div>

        {/* Bottom Row: Full-Width Luxury Golden Action Button */}
        <button
          type="button"
          onClick={handleCopyWifi}
          className={`w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all ${
            copiedWifi
              ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
              : 'bg-gradient-to-r from-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-md shadow-[#D4AF37]/25 hover:brightness-105'
          }`}
        >
          {copiedWifi ? (
            <>
              <Check className="h-4 w-4" />
              <span>{t.profile.copied}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>{t.profile.copyPassword}</span>
            </>
          )}
        </button>
      </section>

      {/* 3. Refined 3D Segmented Controls for Preferences */}
      <section className="space-y-4 rounded-3xl border border-garba-lightGold/25 bg-garba-lightCard/90 p-5 shadow-luxury backdrop-blur-sm dark:border-[#D4AF37]/25 dark:bg-[#18130F]/90 dark:shadow-luxury-dark">
        {/* Appearance */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-[#D4AF37]" />
            ) : (
              <Sun className="h-4 w-4 text-garba-lightGold" />
            )}
            <span>{t.profile.theme}</span>
          </div>
          <div className="flex rounded-full border border-[#D4AF37]/25 bg-black/10 p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.25)] dark:bg-[#0F0B08]">
            {['light', 'dark'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-300 ease-out active:scale-95 ${
                  theme === mode
                    ? 'bg-gradient-to-b from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-[0_3px_12px_rgba(212,175,55,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {mode === 'light' ? t.profile.light : t.profile.dark}
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Globe className="h-4 w-4 text-garba-lightGold dark:text-[#D4AF37]" />
            <span>{t.profile.language}</span>
          </div>
          <div className="flex rounded-full border border-[#D4AF37]/25 bg-black/10 p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.25)] dark:bg-[#0F0B08]">
            {[
              { code: 'en', label: 'EN' },
              { code: 'om', label: 'OM' },
              { code: 'am', label: 'አማ' },
            ].map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-all duration-300 ease-out active:scale-95 ${
                  lang === opt.code
                    ? 'bg-gradient-to-b from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-[0_3px_12px_rgba(212,175,55,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Currency */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{t.profile.currency}</span>
          <div className="flex rounded-full border border-[#D4AF37]/25 bg-black/10 p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.25)] dark:bg-[#0F0B08]">
            {['ETB', 'USD'].map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-300 ease-out active:scale-95 ${
                  currency === cur
                    ? 'bg-gradient-to-b from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-[0_3px_12px_rgba(212,175,55,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. About, Highland Heritage Highlights & Direct Action Dock */}
      <section className="space-y-4 rounded-3xl border border-garba-lightGold/25 bg-garba-lightCard/90 p-5 shadow-luxury backdrop-blur-sm dark:border-[#D4AF37]/25 dark:bg-[#18130F]/90 dark:shadow-luxury-dark">
        <div>
          <h2 className="font-serif text-xl font-bold">{t.profile.title}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-garba-lightGold dark:text-[#E6C665]">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>{t.profile.buleHoraHeritage}</span>
          </p>
          <p className="mt-2.5 text-sm leading-relaxed opacity-85">
            {getLocalizedText(
              settings?.aboutText,
              'Crafted daily with freshly roasted Ethiopian highlands coffee and warm hospitality.'
            )}
          </p>
        </div>

        {/* Specialty Highland Heritage Highlights */}
        <div className="flex flex-wrap gap-2">
          {(t.profile.highlights || []).map((badge, i) => (
            <span
              key={i}
              className="inline-flex items-center rounded-xl border border-[#D4AF37]/40 bg-gradient-to-r from-[#D4AF37]/15 to-[#D4AF37]/5 px-3 py-1.5 text-[11px] font-medium text-garba-lightText shadow-[0_2px_10px_rgba(212,175,55,0.08)] dark:text-[#F3DC8A]"
            >
              {badge}
            </span>
          ))}
        </div>

        {/* Working Hours */}
        <div className="flex items-center gap-2.5 border-t border-garba-lightGold/15 pt-3 text-sm dark:border-[#D4AF37]/15">
          <Clock className="h-4 w-4 shrink-0 text-garba-lightGold dark:text-[#D4AF37]" />
          <div>
            <p className="text-[11px] font-semibold uppercase opacity-60">
              {t.profile.hours}
            </p>
            <p className="font-medium">
              {settings?.workingHours || 'Mon - Sun: 6:30 AM - 9:30 PM'}
            </p>
          </div>
        </div>

        {/* 3D Tactile Direct Action Dock */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <a
            href={`tel:${cafePhone.replace(/\s+/g, '')}`}
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-3.5 py-3 text-xs font-extrabold text-[#12100E] shadow-[0_6px_18px_rgba(212,175,55,0.38),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all hover:brightness-105 active:scale-95"
          >
            <Phone className="h-4 w-4 shrink-0" />
            <span>{t.profile.callUs}</span>
          </a>
          <a
            href={mapDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3.5 py-3 text-xs font-bold text-garba-lightText shadow-[0_4px_12px_rgba(0,0,0,0.18)] transition-all hover:bg-[#D4AF37]/25 active:scale-95 dark:text-[#F3DC8A]"
          >
            <Navigation className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>{t.profile.directions}</span>
          </a>
        </div>

        {/* Socials */}
        {socials.length > 0 && (
          <div className="border-t border-garba-lightGold/15 pt-3 dark:border-[#D4AF37]/15">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider opacity-60">
              {t.profile.followUs}
            </p>
            <div className="flex flex-wrap gap-2">
              {socials.map(({ key, label, url, Icon }) => (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/30 bg-white/5 px-3.5 py-1.5 text-xs font-semibold shadow-[0_4px_12px_rgba(0,0,0,0.2)] backdrop-blur-md transition-all hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/20 active:scale-95"
                >
                  <Icon className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 5. Google Map Showcase Card */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#18130F] shadow-[0_12px_30px_rgba(0,0,0,0.6)]">
        <div className="relative aspect-[16/10] w-full bg-black/20">
          <iframe
            title="Garba Cafe Location"
            src={mapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full w-full border-0"
            allowFullScreen
          />
          <a
            href={mapDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#18130E]/90 px-3.5 py-2 text-xs font-bold text-[#F3DC8A] shadow-lg backdrop-blur-md transition hover:bg-[#241A12] active:scale-95"
          >
            <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>{t.profile.getDirections}</span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>
        </div>
      </section>

      {/* 6. Compact Help, Install App & About Footer */}
      <section className="space-y-3 rounded-3xl border border-garba-lightGold/25 bg-garba-lightCard/90 p-4 shadow-luxury backdrop-blur-sm dark:border-[#D4AF37]/25 dark:bg-[#18130F]/90 dark:shadow-luxury-dark">
        <details className="group rounded-2xl border border-[#D4AF37]/25 bg-black/5 dark:bg-[#120D08]">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-3 text-xs font-bold">
            <span className="inline-flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[#D4AF37]" />
              <span>{t.profile.howToOrderTitle}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-[#D4AF37] transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-2 border-t border-[#D4AF37]/15 px-3.5 py-3">
            {(t.profile.howToOrderSteps || []).map((step, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/20 bg-white/40 p-2.5 dark:bg-[#1A140E]/80"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E6C665] to-[#B38F28] text-[11px] font-extrabold text-[#12100E] shadow-sm">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold">
                    {typeof step === 'string' ? step : step.title}
                  </p>
                  {step?.desc && (
                    <p className="mt-0.5 text-[11px] leading-relaxed opacity-80">
                      {step.desc}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </details>

        {isAppInstalled ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-300">
            <span>{t.profile.appInstalled || '✅ Garba Cafe App is Installed!'}</span>
          </div>
        ) : installPromptEvent ? (
          <button
            type="button"
            onClick={handleInstallApp}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E] shadow-[0_0_20px_rgba(212,175,55,0.3)] transition active:scale-[0.99]"
          >
            <Download className="h-4 w-4" />
            <span>{t.profile.installAppBtn}</span>
          </button>
        ) : (
          <div className="space-y-2">
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-center text-xs font-medium text-amber-700 dark:text-amber-200">
              {isInAppBrowser
                ? t.profile.inAppBrowserHint
                : t.profile.installAppHint}
            </div>
            {isInAppBrowser && (
              <p className="text-center text-[11px] opacity-75">
                {t.profile.installAppHint}
              </p>
            )}
          </div>
        )}

        <p className="pt-1 text-center text-[11px] font-semibold opacity-60">
          {t.profile.aboutFooter}
        </p>
      </section>
    </div>
  );
}
