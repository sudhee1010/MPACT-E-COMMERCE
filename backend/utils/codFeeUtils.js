export const MAX_COD_PERCENTAGE = 50;

/**
 * Safe currency rounding using integer paise arithmetic to avoid floating point drift.
 */
export const roundCurrency = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const toPaise = (rupees) => Math.round((Number(rupees) || 0) * 100);
export const fromPaise = (paise) => Math.round(Number(paise) || 0) / 100;

/**
 * Calculates the additional COD fee strictly on the backend from StoreSettings.
 *
 * Rules:
 * - Fixed mode: codFee = configuredFixedAmount
 * - Percentage mode: base = Product subtotal after discounts, excluding shipping & taxes
 *                    codFee = base * configuredPercentage / 100
 */
export const calculateCodFee = ({ settings, subtotal = 0, discount = 0 }) => {
  const feeType = settings?.codFeeType === "percentage" ? "percentage" : "fixed";
  const configuredFixed = Math.max(roundCurrency(settings?.codCharge ?? 0), 0);
  const configuredPercentage = Math.min(
    Math.max(roundCurrency(settings?.codPercentageFee ?? 0), 0),
    MAX_COD_PERCENTAGE
  );

  const subtotalPaise = Math.max(toPaise(subtotal), 0);
  const discountPaise = Math.max(toPaise(discount), 0);
  const basePaise = Math.max(subtotalPaise - discountPaise, 0);
  const calculationBase = fromPaise(basePaise);

  if (!settings?.codEnabled) {
    return {
      codFee: 0,
      codFeeType: feeType,
      calculationBase,
      snapshot: {
        feeType,
        fixedAmount: configuredFixed,
        percentage: configuredPercentage,
        calculationBase,
        capturedAt: new Date(),
      },
    };
  }

  let codFee = 0;
  if (feeType === "percentage") {
    // Safe integer paise multiplication: (basePaise * percentage) / 100 rounded to nearest paise
    const feePaise = Math.round((basePaise * configuredPercentage) / 100);
    codFee = fromPaise(Math.max(feePaise, 0));
  } else {
    codFee = configuredFixed;
  }

  return {
    codFee,
    codFeeType: feeType,
    calculationBase,
    snapshot: {
      feeType,
      fixedAmount: configuredFixed,
      percentage: configuredPercentage,
      calculationBase,
      capturedAt: new Date(),
    },
  };
};

/**
 * Computes consistent order totals using paise arithmetic.
 * orderTotal = productSubtotal - discounts + shipping + applicableTaxes + codFee
 * deliveryBalance = orderTotal - codFeePaid
 */
export const calculateOrderTotals = ({
  subtotal = 0,
  discount = 0,
  taxRate = 0.05,
  shippingCharge = 0,
  codFee = 0,
  codFeePaid = 0,
}) => {
  const subtotalPaise = Math.max(toPaise(subtotal), 0);
  const discountPaise = Math.min(Math.max(toPaise(discount), 0), subtotalPaise);
  const taxablePaise = Math.max(subtotalPaise - discountPaise, 0);
  const taxPaise = Math.round(taxablePaise * taxRate);
  const shippingPaise = Math.max(toPaise(shippingCharge), 0);
  const codFeePaise = Math.max(toPaise(codFee), 0);
  const orderTotalPaise = taxablePaise + taxPaise + shippingPaise + codFeePaise;
  const codFeePaidPaise = Math.max(toPaise(codFeePaid), 0);
  const deliveryBalancePaise = Math.max(orderTotalPaise - codFeePaidPaise, 0);

  return {
    subtotal: fromPaise(subtotalPaise),
    discount: fromPaise(discountPaise),
    taxableAmount: fromPaise(taxablePaise),
    taxAmount: fromPaise(taxPaise),
    shippingCharge: fromPaise(shippingPaise),
    codFee: fromPaise(codFeePaise),
    totalAmount: fromPaise(orderTotalPaise),
    deliveryBalance: fromPaise(deliveryBalancePaise),
  };
};
