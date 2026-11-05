/**
 * taxService.js
 * ---------------------------------------------------------------------------
 * Estimates South African personal income tax for a freelancer's annual
 * earnings, using the SARS tax tables for the 2027 tax year
 * (1 March 2026 - 28 February 2027).
 *
 * This module is deliberately pure: it has no database access, no Express
 * dependency and no knowledge of HustleHub+. It takes a number in and returns
 * a number out, which makes it trivial to unit test and safe to reuse.
 *
 * HOW SARS INCOME TAX WORKS
 * -------------------------
 * South Africa uses a progressive bracket system. For a given annual taxable
 * income you:
 *   1. Find the bracket the income falls into.
 *   2. Take that bracket's base amount (the total tax owed on all income in
 *      the brackets below it).
 *   3. Add the bracket's marginal rate applied to the portion of income above
 *      the bracket's lower boundary.
 *   4. Subtract the rebates the taxpayer qualifies for (everyone gets the
 *      primary rebate; over-65s and over-75s get more).
 *   5. Floor the result at zero - a rebate larger than the tax owed does not
 *      produce a refund, it simply means no tax is payable.
 *
 * The tax threshold (R99 000 for under-65s) is not a separate rule. It falls
 * out of the maths: R99 000 x 18% = R17 820, which is exactly the primary
 * rebate. Anyone earning below it computes to zero.
 *
 * Source: SARS, "Rates of Tax for Individuals"
 * https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/
 * ---------------------------------------------------------------------------
 */

const TAX_YEAR = '2026/2027';

/**
 * SARS brackets for the 2027 tax year.
 *
 *   lowerBound  - income above this amount is taxed at `rate`
 *   upperBound  - top of the bracket (Infinity for the final bracket)
 *   baseAmount  - cumulative tax owed on all income up to `lowerBound`
 *   rate        - marginal rate applied to income above `lowerBound`
 */
const TAX_BRACKETS = [
  { lowerBound: 0,         upperBound: 245100,    baseAmount: 0,      rate: 0.18 },
  { lowerBound: 245100,    upperBound: 383100,    baseAmount: 44118,  rate: 0.26 },
  { lowerBound: 383100,    upperBound: 530200,    baseAmount: 79998,  rate: 0.31 },
  { lowerBound: 530200,    upperBound: 695800,    baseAmount: 125599, rate: 0.36 },
  { lowerBound: 695800,    upperBound: 887000,    baseAmount: 185215, rate: 0.39 },
  { lowerBound: 887000,    upperBound: 1878600,   baseAmount: 259783, rate: 0.41 },
  { lowerBound: 1878600,   upperBound: Infinity,  baseAmount: 666339, rate: 0.45 }
];

/** Age-based rebates for the 2027 tax year. Rebates are cumulative. */
const REBATES = {
  primary: 17820,   // everyone
  secondary: 9765,  // additional, age 65 and older
  tertiary: 3249    // additional, age 75 and older
};

/** Income below these amounts attracts no tax. Derived from the rebates. */
const TAX_THRESHOLDS = {
  under65: 99000,
  age65to74: 153250,
  age75plus: 171300
};

/**
 * Rounds a monetary value to two decimal places.
 *
 * Floating point arithmetic cannot represent all decimals exactly, so
 * 0.1 + 0.2 evaluates to 0.30000000000000004. Multiplying up, rounding and
 * dividing back down keeps currency values clean before they reach the API
 * response or the UI.
 *
 * @param {number} value
 * @returns {number} the value rounded to 2 decimals
 */
function roundToCents(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Returns the total rebate a taxpayer of a given age qualifies for.
 * Rebates stack: a 76-year-old receives primary + secondary + tertiary.
 *
 * @param {number} age - the taxpayer's age in years
 * @returns {number} total rebate in Rands
 */
function getRebateForAge(age) {
  let rebate = REBATES.primary;
  if (age >= 65) rebate += REBATES.secondary;
  if (age >= 75) rebate += REBATES.tertiary;
  return rebate;
}

/**
 * Returns the tax threshold for a given age - the income below which no tax
 * is payable. Useful for messaging in the UI ("you are below the threshold").
 *
 * @param {number} age
 * @returns {number} threshold in Rands
 */
function getThresholdForAge(age) {
  if (age >= 75) return TAX_THRESHOLDS.age75plus;
  if (age >= 65) return TAX_THRESHOLDS.age65to74;
  return TAX_THRESHOLDS.under65;
}

/**
 * Finds the SARS bracket that a given annual income falls into.
 *
 * A bracket matches when the income is greater than its lower bound and less
 * than or equal to its upper bound. The first bracket also catches an income
 * of exactly zero.
 *
 * @param {number} annualIncome
 * @returns {object} the matching bracket
 */
function findBracket(annualIncome) {
  return TAX_BRACKETS.find(
    (bracket) => annualIncome > bracket.lowerBound && annualIncome <= bracket.upperBound
  ) || TAX_BRACKETS[0];
}

/**
 * Estimates annual income tax for a freelancer.
 *
 * This is an ESTIMATE for planning purposes. It applies the standard SARS
 * bracket table and age rebates to gross platform earnings. It deliberately
 * does not account for business expense deductions, retirement annuity
 * contributions, medical aid credits, or any other income the freelancer
 * earns outside HustleHub+ - all of which would reduce the real liability.
 *
 * @param {number} annualIncome - gross annual earnings in Rands
 * @param {number} [age=30]     - taxpayer age, used to select rebates
 * @returns {{
 *   taxYear: string,
 *   grossIncome: number,
 *   taxableIncome: number,
 *   marginalRate: number,
 *   taxBeforeRebates: number,
 *   rebate: number,
 *   estimatedTax: number,
 *   netIncome: number,
 *   effectiveRate: number,
 *   taxThreshold: number,
 *   belowThreshold: boolean
 * }}
 * @throws {TypeError} if annualIncome is not a finite, non-negative number
 */
function calculateTax(annualIncome, age = 30) {
  if (typeof annualIncome !== 'number' || !Number.isFinite(annualIncome)) {
    throw new TypeError('annualIncome must be a finite number');
  }
  if (annualIncome < 0) {
    throw new TypeError('annualIncome cannot be negative');
  }
  if (typeof age !== 'number' || !Number.isFinite(age) || age < 0) {
    throw new TypeError('age must be a non-negative finite number');
  }

  const bracket = findBracket(annualIncome);

  // Step 1 + 2: base amount for the bracket, plus the marginal rate applied
  // to the slice of income sitting above the bracket's lower boundary.
  const incomeAboveBound = Math.max(0, annualIncome - bracket.lowerBound);
  const taxBeforeRebates = bracket.baseAmount + incomeAboveBound * bracket.rate;

  // Step 3: subtract rebates, floored at zero.
  const rebate = getRebateForAge(age);
  const estimatedTax = Math.max(0, taxBeforeRebates - rebate);

  const netIncome = annualIncome - estimatedTax;
  const threshold = getThresholdForAge(age);

  return {
    taxYear: TAX_YEAR,
    grossIncome: roundToCents(annualIncome),
    taxableIncome: roundToCents(annualIncome),
    marginalRate: bracket.rate,
    taxBeforeRebates: roundToCents(taxBeforeRebates),
    rebate: roundToCents(rebate),
    estimatedTax: roundToCents(estimatedTax),
    netIncome: roundToCents(netIncome),
    // Effective rate is the share of gross income actually paid in tax, which
    // is always lower than the marginal rate under a progressive system.
    effectiveRate: annualIncome > 0 ? roundToCents((estimatedTax / annualIncome) * 100) : 0,
    taxThreshold: threshold,
    belowThreshold: estimatedTax === 0
  };
}

module.exports = {
  calculateTax,
  getRebateForAge,
  getThresholdForAge,
  findBracket,
  roundToCents,
  TAX_YEAR,
  TAX_BRACKETS,
  REBATES,
  TAX_THRESHOLDS
};