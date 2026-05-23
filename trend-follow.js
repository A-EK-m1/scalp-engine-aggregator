/**
 * S.C.A.L.P. · STRATEGY — TREND FOLLOW
 * ─────────────────────────────────────────────────────────
 * Detects established trends using moving average alignment.
 *
 * LOGIC (simplified demo — not the production edge):
 *   - Computes fast MA (20) and slow MA (50)
 *   - Signal fires when fast MA crosses above/below slow MA
 *   - Strength = distance between MAs as % of price (normalized)
 *   - Entry zone = last 2 candles' range
 *   - Stop = below recent swing low (LONG) or above swing high (SHORT)
 *
 * NOTE: This is a textbook moving average crossover — one of the most
 * documented strategies in trading literature. The real S.C.A.L.P. edge
 * is in the confluence logic and risk management, not in any single signal.
 * ─────────────────────────────────────────────────────────
 */

const { sma, swingLow, swingHigh } = require('../utils/indicators');
const { logger } = require('../utils/logger');

const TrendFollow = {
  id: 'trend_follow',
  name: 'Trend Follow (MA Cross)',
  description: 'Detects trend direction via fast/slow moving average alignment and crossover.',

  config: {
    fastPeriod: 20,
    slowPeriod: 50,
    minMaDistancePercent: 0.3,  // MA spread must exceed this to confirm trend
    swingLookback: 10,          // Candles to look back for swing points
  },

  /**
   * @param {OHLCV[]} feed
   * @returns {Promise<SignalResult>}
   */
  detect: async (feed) => {
    try {
      const closes = feed.map(c => c.close);
      const { fastPeriod, slowPeriod, minMaDistancePercent, swingLookback } = TrendFollow.config;

      // Need enough candles
      if (closes.length < slowPeriod + 1) {
        return { detected: false, reason: `Insufficient data (need ${slowPeriod + 1} candles)` };
      }

      const fastMA = sma(closes, fastPeriod);
      const slowMA = sma(closes, slowPeriod);

      const currentFast = fastMA[fastMA.length - 1];
      const currentSlow = slowMA[slowMA.length - 1];
      const prevFast = fastMA[fastMA.length - 2];
      const prevSlow = slowMA[slowMA.length - 2];

      // Detect crossover
      const bullishCross = prevFast <= prevSlow && currentFast > currentSlow;
      const bearishCross = prevFast >= prevSlow && currentFast < currentSlow;

      if (!bullishCross && !bearishCross) {
        return { detected: false, reason: 'No MA crossover detected' };
      }

      const direction = bullishCross ? 'LONG' : 'SHORT';

      // Compute signal strength from MA distance
      const maDistance = Math.abs(currentFast - currentSlow);
      const maDistancePercent = (maDistance / currentSlow) * 100;

      if (maDistancePercent < minMaDistancePercent) {
        return {
          detected: false,
          reason: `MA spread too tight (${maDistancePercent.toFixed(3)}% < ${minMaDistancePercent}%)`,
        };
      }

      // Normalize strength: 0.5 → 1.0 based on MA spread (capped at 2%)
      const strength = 0.5 + Math.min(0.5, maDistancePercent / 4);

      // Entry zone: last 2 candles
      const recentCandles = feed.slice(-2);
      const entryZone = {
        min: Math.min(...recentCandles.map(c => c.low)),
        max: Math.max(...recentCandles.map(c => c.high)),
      };

      // Stop: swing low (LONG) or swing high (SHORT)
      const recentFeed = feed.slice(-swingLookback);
      const stopSuggestion = direction === 'LONG'
        ? swingLow(recentFeed) * 0.999   // Slightly below swing low
        : swingHigh(recentFeed) * 1.001; // Slightly above swing high

      const currentPrice = closes[closes.length - 1];
      logger.debug(
        `[TREND_FOLLOW] ${direction} crossover | ` +
        `Fast MA: ${currentFast.toFixed(2)} | Slow MA: ${currentSlow.toFixed(2)} | ` +
        `Spread: ${maDistancePercent.toFixed(3)}% | Strength: ${strength.toFixed(2)}`
      );

      return {
        detected: true,
        direction,
        strength: parseFloat(strength.toFixed(3)),
        entryZone,
        stopSuggestion: parseFloat(stopSuggestion.toFixed(4)),
        reason: `${direction} MA crossover (fast: ${currentFast.toFixed(2)}, slow: ${currentSlow.toFixed(2)})`,
      };

    } catch (err) {
      logger.error(`[TREND_FOLLOW] Detection error: ${err.message}`);
      return { detected: false, reason: `Error: ${err.message}` };
    }
  },
};

module.exports = TrendFollow;
