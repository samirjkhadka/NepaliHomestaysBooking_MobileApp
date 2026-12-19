/** Format amount as Rs 1,000.00 (comma-separated, 2 decimals) */
export function formatRs(amount: number | undefined | null): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 'Rs 0.00';
  return 'Rs ' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * The API stores timestamps in UTC but sends them without a zone (e.g. "2026-12-17T12:39:24").
 * JavaScript would read those as local time, so treat a zone-less date-time string as UTC.
 */
export function parseServerDateTime(value: Date | string | number | undefined | null): Date {
  if (value == null) return new Date(NaN);
  if (typeof value === 'string') {
    const s = value.trim();
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return new Date(s.replace(' ', 'T') + 'Z');
    return new Date(s);
  }
  return new Date(value);
}

/** Calendar date of a stay (check-in / check-out) as YYYY-MM-DD, without any timezone shift. */
export function formatStayDate(value: string | undefined | null): string {
  if (!value) return '—';
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return m ? m[1] : value;
}

/** Format date/time as YYYY-MM-DD HH:MM:SS in the device's local time */
export function formatDateTime(date: Date | string | number | undefined | null): string {
  if (date == null) return '';
  const d = parseServerDateTime(date);
  if (Number.isNaN(d.getTime())) return '';
  const Y = d.getFullYear();
  const M = String(d.getMonth() + 1).padStart(2, '0');
  const D = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${Y}-${M}-${D} ${h}:${m}:${s}`;
}
