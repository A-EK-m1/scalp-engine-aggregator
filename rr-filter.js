/**
 * S.C.A.L.P. · RISK MODULE — R:R FILTER
 * ─────────────────────────────────────────────────────────
 * Enforces a minimum risk/reward ratio before any position opens.
 *
 * A trade with R:R < 2.0 means you need to be right more than 50%
 * of the time just to break even. The filter hard-blocks these.
 * ─────────────────────────────────────────────────────────
 */

/**
 * Validates the risk/reward ratio of a planned trade.
 *
 * @param {number} entryPrice
 * @param {number} stopPrice
 * @param {number} targetPrice
 * @param {number} minRR - Minimum acceptable ratio (e.g. 2.0)
 * @returns {{ valid: boolean, actualRR: number, riskPts: number, rewardPts: number }}
 */
function validateRR(entryPrice, stopPrice, targetPrice, minRR = 2.0) {
  const riskPts = Math.abs(entryPrice - stopPrice);
  const rewardPts = Math.abs(targetPrice - entryPrice);

  if (riskPts === 0) throw new Error('Risk distance is zero — entry equals stop.');

  const actualRR = rewardPts / riskPts;
  const valid = actualRR >= minRR;

  return {
    valid,
    actualRR: parseFloat(actualRR.toFixed(3)),
    riskPts: parseFloat(riskPts.toFixed(4)),
    rewardPts: parseFloat(rewardPts.toFixed(4)),
  };
}

module.exports = { validateRR };
