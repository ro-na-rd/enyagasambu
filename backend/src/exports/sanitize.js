const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function clean(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (Array.isArray(value)) return value.map(clean).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value instanceof Date) return value.toISOString().slice(0, 16).replace('T', ' ');
  return String(value).replace(CONTROL, '').trim() || '-';
}

function label(s) {
  return String(s)
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

module.exports = { clean, label };
