/**
 * S.C.A.L.P. · LIVE ENGINE
 * ─────────────────────────────────────────────────────────
 * The forward-test. The execution simulator.
 *
 * The LIVE engine takes LAB signals and applies two hard filters
 * before considering any position:
 *
 *   1. CONFLUENCE FILTER — minimum aligned strategies required
 *   2. RISK VALIDATION  — position size, stop distance, R:R ratio
 *
 * Only positions that pass BOTH filters are "executed" (simulated).
 *
 * DESIGN PRINCIPLE:
 * The LIVE environment has no mechanism to lower its own bar under
 * pressure. The confluence threshold and risk parameters are defined
 * at config time, not at runtime. A heated market cannot override them.
 *
 * V1: Risk managed at entry only (stop placed, not trailed)
 * V2: Dynamic risk management on open positions (trailing logic)
 * ─────────────────────────────────────────────────────────
 */

const { calculatePositionSize } = require('../risk/position-sizing');
const { validateRR } = require('../risk/rr-filter');
const { getDominantDirection } = require('./lab');
const { logger } = require('../utils/logger');

// ── LIVE Configuration ────────────────────────────────────

const LIVE_CONFIG = {
  // Minimum number of strategies that must agree for a signal to pass
  confluenceThreshold: 2,

  // Minimum R:R ratio required to open a position
  minRiskRewardRatio: 2.0,

  // Maximum risk per trade as % of available capital
  maxRiskPercentage: 1.5,

  // Version flag — controls whether dynamic stop management is active
  version: 'V2',
};

// ── Core Logic ───────────────────────────────────────────

/**
 * Processes LAB signals through the LIVE filter.
 * Returns positions that passed all checks.
 *
 * @param {Signal[]} labSignals    - Raw signals from the LAB
 * @param {string}   ticker        - Asset identifier
 * @param {number}   capital       - Available capital for this module
 * @param {number}   currentPrice  - Current market price
 * @returns {Position[]}           - Validated positions ready for execution
 */
async function runLive(labSignals, ticker, capital, currentPrice) {
  logger.info(`[LIVE] Processing ${labSignals.length} LAB signals for ${ticker}`);

  // Step 1: Check confluence
  const confluenceCheck = checkConfluence(labSignals, ticker);
  if (!confluenceCheck.passed) {
    logger.info(`[LIVE] ${ticker} — Below confluence threshold (${labSignals.length}/${LIVE_CONFIG.confluenceThreshold}). Skipped.`);
    return [];
  }

  logger.info(`[LIVE] ${ticker} — Confluence met (${labSignals.length} strategies aligned). Proceeding to risk validation.`);

  // Step 2: Determine direction from aligned signals
  const direction = getDominantDirection(labSignals);
  if (!direction) {
    logger.info(`[LIVE] ${ticker} — Signals split between LONG/SHORT. No dominant direction. Skipped.`);
    return [];
  }

  // Step 3: Compute consensus entry zone and stop suggestion
  const entryPrice = computeConsensusEntry(labSignals, currentPrice);
  const stopPrice = computeConsensusStop(labSignals, direction, entryPrice);

  // Step 4: Validate R:R ratio
  const targetPrice = computeTarget(entryPrice, stopPrice, direction, LIVE_CONFIG.minRiskRewardRatio);
  const rrValidation = validateRR(entryPrice, stopPrice, targetPrice, LIVE_CONFIG.minRiskRewardRatio);

  if (!rrValidation.valid) {
    logger.info(`[LIVE] ${ticker} — R:R too low (${rrValidation.actualRR.toFixed(2)}x < ${LIVE_CONFIG.minRiskRewardRatio}x). Skipped.`);
    return [];
  }

  // Step 5: Calculate position size
  const positionSize = calculatePositionSize({
    capital,
    riskPercent: LIVE_CONFIG.maxRiskPercentage,
    entryPrice,
    stopPrice,
  });

  const position = {
    ticker,
    direction,
    entryPrice,
    stopPrice,
    targetPrice,
    positionSize,
    riskRewardRatio: rrValidation.actualRR,
    capitalAtRisk: capital * (LIVE_CONFIG.maxRiskPercentage / 100),
    environment: 'LIVE',
    version: LIVE_CONFIG.version,
    timestamp: new Date().toISOString(),
    status: 'OPEN',
    supportingStrategies: labSignals.map(s => s.strategyName),
  };

  logger.info(
    `[LIVE] ${ticker} — Position opened | ` +
    `${direction} @ ${entryPrice.toFixed(2)} | ` +
    `Stop: ${stopPrice.toFixed(2)} | ` +
    `Target: ${targetPrice.toFixed(2)} | ` +
    `R:R: ${rrValidation.actualRR.toFixed(2)}x | ` +
    `Size: ${positionSize.shares} shares`
  );

  return [position];
}

// ── Filters ───────────────────────────────────────────────

/**
 * Confluence check: enough strategies must agree.
 *
 * @param {Signal[]} signals
 * @param {string}   ticker
 * @returns {{ passed: boolean, count: number }}
 */
function checkConfluence(signals, ticker) {
  const count = signals.length;
  const passed = count >= LIVE_CONFIG.confluenceThreshold;
  return { passed, count };
}

// ── Price Computation Helpers ─────────────────────────────

/**
 * Computes consensus entry price from multiple signals.
 * Uses the midpoint of their suggested entry zones.
 */
function computeConsensusEntry(signals, currentPrice) {
  const entryZones = signals.filter(s => s.entryZone);
  if (!entryZones.length) return currentPrice;

  const avgMin = entryZones.reduce((sum, s) => sum + s.entryZone.min, 0) / entryZones.length;
  const avgMax = entryZones.reduce((sum, s) => sum + s.entryZone.max, 0) / entryZones.length;

  return (avgMin + avgMax) / 2;
}

/**
 * Computes consensus stop price from signal suggestions.
 * Takes the most conservative stop (furthest from entry).
 */
function computeConsensusStop(signals, direction, entryPrice) {
  const stops = signals
    .filter(s => s.stopSuggestion)
    .map(s => s.stopSuggestion);

  if (!stops.length) {
    // Fallback: 2% stop
    const fallbackDistance = entryPrice * 0.02;
    return direction === 'LONG'
      ? entryPrice - fallbackDistance
      : entryPrice + fallbackDistance;
  }

  // Most conservative = furthest from entry
  if (direction === 'LONG') return Math.min(...stops);
  return Math.max(...stops);
}

/**
 * Computes a target price that achieves the minimum R:R ratio.
 */
function computeTarget(entryPrice, stopPrice, direction, minRR) {
  const stopDistance = Math.abs(entryPrice - stopPrice);
  const targetDistance = stopDistance * minRR;

  return direction === 'LONG'
    ? entryPrice + targetDistance
    : entryPrice - targetDistance;
}

module.exports = { runLive, LIVE_CONFIG };
