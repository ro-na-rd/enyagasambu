const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const pad = (n) => String(n).padStart(2, '0');

function clean(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (Array.isArray(value)) return value.map(clean).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  // mysql2 builds Date objects from the stored wall clock, so local components
  // reproduce the record; toISOString() shifted them by the server's UTC offset.
  if (value instanceof Date) {
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
  }
  return String(value).replace(CONTROL, '').trim() || '-';
}

function label(s) {
  return String(s)
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

module.exports = { clean, label };
