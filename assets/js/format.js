// Display helpers. Times are shown exactly as the airport reports them, so no timezone conversion happens in the browser.

export function money(amount, currency, locale = 'en-GB') {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(amount));
  } catch {
    return `${currency} ${Math.round(Number(amount))}`;
  }
}

export function clock(localStamp) {
  return localStamp.time;
}

export function dayLabel(localParts, locale = 'en-GB') {
  const d = new Date(`${localParts.date}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
}

export function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
