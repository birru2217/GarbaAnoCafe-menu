export const HERO_THEMES = [
  {
    id: 'obsidian_gold',
    name: 'Royal Obsidian Gold',
    gradient: 'from-[#16100B]/95 via-[#22160C]/90 to-[#382310]/85',
    border: 'border-[#D4AF37]/50',
    glowBg: 'bg-[#D4AF37]/25',
    strokeHex: '%23D4AF37',
    badgeClass: 'border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F3DC8A]',
    accentColor: 'text-[#D4AF37]',
    subTextColor: 'text-[#F3DC8A]/95',
    cardShadow:
      'shadow-[0_16px_40px_-10px_rgba(0,0,0,0.7),0_0_24px_rgba(212,175,55,0.22)]',
  },
  {
    id: 'emerald_gold',
    name: 'Highland Emerald & Gold',
    gradient: 'from-[#09150E]/95 via-[#112419]/90 to-[#1A3826]/85',
    border: 'border-[#2E7D32]/65',
    glowBg: 'bg-emerald-500/25',
    strokeHex: '%234ADE80',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    accentColor: 'text-emerald-400',
    subTextColor: 'text-[#E6C665]',
    cardShadow:
      'shadow-[0_16px_40px_-10px_rgba(0,0,0,0.7),0_0_24px_rgba(46,125,50,0.28)]',
  },
  {
    id: 'mocha_amber',
    name: 'Velvet Mocha Amber',
    gradient: 'from-[#1F120A]/95 via-[#2E1A0E]/90 to-[#4A2A17]/85',
    border: 'border-[#C89B3C]/55',
    glowBg: 'bg-amber-500/25',
    strokeHex: '%23C89B3C',
    badgeClass: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
    accentColor: 'text-[#C89B3C]',
    subTextColor: 'text-amber-200/95',
    cardShadow:
      'shadow-[0_16px_40px_-10px_rgba(0,0,0,0.7),0_0_24px_rgba(200,155,60,0.24)]',
  },
  {
    id: 'ruby_cherry',
    name: 'Ruby Coffee Cherry',
    gradient: 'from-[#1C0A10]/95 via-[#2B0E18]/90 to-[#441424]/85',
    border: 'border-[#D97706]/55',
    glowBg: 'bg-rose-500/25',
    strokeHex: '%23FB7185',
    badgeClass: 'border-rose-300/40 bg-rose-500/15 text-rose-100',
    accentColor: 'text-amber-400',
    subTextColor: 'text-rose-200/95',
    cardShadow:
      'shadow-[0_16px_40px_-10px_rgba(0,0,0,0.7),0_0_24px_rgba(217,119,6,0.24)]',
  },
];

export const HERO_THEME_MAP = Object.fromEntries(
  HERO_THEMES.map((t) => [t.id, t])
);

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// Unix epoch (1970-01-01) was a Thursday; +3 days aligns 7-day boundaries to Monday 00:00 UTC.
const MONDAY_OFFSET_MS = 3 * 24 * 60 * 60 * 1000;

export function getMondayWeekIndex(nowMs = Date.now()) {
  return Math.floor((nowMs + MONDAY_OFFSET_MS) / WEEK_MS) % 4;
}

export function getActiveHeroTheme(heroSettings = {}) {
  const mode = heroSettings?.mode || 'auto_weekly';
  const customImageUrl = (heroSettings?.customImageUrl || '').trim();
  const customBadgeText = (heroSettings?.customBadgeText || '').trim();
  const weekIndex = getMondayWeekIndex();

  if (mode === 'custom_image' && customImageUrl) {
    return {
      mode,
      isCustomImage: true,
      customImageUrl,
      customBadgeText,
      weekIndex,
      theme: HERO_THEMES[0],
    };
  }

  if (mode === 'preset' && HERO_THEME_MAP[heroSettings?.presetTheme]) {
    return {
      mode,
      isCustomImage: false,
      customImageUrl: '',
      customBadgeText,
      weekIndex,
      theme: HERO_THEME_MAP[heroSettings.presetTheme],
    };
  }

  return {
    mode: 'auto_weekly',
    isCustomImage: false,
    customImageUrl: '',
    customBadgeText,
    weekIndex,
    theme: HERO_THEMES[weekIndex] || HERO_THEMES[0],
  };
}
