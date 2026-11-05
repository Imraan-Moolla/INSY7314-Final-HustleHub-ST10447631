/**
 * taxYear.test.js
 * ---------------------------------------------------------------------------
 * Unit tests for the South African tax year helper.
 *
 * The tax year runs 1 March to the end of February, so the interesting cases
 * are the two days either side of 1 March, and February in a leap year.
 * ---------------------------------------------------------------------------
 */

const { getTaxYearPeriod } = require('../taxYear');

const iso = (d) => d.toISOString();

describe('getTaxYearPeriod - which year a date belongs to', () => {
  test('a date in March opens a new tax year', () => {
    const period = getTaxYearPeriod(new Date('2026-03-01T00:00:00Z'));
    expect(period.label).toBe('2026/2027');
  });

  test('a date in mid-year sits in the tax year that opened in March', () => {
    expect(getTaxYearPeriod(new Date('2026-11-05T12:00:00Z')).label).toBe('2026/2027');
  });

  test('a date in December still belongs to the March tax year', () => {
    // The calendar year rolls over but the tax year does not.
    expect(getTaxYearPeriod(new Date('2026-12-31T23:59:59Z')).label).toBe('2026/2027');
  });

  test('January belongs to the tax year that opened the previous March', () => {
    expect(getTaxYearPeriod(new Date('2027-01-15T00:00:00Z')).label).toBe('2026/2027');
  });

  test('the last day of February closes the tax year', () => {
    expect(getTaxYearPeriod(new Date('2027-02-28T23:59:59Z')).label).toBe('2026/2027');
  });

  test('the next 1 March starts the following tax year', () => {
    expect(getTaxYearPeriod(new Date('2027-03-01T00:00:00Z')).label).toBe('2027/2028');
  });

  test('29 February in a leap year still closes the tax year', () => {
    // 2028 is a leap year, so 2027/2028 ends on 29 February 2028.
    expect(getTaxYearPeriod(new Date('2028-02-29T12:00:00Z')).label).toBe('2027/2028');
  });
});

describe('getTaxYearPeriod - the returned boundaries', () => {
  const period = getTaxYearPeriod(new Date('2026-11-05T12:00:00Z'));

  test('starts at midnight on 1 March', () => {
    expect(iso(period.start)).toBe('2026-03-01T00:00:00.000Z');
  });

  test('ends at midnight on the following 1 March', () => {
    expect(iso(period.end)).toBe('2027-03-01T00:00:00.000Z');
  });

  test('the end is exclusive, so the two periods do not overlap', () => {
    const next = getTaxYearPeriod(new Date('2027-06-01T00:00:00Z'));
    expect(iso(period.end)).toBe(iso(next.start));
  });

  test('a transaction at exactly the end boundary falls in the next year', () => {
    const boundary = new Date('2027-03-01T00:00:00Z');
    // $lt end means the boundary is excluded from the old year...
    expect(boundary.getTime() < period.end.getTime()).toBe(false);
    // ...and $gte start means it is included in the new one.
    expect(getTaxYearPeriod(boundary).label).toBe('2027/2028');
  });
});

describe('getTaxYearPeriod - defaults and invalid input', () => {
  test('defaults to the current date when no argument is given', () => {
    expect(getTaxYearPeriod().label).toMatch(/^\d{4}\/\d{4}$/);
  });

  test('rejects anything that is not a Date', () => {
    expect(() => getTaxYearPeriod('2026-03-01')).toThrow(TypeError);
    expect(() => getTaxYearPeriod(1234567890)).toThrow(TypeError);
    expect(() => getTaxYearPeriod(null)).toThrow(TypeError);
  });

  test('rejects an invalid Date', () => {
    expect(() => getTaxYearPeriod(new Date('not a date'))).toThrow(TypeError);
  });
});