/**
 * S.C.A.L.P. · RISK MODULE — STOP MANAGER
 * ─────────────────────────────────────────────────────────
 * Manages stop-loss placement and adjustment on open positions.
 *
 * V1 — STATIC STOP
 * Stop is set at entry and does not move. Protects capital.
 * Simple. Proven. But leaves profit on the table in strong trends.
 *
 * V2 — DYNAMIC STOP (trailing)
 * Stop trails the price as the position moves in our favour.
 * Locks in partial profits. Extends potential upside.
 * Requires more careful calibration — a poorly tuned trailer
 * gets stopped out prematurely on normal retracements.
 *
 * The V2 improvement was the key architectural change from
 * Cycle V1 (Jan–Mar 2026) to Cycle V2 (Apr 2026 → present).
 * ─────────────────────────────────────────────────────────
 */

const { logger } = require('../utils/logger');

// ── V1 — Static Stop ──────────────────────────────────────

/**
 * Places a static stop at entry. Does not move.
 * The simplest and most disciplined approach.
 *
 * @param {number} entryPrice
 * @param {number} stopPrice
 * @param {'LONG'|'SHORT'} direction
 * @returns {{ stopPrice: number, type: 'STATIC' }}
 */
function placeStaticStop(entryPrice, stopPrice, direction) {
  // Sanity check: stop must be on the correct side of entry
  if (direction === 'LONG' && stopPrice >= entryPrice) {
    throw new Error(`LONG stop must be below entry. Entry: ${entryPrice}, Stop: ${stopPrice}`);
  }
  if (direction === 'SHORT' && stopPrice <= entryPrice) {
    throw new Error(`SHORT stop must be above entry. Entry: ${entryPrice}, Stop: ${stopPrice}`);
  }

  logger.info(`[STOP/V1] Static stop placed at ${stopPrice.toFixed(4)} (entry: ${entryPrice.toFixed(4)})`);
  return { stopPrice, type: 'STATIC' };
}

// ── V2 — Dynamic Trailing Stop ────────────────────────────

/**
 * Updates a trailing stop based on current price.
 * The stop only moves in the direction of profit — never against it.
 *
 * Two modes:
 *   - 'percentage': trail by a % of current price (e.g. 1.5%)
 *   - 'atr': trail by a multiple of ATR (requires ATR value)
 *
 * @param {Object} params
 * @param {number} params.currentPrice  - Current market price
 * @param {number} params.currentStop   - Current active stop price
 * @param {'LONG'|'SHORT'} params.direction
 * @param {'percentage'|'atr'} params.mode
 * @param {number} params.trailValue    - % or ATR multiple depending on mode
 * @param {number} [params.atrValue]    - Required if mode === 'atr'
 * @returns {{ newStop: number, updated: boolean, reason: string }}
 */
function updateTrailingStop({ currentPrice, currentStop, direction, mode, trailValue, atrValue }) {
  const trailDistance = computeTrailDistance({ mode, trailValue, atrValue, currentPrice });

  let newStop;
  if (direction === 'LONG') {
    newStop = currentPrice - trailDistance;
    // Only move stop UP — never down
    if (newStop <= currentStop) {
      return { newStop: currentStop, updated: false, reason: 'No improvement — stop unchanged' };
    }
  } else {
    newStop = currentPrice + trailDistance;
    // Only move stop DOWN — never up
    if (newStop >= currentStop) {
      return { newStop: currentStop, updated: false, reason: 'No improvement — stop unchanged' };
    }
  }

  logger.info(
    `[STOP/V2] Trailing stop updated: ${currentStop.toFixed(4)} → ${newStop.toFixed(4)} ` +
    `(price: ${currentPrice.toFixed(4)}, trail: ${trailDistance.toFixed(4)})`
  );

  return {
    newStop: parseFloat(newStop.toFixed(4)),
    updated: true,
    reason: `Trailed ${direction === 'LONG' ? 'up' : 'down'} with price`,
  };
}

/**
 * Checks whether the current price has hit an active stop.
 *
 * @param {number} currentPrice
 * @param {number} stopPrice
 * @param {'LONG'|'SHORT'} direction
 * @returns {boolean}
 */
function isStopHit(currentPrice, stopPrice, direction) {
  if (direction === 'LONG') return currentPrice <= stopPrice;
  return currentPrice >= stopPrice;
}

// ── Helpers ──────────────────────────────────────────────

function computeTrailDistance({ mode, trailValue, atrValue, currentPrice }) {
  if (mode === 'percentage') {
    return currentPrice * (trailValue / 100);
  }

  if (mode === 'atr') {
    if (!atrValue) throw new Error('ATR value required for ATR trailing mode');
    return atrValue * trailValue;
  }

  throw new Error(`Unknown trailing mode: "${mode}". Use 'percentage' or 'atr'.`);
}

module.exports = { placeStaticStop, updateTrailingStop, isStopHit };
