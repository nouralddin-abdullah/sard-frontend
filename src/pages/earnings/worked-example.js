// «مثال بالأرقام» on /earnings, worked out with the earnings program's rules as the API applies them
// (Sareed-novels-backend), so the example can't drift from them:
//   - a gift or an early-access subscription moves its whole price from the reader to the author
//     (Infrastructure/Services/WalletService.cs TransferPointsAsync, called by SendGiftCommandHandler and
//     PrivilegeService.SubscribeToPrivilegeAsync);
//   - 10 points = 1 EGP when withdrawing, and 10% of it is deducted: Domain/Constants/PointsConstants.cs
//     (PointToEGPRate, WithdrawalTaxPercentage), the same numbers as src/constants/payout-rules.js;
//   - an early-access price is whole points from 100 to 2000: Application/Privileges/EarlyAccess.cs.

export const POINTS_PER_POUND = 10;
export const WITHDRAWAL_DEDUCTION = 0.1;
export const EARLY_ACCESS_PRICE = { min: 100, max: 2000 };

/** The example's novel: 8 readers subscribe at 200 points, and gifts worth 400 points arrive. */
export const EXAMPLE = { subscribers: 8, price: 200, gifts: 400 };

/** What a withdrawal of `points` pays, in pounds: their value, the deduction, and what the writer receives. */
export const withdrawal = (points) => {
  const pounds = points / POINTS_PER_POUND;
  const deduction = Math.round(pounds * WITHDRAWAL_DEDUCTION * 100) / 100;
  return { pounds, deduction, net: Math.round((pounds - deduction) * 100) / 100 };
};

/** The example's figures: points from subscriptions and in total (all of it reaches the wallet), then the withdrawal. */
export const workedExample = ({ subscribers, price, gifts } = EXAMPLE) => {
  if (price < EARLY_ACCESS_PRICE.min || price > EARLY_ACCESS_PRICE.max) throw new RangeError(`price ${price}`);
  const subscriptions = subscribers * price;
  const total = subscriptions + gifts;
  return { subscribers, price, gifts, subscriptions, total, ...withdrawal(total) };
};
