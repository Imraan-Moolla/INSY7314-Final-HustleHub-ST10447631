/**
 * taxService.test.js
 * ---------------------------------------------------------------------------
 * Unit tests for the SARS tax estimation service.
 *
 * Every expected value below is calculated by hand from the SARS 2027 tax
 * tables, not generated from the code under test - otherwise the tests would
 * only prove the code agrees with itself.
 *
 * Worked example (R300 000, under 65):
 *   Bracket: 245 101 - 383 100, base R44 118, marginal rate 26%
 *   Tax before rebates = 44 118 + (300 000 - 245 100) x 0.26
 *                      = 44 118 + 14 274
 *                      = 58 392
 *   Less primary rebate  = 58 392 - 17 820
 *   Estimated tax        = R40 572
 *
 * Runs under Jest or Vitest (globals enabled).
 * ---------------------------------------------------------------------------
 */

const {
  calculateTax,
  getRebateForAge,
  getThresholdForAge,
  roundToCents,
  TAX_YEAR
} = require('../taxService');

describe('calculateTax - bracket boundaries', () => {
  test('returns zero tax for zero income', () => {
    const result = calculateTax(0);
    expect(result.estimatedTax).toBe(0);
    expect(result.netIncome).toBe(0);
    expect(result.belowThreshold).toBe(true);
  });

  test('returns zero tax exactly at the under-65 threshold (R99 000)', () => {
    // 99 000 x 18% = 17 820, which is exactly the primary rebate.
    expect(calculateTax(99000).estimatedTax).toBe(0);
  });

  test('charges tax on the first Rand above the threshold', () => {
    // 99 001 x 18% = 17 820.18, less the 17 820 rebate.
    expect(calculateTax(99001).estimatedTax).toBe(0.18);
  });

  test('bracket 1 - 18% on R150 000', () => {
    // 150 000 x 0.18 = 27 000, less 17 820 rebate.
    expect(calculateTax(150000).estimatedTax).toBe(9180);
  });

  test('bracket 1 upper boundary - R245 100', () => {
    // 245 100 x 0.18 = 44 118, less 17 820 rebate.
    expect(calculateTax(245100).estimatedTax).toBe(26298);
  });

  test('bracket 2 - 26% on R300 000', () => {
    expect(calculateTax(300000).estimatedTax).toBe(40572);
  });

  test('bracket 3 - 31% on R450 000', () => {
    // 79 998 + (450 000 - 383 100) x 0.31 = 100 737, less 17 820.
    expect(calculateTax(450000).estimatedTax).toBe(82917);
  });

  test('bracket 4 - 36% on R600 000', () => {
    // 125 599 + (600 000 - 530 200) x 0.36 = 150 727, less 17 820.
    expect(calculateTax(600000).estimatedTax).toBe(132907);
  });

  test('bracket 5 - 39% on R800 000', () => {
    // 185 215 + (800 000 - 695 800) x 0.39 = 225 853, less 17 820.
    expect(calculateTax(800000).estimatedTax).toBe(208033);
  });

  test('bracket 6 - 41% on R1 000 000', () => {
    // 259 783 + (1 000 000 - 887 000) x 0.41 = 306 113, less 17 820.
    expect(calculateTax(1000000).estimatedTax).toBe(288293);
  });

  test('bracket 7 - 45% on R2 000 000', () => {
    // 666 339 + (2 000 000 - 1 878 600) x 0.45 = 720 969, less 17 820.
    expect(calculateTax(2000000).estimatedTax).toBe(703149);
  });
});

describe('calculateTax - age rebates', () => {
  test('under 65 receives only the primary rebate', () => {
    // 200 000 x 0.18 = 36 000, less 17 820.
    expect(calculateTax(200000, 40).estimatedTax).toBe(18180);
  });

  test('age 65 receives primary plus secondary rebate', () => {
    // 36 000 less (17 820 + 9 765) = 8 415.
    expect(calculateTax(200000, 70).estimatedTax).toBe(8415);
  });

  test('age 75 receives all three rebates', () => {
    // 36 000 less (17 820 + 9 765 + 3 249) = 5 166.
    expect(calculateTax(200000, 80).estimatedTax).toBe(5166);
  });

  test('zero tax at the 65-and-older threshold (R153 250)', () => {
    expect(calculateTax(153250, 70).estimatedTax).toBe(0);
  });

  test('zero tax at the 75-and-older threshold (R171 300)', () => {
    expect(calculateTax(171300, 80).estimatedTax).toBe(0);
  });

  test('defaults to the under-65 rebate when no age is supplied', () => {
    expect(calculateTax(200000).estimatedTax).toBe(calculateTax(200000, 30).estimatedTax);
  });
});

describe('calculateTax - returned breakdown', () => {
  const result = calculateTax(150000);

  test('reports the correct tax year', () => {
    expect(result.taxYear).toBe(TAX_YEAR);
  });

  test('net income equals gross less estimated tax', () => {
    expect(result.netIncome).toBe(140820);
    expect(roundToCents(result.grossIncome - result.estimatedTax)).toBe(result.netIncome);
  });

  test('reports the marginal rate of the bracket', () => {
    expect(result.marginalRate).toBe(0.18);
    expect(calculateTax(300000).marginalRate).toBe(0.26);
  });

  test('effective rate is lower than the marginal rate', () => {
    // 9 180 / 150 000 = 6.12%, well below the 18% marginal rate.
    expect(result.effectiveRate).toBe(6.12);
    expect(result.effectiveRate).toBeLessThan(result.marginalRate * 100);
  });

  test('reports the applicable tax threshold', () => {
    expect(result.taxThreshold).toBe(99000);
    expect(calculateTax(150000, 70).taxThreshold).toBe(153250);
  });

  test('rounds all monetary values to two decimals', () => {
    const odd = calculateTax(123456.789);
    expect(odd.estimatedTax).toBe(roundToCents(odd.estimatedTax));
    expect(odd.netIncome).toBe(roundToCents(odd.netIncome));
  });
});

describe('calculateTax - invalid input', () => {
  test('rejects a negative income', () => {
    expect(() => calculateTax(-1)).toThrow(TypeError);
  });

  test('rejects a non-numeric income', () => {
    expect(() => calculateTax('50000')).toThrow(TypeError);
    expect(() => calculateTax(null)).toThrow(TypeError);
    expect(() => calculateTax(undefined)).toThrow(TypeError);
  });

  test('rejects NaN and Infinity', () => {
    expect(() => calculateTax(NaN)).toThrow(TypeError);
    expect(() => calculateTax(Infinity)).toThrow(TypeError);
  });

  test('rejects a negative age', () => {
    expect(() => calculateTax(100000, -5)).toThrow(TypeError);
  });
});

describe('rebate and threshold helpers', () => {
  test('getRebateForAge stacks rebates correctly', () => {
    expect(getRebateForAge(30)).toBe(17820);
    expect(getRebateForAge(65)).toBe(27585);
    expect(getRebateForAge(75)).toBe(30834);
  });

  test('getThresholdForAge returns the right band', () => {
    expect(getThresholdForAge(30)).toBe(99000);
    expect(getThresholdForAge(64)).toBe(99000);
    expect(getThresholdForAge(65)).toBe(153250);
    expect(getThresholdForAge(74)).toBe(153250);
    expect(getThresholdForAge(75)).toBe(171300);
  });

  test('each threshold produces exactly zero tax', () => {
    // The thresholds are derived from the rebates, so this must hold.
    expect(calculateTax(getThresholdForAge(30), 30).estimatedTax).toBe(0);
    expect(calculateTax(getThresholdForAge(70), 70).estimatedTax).toBe(0);
    expect(calculateTax(getThresholdForAge(80), 80).estimatedTax).toBe(0);
  });
});