const ISO_WITH_TIMEZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/i;

/**
 * Parse an ISO-8601 timestamp that includes an explicit timezone.
 * Date-only and local-time strings are rejected to avoid ambiguous evidence times.
 * @param {string} value
 * @param {string} [fieldName]
 * @returns {number} Unix epoch milliseconds
 */
export function parseTimestamp(value, fieldName = 'timestamp') {
  if (typeof value !== 'string' || !ISO_WITH_TIMEZONE.test(value)) {
    throw new TypeError(
      `${fieldName} must be an ISO-8601 date-time with an explicit timezone, e.g. 2026-12-04T22:31:09-04:00`
    );
  }

  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth) {
    throw new RangeError(`${fieldName} contains an invalid calendar date`);
  }

  const timePart = value.slice(11, 19);
  const [hour, minute, second] = timePart.split(':').map(Number);
  if (hour > 23 || minute > 59 || second > 59) {
    throw new RangeError(`${fieldName} contains an invalid clock time`);
  }

  const zone = value.slice(-6);
  if (/[+-]/.test(zone[0])) {
    const offsetHour = Number(zone.slice(1, 3));
    const offsetMinute = Number(zone.slice(4, 6));
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) {
      throw new RangeError(`${fieldName} contains an invalid timezone offset`);
    }
  }

  const epoch = Date.parse(value);
  if (!Number.isFinite(epoch)) {
    throw new RangeError(`${fieldName} is not a valid timestamp`);
  }
  return epoch;
}

/** Convert a duration in minutes into a readable label. */
export function formatDuration(minutes) {
  if (!Number.isFinite(minutes) || minutes < 0) {
    throw new RangeError('minutes must be a finite, non-negative number');
  }

  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const remainingMinutes = rounded % 60;
  if (hours === 0) return `${remainingMinutes} min`;
  if (remainingMinutes === 0) return `${hours} hr`;
  return `${hours} hr ${remainingMinutes} min`;
}
