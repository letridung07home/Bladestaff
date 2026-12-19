export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function fmt1(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function pctWidth(v: number, max: number): string {
  if (max <= 0) return '0%';
  return `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
}
