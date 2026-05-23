/**
 * S.C.A.L.P. · STRATEGY INTERFACE CONTRACT
 * ─────────────────────────────────────────────────────────
 * Every strategy module registered with the LAB must implement
 * this interface. This contract is what allows the LAB engine
 * to run any strategy without knowing anything about its internals.
 *
 * ARCHITECTURAL GUARANTEE:
 * Adding a new strategy = creating a new file that implements this interface.
 * Zero changes to lab.js or live.js.
 *
 * HOW TO CREATE A STRATEGY:
 *   1. Copy this file → strategies/your-strategy.js
 *   2. Fill in id, name, description
 *   3. Implement the detect() function
 *   4. Register it in demo.js
 * ─────────────────────────────────────────────────────────
 */

/**
 * @typedef {Object} OHLCV
 * @property {string} timestamp
 * @property {number} open
 * @property {number} high
 * @property {number} low
 * @property {number} close
 * @property {number} volume
 */

/**
 * @typedef {Object} SignalResult
 * @property {boolean}           detected       - Was a signal found?
 * @property {'LONG'|'SHORT'}    direction       - Signal direction (if detected)
 * @property {number}            strength        - Signal confidence 0.0 → 1.0
 * @property {{ min, max }}      entryZone       - Suggested entry price range
 * @property {number}            stopSuggestion  - Suggested stop price
 * @property {string}            [reason]        - Human-readable explanation
 */

/**
 * Strategy interface — implement all fields below.
 *
 * @type {{
 *   id: string,
 *   name: string,
 *   description: string,
 *   detect: (feed: OHLCV[]) => Promise<SignalResult>
 * }}
 */
const StrategyInterface = {
  /**
   * Unique identifier. Used in logs and signal metadata.
   * Snake_case, no spaces.
   */
  id: 'strategy_id',

  /**
   * Human-readable strategy name.
   */
  name: 'Strategy Name',

  /**
   * What this strategy detects and why.
   */
  description: 'Describe what market condition this strategy identifies.',

  /**
   * Core detection function.
   * Receives the full OHLCV feed and returns a SignalResult.
   *
   * RULES:
   * - Must always return a SignalResult (detected: false if no signal)
   * - Must never throw — handle errors internally and return detected: false
   * - Must be stateless — results depend only on the feed, not on past calls
   * - Must be isolated — never imports from other strategies
   *
   * @param {OHLCV[]} feed - Full OHLCV candle history (newest last)
   * @returns {Promise<SignalResult>}
   */
  detect: async (feed) => {
    throw new Error('detect() not implemented — this is the interface definition');
  },
};

module.exports = { StrategyInterface };
