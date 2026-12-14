/**
 * Calculates net payable amount for a plan / membership billing cycle.
 */
export function calculatePlanBilling({
  price = 0,
  joiningFee = 0,
  discount = 0,
  discountType = 'flat',
  includeJoiningFee = false,
  customDiscount = 0,
}) {
  const basePrice = Math.max(0, Number(price) || 0);
  const join = includeJoiningFee ? Math.max(0, Number(joiningFee) || 0) : 0;
  const subtotal = basePrice + join;

  const planDiscountAmt =
    discountType === 'percent'
      ? Math.round((subtotal * Math.min(100, Math.max(0, Number(discount) || 0))) / 100)
      : Math.max(0, Number(discount) || 0);

  const extraDiscount = Math.max(0, Number(customDiscount) || 0);
  const totalDiscount = Math.min(subtotal, planDiscountAmt + extraDiscount);
  const totalPayable = Math.max(0, Math.round((subtotal - totalDiscount) * 100) / 100);

  return {
    basePrice,
    joiningFee: join,
    subtotal,
    discountAmount: totalDiscount,
    totalPayable,
  };
}

/**
 * Computes dues and payment status given totalPayable and valid (non-cancelled) payments.
 */
export function summarizePayments(totalPayable, payments = []) {
  const validPaid = payments
    .filter((p) => p.status !== 'cancelled')
    .reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);

  const roundedPaid = Math.round(validPaid * 100) / 100;
  const total = Math.max(0, Number(totalPayable) || 0);
  const dueAmount = Math.max(0, Math.round((total - roundedPaid) * 100) / 100);

  let paymentStatus = 'unpaid';
  if (total === 0 || dueAmount === 0) {
    paymentStatus = 'paid';
  } else if (roundedPaid > 0) {
    paymentStatus = 'partial';
  }

  return {
    totalPayable: total,
    paidAmount: roundedPaid,
    dueAmount,
    paymentStatus,
  };
}

/**
 * Generates a formatted receipt number from prefix and sequential counter.
 */
export function formatReceiptNumber(prefix = 'RCP', sequence = 1, date = new Date()) {
  const year = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(date);
  const seq = String(sequence).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}
