/**
 * taxYear.js
 * ---------------------------------------------------------------------------
 * Stateless helper for South African tax year boundaries.
 *
 * The SA tax year for individuals runs 1 March to the end of February, not
 * January to December. A transaction dated 15 February 2027 belongs to the
 * 2026/2027 tax year; one dated 2 March 2027 opens the 2027/2028 year.
 *
 * Lives in utils/ rather than services/ because it holds no business rules
 * and touches nothing - it turns a date into a date range. Keeping it here
 * means it can be unit tested without loading Mongoose or any model.
 * ---------------------------------------------------------------------------
 */

/**
 * Works out which South African tax year a given date falls in.
 *
 * All dates are handled in UTC so the boundary does not shift with the
 * server's local timezone.
 *
 * @param {Date} [reference=new Date()] - any date inside the wanted tax year
 * @returns {{ start: Date, end: Date, label: string }}
 *          start is inclusive; end is exclusive (midnight on 1 March next year)
 * @throws {TypeError} if reference is not a valid Date
 */
function getTaxYearPeriod(reference = new Date()) {
  if (!(reference instanceof Date) || Number.isNaN(reference.getTime())) {
    throw new TypeError('reference must be a valid Date');
  }

  const year = reference.getUTCFullYear();
  const month = reference.getUTCMonth(); // 0 = January, 2 = March

  // Before March we are still inside the tax year that opened last March.
  const startYear = month >= 2 ? year : year - 1;

  return {
    start: new Date(Date.UTC(startYear, 2, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(startYear + 1, 2, 1, 0, 0, 0, 0)),
    label: `${startYear}/${startYear + 1}`,
  };
}

module.exports = { getTaxYearPeriod };