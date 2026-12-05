import { parseTimestamp, formatDuration } from './time.js';

/** Create a validated travel-time constraint between two event IDs. */
export function createTravelConstraint({
  id,
  fromEventId,
  toEventId,
  minMinutes = 0,
  maxMinutes = null
} = {}) {
  for (const [field, value] of Object.entries({ id, fromEventId, toEventId })) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new TypeError(`${field} must be a non-empty string`);
    }
  }
  if (fromEventId === toEventId) {
    throw new RangeError('fromEventId and toEventId must be different events');
  }
  if (!Number.isFinite(minMinutes) || minMinutes < 0) {
    throw new RangeError('minMinutes must be a finite, non-negative number');
  }
  if (maxMinutes !== null && (!Number.isFinite(maxMinutes) || maxMinutes < minMinutes)) {
    throw new RangeError('maxMinutes must be null or a finite number greater than or equal to minMinutes');
  }

  return Object.freeze({
    id: id.trim(),
    fromEventId: fromEventId.trim(),
    toEventId: toEventId.trim(),
    minMinutes,
    maxMinutes
  });
}

/**
 * Compare two event times with a stated travel-time range.
 * A result describes consistency with the supplied assumptions, not proof of what happened.
 */
export function checkTravelConstraint(events, constraint) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  if (!constraint || typeof constraint !== 'object') {
    throw new TypeError('constraint must be a travel constraint object');
  }

  const byId = new Map(events.map((event) => [event.id, event]));
  const from = byId.get(constraint.fromEventId);
  const to = byId.get(constraint.toEventId);
  if (!from || !to) {
    return {
      constraintId: constraint.id,
      status: 'missing-events',
      elapsedMinutes: null,
      message: `Could not find ${!from ? constraint.fromEventId : constraint.toEventId}.`
    };
  }

  const fromMs = parseTimestamp(from.occurredAt, `event "${from.id}" occurredAt`);
  const toMs = parseTimestamp(to.occurredAt, `event "${to.id}" occurredAt`);
  const elapsedMinutes = (toMs - fromMs) / 60_000;

  if (elapsedMinutes < 0) {
    return {
      constraintId: constraint.id,
      status: 'negative-interval',
      elapsedMinutes,
      message: `The destination event is ${formatDuration(Math.abs(elapsedMinutes))} earlier than the starting event.`
    };
  }
  if (elapsedMinutes < constraint.minMinutes) {
    return {
      constraintId: constraint.id,
      status: 'too-short',
      elapsedMinutes,
      message: `${formatDuration(elapsedMinutes)} elapsed; the stated minimum is ${formatDuration(constraint.minMinutes)}.`
    };
  }
  if (constraint.maxMinutes !== null && elapsedMinutes > constraint.maxMinutes) {
    return {
      constraintId: constraint.id,
      status: 'over-maximum',
      elapsedMinutes,
      message: `${formatDuration(elapsedMinutes)} elapsed; the stated maximum is ${formatDuration(constraint.maxMinutes)}.`
    };
  }

  return {
    constraintId: constraint.id,
    status: 'consistent',
    elapsedMinutes,
    message: `${formatDuration(elapsedMinutes)} elapsed, within the stated travel-time range.`
  };
}
