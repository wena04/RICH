import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeSchedule, dueOccurrences, firstIndexOnOrAfter, occurrenceDate } from '../features/recurring/schedule';

describe('周期记账 schedule', () => {
  it('repeats weekly, monthly and yearly from the start', () => {
    assert.equal(occurrenceDate('2026-11-04', 'weekly', 0), '2026-11-04');
    assert.equal(occurrenceDate('2026-11-04', 'weekly', 4), '2026-12-02');
    assert.equal(occurrenceDate('2026-11-15', 'monthly', 2), '2027-01-15');
    assert.equal(occurrenceDate('2026-03-08', 'yearly', 1), '2027-03-08');
  });

  it('keeps the 31st on each month\'s last day, and Feb 29 on Feb 28', () => {
    assert.deepEqual(
      [0, 1, 2, 3].map((i) => occurrenceDate('2027-01-31', 'monthly', i)),
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'],
    );
    assert.equal(occurrenceDate('2028-01-31', 'monthly', 1), '2028-02-29'); // leap year
    assert.equal(occurrenceDate('2028-02-29', 'yearly', 1), '2029-02-28');
    assert.equal(occurrenceDate('2028-02-29', 'yearly', 4), '2032-02-29');
  });

  it('finds the first occurrence on or after a date', () => {
    assert.equal(firstIndexOnOrAfter('2026-01-15', 'monthly', '2026-01-01'), 0);
    assert.equal(firstIndexOnOrAfter('2026-01-15', 'monthly', '2026-11-15'), 10);
    assert.equal(firstIndexOnOrAfter('2026-01-15', 'monthly', '2026-11-16'), 11);
    assert.equal(firstIndexOnOrAfter('2026-11-04', 'weekly', '2026-11-24'), 3); // 11-25
    assert.equal(firstIndexOnOrAfter('2020-02-29', 'yearly', '2026-03-01'), 7);
  });

  it('lists what is due through today and where to continue, up to a cap', () => {
    assert.deepEqual(dueOccurrences('2026-09-01', 'monthly', 0, '2026-11-24'), {
      dates: ['2026-09-01', '2026-10-01', '2026-11-01'],
      nextIndex: 3,
    });
    assert.deepEqual(dueOccurrences('2026-09-01', 'monthly', 3, '2026-11-24'), { dates: [], nextIndex: 3 });
    assert.equal(dueOccurrences('2020-01-06', 'weekly', 0, '2026-11-24', 120).dates.length, 120);
  });

  it('describes the schedule', () => {
    assert.equal(describeSchedule('2026-11-25', 'weekly'), '每周三');
    assert.equal(describeSchedule('2026-11-15', 'monthly'), '每月15日');
    assert.equal(describeSchedule('2026-12-31', 'monthly'), '每月最后一天');
    assert.equal(describeSchedule('2026-03-08', 'yearly'), '每年3月8日');
  });
});
