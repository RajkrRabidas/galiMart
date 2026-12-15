const payoutAmountToPaise = (value) => {
  const amount = typeof value === "number" || typeof value === "string" ? Number(value) : Number.NaN;
  const paise = Math.round(amount * 100);

  if (!Number.isFinite(amount) || paise < 100 || Math.abs(amount * 100 - paise) > 0.000001) {
    const error = new Error("Enter a withdrawal amount of at least ₹1 with no more than 2 decimal places.");
    error.statusCode = 400;
    throw error;
  }

  return paise;
};

const rupeesFromPaise = (paise) => Math.round(paise) / 100;

const calculateAvailablePayoutPaise = ({ earnedPaise = 0, reservedPaise = 0, paidPaise = 0 }) =>
  Math.max(0, Math.round(earnedPaise) - Math.round(reservedPaise) - Math.round(paidPaise));

module.exports = {
  calculateAvailablePayoutPaise,
  payoutAmountToPaise,
  rupeesFromPaise,
};
