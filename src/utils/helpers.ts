import { format, parseISO, isToday, isFuture, isPast, isValid } from 'date-fns';

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const d = parseISO(dateStr);
    return isValid(d) ? format(d, 'MMM dd, yyyy') : '—';
  } catch {
    return '—';
  }
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    const d = parseISO(dateStr);
    return isValid(d) ? format(d, 'MMM dd, yyyy HH:mm') : '—';
  } catch {
    return '—';
  }
}

export function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '—';
  try {
    const [h, m] = timeStr.split(':');
    const hh = parseInt(h, 10);
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  } catch {
    return timeStr;
  }
}

export function formatCurrency(amount: number | string | null | undefined): string {
  const n = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export function isTodayDate(dateStr: string): boolean {
  try { return isToday(parseISO(dateStr)); } catch { return false; }
}

export function isFutureDate(dateStr: string): boolean {
  try { return isFuture(parseISO(dateStr)); } catch { return false; }
}

export function isPastDate(dateStr: string): boolean {
  try { return isPast(parseISO(dateStr)); } catch { return false; }
}

export function exportToCSV(data: Record<string, unknown>[], filename: string) {
  if (data.length === 0) return;
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map(row =>
      headers.map(h => {
        const val = row[h];
        const str = val === null || val === undefined ? '' : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      }).join(',')
    ),
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function classNames(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function getPriorityColor(p: string): string {
  switch (p) {
    case 'urgent': return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
    case 'high': return 'text-orange-600 bg-orange-100 dark:text-orange-400 dark:bg-orange-900/30';
    case 'medium': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
    case 'low': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
    default: return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-800';
  }
}

export function getStatusColor(s: string): string {
  switch (s) {
    case 'present': return 'text-green-700 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
    case 'absent': return 'text-red-700 bg-red-100 dark:text-red-400 dark:bg-red-900/30';
    case 'late': return 'text-yellow-700 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
    case 'half_day': return 'text-blue-700 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30';
    case 'leave': return 'text-purple-700 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30';
    case 'pending': return 'text-yellow-700 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
    case 'in_progress': return 'text-blue-700 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30';
    case 'completed': return 'text-green-700 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
    case 'cancelled': return 'text-gray-700 bg-gray-100 dark:text-gray-400 dark:bg-gray-800';
    default: return 'text-gray-700 bg-gray-100 dark:text-gray-400 dark:bg-gray-800';
  }
}

export function truncate(str: string, len: number = 50): string {
  if (str.length <= len) return str;
  return str.slice(0, len) + '...';
}
