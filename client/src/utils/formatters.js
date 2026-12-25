export function formatInrFromPaise(paise) {
  if (!Number.isInteger(paise)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(paise / 100);
}

export function formatUtcToIst(utcIsoString) {
  if (!utcIsoString) return 'Not recorded';
  const date = new Date(utcIsoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}
