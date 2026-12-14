export function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatISTDate(date, withTime = false) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  }).format(new Date(date));
}

export function getISTTodayInput() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export const ROLE_LABELS = {
  owner: 'Owner',
  manager: 'Manager',
  receptionist: 'Receptionist',
  trainer: 'Trainer',
  member: 'Member',
};

export function hasRole(user, ...roles) {
  return Boolean(user && roles.includes(user.role));
}
