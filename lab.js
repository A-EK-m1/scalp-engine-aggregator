/**
 * S.C.A.L.P. · LAB ENGINE
 * ─────────────────────────────────────────────────────────
 * The radar. The market thermometer.
 *
 * The LAB runs all registered strategies against the price feed
 * simultaneously, with zero capital constraints and zero confluence
 * requirements. Every detected signal is captured.
 *
 * PURPOSE:
 * The LAB tells you two things:
 *   1. Is the market currently generating opportunities at all?
 *   2. Which strategies are active, and with what strength?
 *
 * It does NOT decide whether to act. That is LIVE's job.
 *
 * DESIGN PRINCIPLE:
 * The LAB is intentionally permissive. A signal in the LAB means
 * "this pattern exists in the market." It says nothing about whether
 * executing on it makes sense under current risk conditions.
 * ─────────────────────────────────────────────────────────
 */

const { logger } = require('../utils/logger');

/**
 * Runs all registered strategies against a price feed snapshot.
 * Returns all detected signals, unfiltered.
 *
 * @param {Object[]} feed       - Array of OHLCV candles
 * @param {Object[]} strategies - Array of strategy modules
 * @param {string}   ticker     - Asset identifier
 * @returns {Signal[]}          - All detected signals (unfiltered)
 */
async function runLab(feed, strategies, ticker) {
  logger.info(`[LAB] Running ${strategies.length} strategies on ${ticker}`);

  const signals = [];

  for (const strategy of strategies) {
    try {
      // Each strategy is isolated — a crash in one never affects others
      const result = await strategy.detect(feed);

      if (result.detected) {
        const signal = {
          ticker,
          strategyId: strategy.id,
          strategyName: strategy.name,
          direction: result.direction,     // 'LONG' | 'SHORT'
          strength: result.strength,       // 0.0 → 1.0
          entryZone: result.entryZone,     // { min, max }
          stopSuggestion: result.stopSuggestion,
          timestamp: new Date().toISOString(),
          environment: 'LAB',
        };

        signals.push(signal);
        logger.info(`[LAB] ${ticker} — Signal: ${strategy.name} (strength: ${result.strength.toFixed(2)})`);
      } else {
        logger.debug(`[LAB] ${ticker} — No signal from ${strategy.name}`);
      }
    } catch (err) {
      // Isolated failure — log and continue
      logger.error(`[LAB] Strategy ${strategy.name} failed on ${ticker}: ${err.message}`);
    }
  }

  // Compute the Market Edge Index for this ticker
  const edgeIndex = computeMarketEdgeIndex(signals, strategies.length);
  logger.info(`[LAB] ${ticker} — Market Edge Index: ${edgeIndex.toFixed(2)} (${signals.length}/${strategies.length} strategies active)`);

  return { signals, edgeIndex };
}

/**
 * Market Edge Index — overall condition scoring for a ticker.
 *
 * A composite score between 0 and 1 that answers:
 * "How favorable are current conditions for this asset?"
 *
 * Formula:
 *   - Signal density: how many strategies fired (out of total)
 *   - Signal strength: average strength of fired signals
 *   - Direction alignment: are signals pointing the same way?
 *
 * A high MEI doesn't mean "trade now" — it means "conditions exist."
 * The LIVE environment decides whether to act.
 *
 * @param {Signal[]} signals       - Signals detected by the LAB
 * @param {number}   totalStrategies - Total registered strategies
 * @returns {number} Score between 0 and 1
 */
function computeMarketEdgeIndex(signals, totalStrategies) {
  if (signals.length === 0) return 0;

  // Component 1: Signal density (0 → 1)
  const density = signals.length / totalStrategies;

  // Component 2: Average signal strength (0 → 1)
  const avgStrength = signals.reduce((sum, s) => sum + s.strength, 0) / signals.length;

  // Component 3: Direction alignment (0 → 1)
  const longCount = signals.filter(s => s.direction === 'LONG').length;
  const shortCount = signals.filter(s => s.direction === 'SHORT').length;
  const dominantCount = Math.max(longCount, shortCount);
  const alignment = dominantCount / signals.length;

  // Weighted composite
  const mei = (density * 0.3) + (avgStrength * 0.4) + (alignment * 0.3);

  return Math.min(1, Math.max(0, mei));
}

/**
 * Determines the dominant direction from a set of signals.
 * Returns null if signals are split or there are none.
 *
 * @param {Signal[]} signals
 * @returns {'LONG' | 'SHORT' | null}
 */
function getDominantDirection(signals) {
  if (!signals.length) return null;

  const longCount = signals.filter(s => s.direction === 'LONG').length;
  const shortCount = signals.filter(s => s.direction === 'SHORT').length;

  if (longCount === shortCount) return null;
  return longCount > shortCount ? 'LONG' : 'SHORT';
}

module.exports = { runLab, computeMarketEdgeIndex, getDominantDirection };
