const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the YYYY-MM-DD calendar date string in Asia/Kolkata for a given Date.
 */
export function getISTDateString(date = new Date()) {
  const ist = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

/**
 * Returns a Date representing 00:00:00.000 IST of the given date's IST calendar day.
 */
export function startOfDayIST(date = new Date()) {
  const ymd = getISTDateString(date);
  return new Date(`${ymd}T00:00:00.000+05:30`);
}

/**
 * Returns a Date representing 23:59:59.999 IST of the given date's IST calendar day.
 */
export function endOfDayIST(date = new Date()) {
  const ymd = getISTDateString(date);
  return new Date(`${ymd}T23:59:59.999+05:30`);
}

/**
 * Adds `days` calendar days to a Date and returns the IST start/end preserved timestamp.
 */
export function addDaysIST(date, days) {
  const base = new Date(date);
  const ymd = getISTDateString(base);
  const [y, m, d] = ymd.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + Number(days)));
  const newYmd = utcDate.toISOString().slice(0, 10);
  // Keep end of day for expiry dates or start of day? Let's preserve time-of-day from IST start
  const timePart = new Date(base.getTime() + IST_OFFSET_MS).toISOString().slice(11, 23);
  return new Date(`${newYmd}T${timePart}+05:30`);
}

/**
 * Returns start and end of current (or given) month in IST.
 */
export function getMonthRangeIST(date = new Date()) {
  const ymd = getISTDateString(date);
  const [y, m] = ymd.split('-').map(Number);
  const start = new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00.000+05:30`);
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const end = new Date(new Date(`${nextMonth}T00:00:00.000+05:30`).getTime() - 1);
  return { start, end };
}

/**
 * Calculates renewal startDate and expiryDate following the business rule:
 * - If currentExpiryDate is today (IST) or in the future (renewal before expiry):
 *   extends from currentExpiryDate.
 * - Otherwise (after expiry or no prior expiry):
 *   starts from today (IST) and sets expiry = today + durationDays.
 */
export function calculateRenewalDates({ currentStartDate, currentExpiryDate, durationDays, referenceNow = new Date() }) {
  const todayStart = startOfDayIST(referenceNow);
  const days = Math.max(1, Number(durationDays) || 30);

  if (currentExpiryDate) {
    const expiryEnd = endOfDayIST(currentExpiryDate);
    if (expiryEnd.getTime() >= todayStart.getTime()) {
      const baseExpiry = endOfDayIST(currentExpiryDate);
      const newExpiry = addDaysIST(baseExpiry, days);
      return {
        startDate: currentStartDate ? startOfDayIST(currentStartDate) : todayStart,
        expiryDate: newExpiry,
        extendedFrom: 'expiry',
      };
    }
  }

  const newStart = todayStart;
  const newExpiry = endOfDayIST(addDaysIST(todayStart, days));
  return {
    startDate: newStart,
    expiryDate: newExpiry,
    extendedFrom: 'today',
  };
}

/**
 * Days remaining until expiry in IST calendar days (negative if expired).
 */
export function daysUntilExpiryIST(expiryDate, referenceNow = new Date()) {
  if (!expiryDate) return null;
  const expStart = startOfDayIST(expiryDate).getTime();
  const todayStart = startOfDayIST(referenceNow).getTime();
  return Math.round((expStart - todayStart) / (24 * 60 * 60 * 1000));
}

export function formatISTDate(date, withTime = false) {
  if (!date) return '—';
  const opts = {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  };
  return new Intl.DateTimeFormat('en-IN', opts).format(new Date(date));
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}
