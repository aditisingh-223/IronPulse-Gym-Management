import { describe, expect, it } from 'vitest';
import { calculateRenewalDates, daysUntilExpiryIST, getISTDateString } from '../src/utils/time.js';
import { calculatePlanBilling, formatReceiptNumber, summarizePayments } from '../src/utils/billing.js';

describe('Renewal Date Calculation (Asia/Kolkata)', () => {
  const refNow = new Date('2026-06-15T10:00:00.000+05:30'); // 15 Jun 2026 IST

  it('extends from expiry date when renewing BEFORE expiry', () => {
    const currentStart = new Date('2026-05-20T00:00:00.000+05:30');
    const currentExpiry = new Date('2026-06-20T23:59:59.999+05:30'); // 5 days left

    const result = calculateRenewalDates({
      currentStartDate: currentStart,
      currentExpiryDate: currentExpiry,
      durationDays: 30,
      referenceNow: refNow,
    });

    expect(result.extendedFrom).toBe('expiry');
    expect(getISTDateString(result.startDate)).toBe('2026-05-20');
    expect(getISTDateString(result.expiryDate)).toBe('2026-07-20');
  });

  it('extends from expiry date when renewing ON expiry day', () => {
    const currentStart = new Date('2026-05-16T00:00:00.000+05:30');
    const currentExpiry = new Date('2026-06-15T23:59:59.999+05:30');

    const result = calculateRenewalDates({
      currentStartDate: currentStart,
      currentExpiryDate: currentExpiry,
      durationDays: 30,
      referenceNow: refNow,
    });

    expect(result.extendedFrom).toBe('expiry');
    expect(getISTDateString(result.expiryDate)).toBe('2026-07-15');
  });

  it('starts from today (IST) when renewing AFTER expiry', () => {
    const currentStart = new Date('2026-05-01T00:00:00.000+05:30');
    const currentExpiry = new Date('2026-06-10T23:59:59.999+05:30'); // expired 5 days ago

    const result = calculateRenewalDates({
      currentStartDate: currentStart,
      currentExpiryDate: currentExpiry,
      durationDays: 30,
      referenceNow: refNow,
    });

    expect(result.extendedFrom).toBe('today');
    expect(getISTDateString(result.startDate)).toBe('2026-06-15');
    expect(getISTDateString(result.expiryDate)).toBe('2026-07-15');
  });

  it('calculates remaining IST days accurately', () => {
    expect(daysUntilExpiryIST(new Date('2026-06-22T23:59:59+05:30'), refNow)).toBe(7);
    expect(daysUntilExpiryIST(new Date('2026-06-12T23:59:59+05:30'), refNow)).toBe(-3);
  });
});

describe('Dues, Discounts & Receipt Numbering', () => {
  it('calculates plan billing with joining fee and percent discount', () => {
    const billing = calculatePlanBilling({
      price: 10000,
      joiningFee: 1000,
      discount: 10,
      discountType: 'percent',
      includeJoiningFee: true,
      customDiscount: 400,
    });

    expect(billing.subtotal).toBe(11000);
    expect(billing.discountAmount).toBe(1500);
    expect(billing.totalPayable).toBe(9500);
  });

  it('computes partial payments, dues, and ignores cancelled payments', () => {
    const summary1 = summarizePayments(6500, [
      { amountPaid: 3000, status: 'completed' },
      { amountPaid: 1500, status: 'completed' },
    ]);
    expect(summary1.paidAmount).toBe(4500);
    expect(summary1.dueAmount).toBe(2000);
    expect(summary1.paymentStatus).toBe('partial');

    // Now suppose the 1500 payment is cancelled
    const summary2 = summarizePayments(6500, [
      { amountPaid: 3000, status: 'completed' },
      { amountPaid: 1500, status: 'cancelled' },
    ]);
    expect(summary2.paidAmount).toBe(3000);
    expect(summary2.dueAmount).toBe(3500);
    expect(summary2.paymentStatus).toBe('partial');
  });

  it('formats sequential INR receipt numbers', () => {
    const rcp = formatReceiptNumber('RCP', 42, new Date('2026-06-15T12:00:00+05:30'));
    expect(rcp).toBe('RCP-2026-0042');
  });
});
