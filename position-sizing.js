/**
 * S.C.A.L.P. · RISK MODULE — POSITION SIZING
 * ─────────────────────────────────────────────────────────
 * Capital protection. The most critical module in the system.
 *
 * PHILOSOPHY:
 * Position size is NEVER fixed. It is always derived from the
 * relationship between your capital, your risk tolerance, and
 * the distance to your stop-loss.
 *
 * This means:
 *   - A volatile asset with a wide stop → smaller position
 *   - A stable asset with a tight stop → larger position
 *   - You never risk more than your defined % per trade
 *
 * A single losing trade — however large the position — never
 * exceeds the user's defined risk tolerance.
 *
 * FORMULA (fixed-risk position sizing):
 *
 *   Risk Amount ($) = Capital × (Risk% / 100)
 *   Stop Distance  = |Entry Price − Stop Price|
 *   Shares         = Risk Amount / Stop Distance
 *
 * Example:
 *   Capital: €1,000 | Risk: 1.5% | Entry: €50 | Stop: €48
 *   Risk Amount  = €1,000 × 0.015 = €15
 *   Stop Distance = €50 − €48 = €2
 *   Shares       = €15 / €2 = 7.5 → rounded down to 7
 * ─────────────────────────────────────────────────────────
 */

const { logger } = require('../utils/logger');

/**
 * Calculates the appropriate position size for a trade.
 *
 * @param {Object} params
 * @param {number} params.capital       - Available capital (€)
 * @param {number} params.riskPercent   - Max risk per trade (e.g. 1.5 for 1.5%)
 * @param {number} params.entryPrice    - Planned entry price (€ per share)
 * @param {number} params.stopPrice     - Stop-loss price (€ per share)
 * @returns {{ shares: number, riskAmount: number, stopDistance: number, capitalExposed: number }}
 */
function calculatePositionSize({ capital, riskPercent, entryPrice, stopPrice }) {
  validateInputs({ capital, riskPercent, entryPrice, stopPrice });

  const riskAmount = capital * (riskPercent / 100);
  const stopDistance = Math.abs(entryPrice - stopPrice);

  if (stopDistance === 0) {
    throw new Error('Stop distance cannot be zero — entry and stop prices are identical.');
  }

  const rawShares = riskAmount / stopDistance;
  const shares = Math.floor(rawShares); // Always floor — never overexpose

  if (shares < 1) {
    logger.warn(
      `[RISK] Position size rounds to 0 shares. ` +
      `Capital too small for this stop distance. ` +
      `Capital: €${capital} | Risk: €${riskAmount.toFixed(2)} | Stop distance: €${stopDistance.toFixed(4)}`
    );
    return { shares: 0, riskAmount, stopDistance, capitalExposed: 0 };
  }

  const capitalExposed = shares * entryPrice;

  logger.info(
    `[RISK] Position size: ${shares} shares | ` +
    `Risk: €${riskAmount.toFixed(2)} (${riskPercent}%) | ` +
    `Stop distance: €${stopDistance.toFixed(4)} | ` +
    `Capital exposed: €${capitalExposed.toFixed(2)}`
  );

  return {
    shares,
    riskAmount: parseFloat(riskAmount.toFixed(4)),
    stopDistance: parseFloat(stopDistance.toFixed(4)),
    capitalExposed: parseFloat(capitalExposed.toFixed(2)),
  };
}

/**
 * Computes the maximum loss on an open position.
 * Used by V2's dynamic stop manager to track real-time exposure.
 *
 * @param {number} shares
 * @param {number} entryPrice
 * @param {number} currentStopPrice - May differ from entry stop (trailing)
 * @returns {number} Maximum loss in €
 */
function computeMaxLoss(shares, entryPrice, currentStopPrice) {
  return shares * Math.abs(entryPrice - currentStopPrice);
}

/**
 * Computes the current unrealized P&L for an open position.
 *
 * @param {number} shares
 * @param {number} entryPrice
 * @param {number} currentPrice
 * @param {'LONG'|'SHORT'} direction
 * @returns {number} Unrealized P&L in €
 */
function computeUnrealizedPnL(shares, entryPrice, currentPrice, direction) {
  const delta = direction === 'LONG'
    ? currentPrice - entryPrice
    : entryPrice - currentPrice;

  return shares * delta;
}

// ── Input Validation ─────────────────────────────────────

function validateInputs({ capital, riskPercent, entryPrice, stopPrice }) {
  if (capital <= 0) throw new Error(`Capital must be positive. Got: ${capital}`);
  if (riskPercent <= 0 || riskPercent > 5) throw new Error(`Risk% must be between 0 and 5. Got: ${riskPercent}`);
  if (entryPrice <= 0) throw new Error(`Entry price must be positive. Got: ${entryPrice}`);
  if (stopPrice <= 0) throw new Error(`Stop price must be positive. Got: ${stopPrice}`);
}

module.exports = { calculatePositionSize, computeMaxLoss, computeUnrealizedPnL };
