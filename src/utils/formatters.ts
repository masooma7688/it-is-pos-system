export const KARACHI_TZ = 'Asia/Karachi';

export function formatPKR(amount: number, symbol = 'Rs.'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-PK');
  return safe < 0 ? `-${symbol} ${absFormatted}` : `${symbol} ${absFormatted}`;
}

export function formatNumberPK(val: number): string {
  return (Number.isFinite(val) ? Math.round(val) : 0).toLocaleString('en-PK');
}

export function getKarachiDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: KARACHI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function formatDatePK(isoString: string, includeTime = true): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  if (!includeTime) {
    return new Intl.DateTimeFormat('en-PK', {
      timeZone: KARACHI_TZ,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: KARACHI_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatTimePK(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: KARACHI_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatPhonePK(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  let normalized = digits;
  if (normalized.startsWith('03') && normalized.length >= 11) {
    normalized = '92' + normalized.slice(1);
  } else if (normalized.startsWith('3') && normalized.length === 10) {
    normalized = '92' + normalized;
  }
  if (normalized.startsWith('92') && normalized.length >= 12) {
    return `+92 ${normalized.slice(2, 5)} ${normalized.slice(5, 12)}`;
  }
  if (raw.startsWith('+92')) return raw;
  return raw;
}

export function isValidPakistaniPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return (
    (digits.startsWith('923') && digits.length === 12) ||
    (digits.startsWith('03') && digits.length === 11) ||
    (digits.startsWith('92') && digits.length >= 11 && digits.length <= 13)
  );
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
