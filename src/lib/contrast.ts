import type { GradingBand } from '../types/campus';

/**
 * Computes WCAG relative luminance for a hex colour and returns
 * either '#FFFFFF' or '#17264D' so primary buttons always stay legible.
 */
export function getAccessibleForeground(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  // Contrast vs white = 1.05 / (lum + 0.05); vs #17264D (lum ~ 0.021) = (lum + 0.05) / 0.071
  const contrastWhite = 1.05 / (lum + 0.05);
  const contrastInk = (lum + 0.05) / 0.071;
  return contrastWhite >= contrastInk ? '#FFFFFF' : '#17264D';
}

export function getContrastRatio(hex1: string, hex2 = '#FFFFFF'): number {
  const lum = (h: string) => {
    const clean = h.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
    const toL = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const r = toL(parseInt(clean.slice(0, 2), 16) / 255);
    const g = toL(parseInt(clean.slice(2, 4), 16) / 255);
    const b = toL(parseInt(clean.slice(4, 6), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(hex1);
  const l2 = lum(hex2);
  const max = Math.max(l1, l2);
  const min = Math.min(l1, l2);
  return Math.round(((max + 0.05) / (min + 0.05)) * 10) / 10;
}

export function computeGrade(percent: number, bands: GradingBand[]): string {
  const sorted = [...bands].sort((a, b) => b.minPercent - a.minPercent);
  for (const band of sorted) {
    if (percent >= band.minPercent) return band.grade;
  }
  return sorted[sorted.length - 1]?.grade ?? 'E';
}

export function computeVerificationCode(cardId: string, pct: number): string {
  let hash = 0;
  const seed = `${cardId}:${pct.toFixed(1)}:2026-27`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `SVPS-${(hash % 0xfffff).toString(16).toUpperCase().padStart(5, '0')}`;
}
