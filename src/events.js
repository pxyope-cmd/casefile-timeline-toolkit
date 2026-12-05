import { parseTimestamp } from './time.js';

/** Create a validated, normalized timeline event. */
export function createEvent({ id, title, occurredAt, source, note = '', tags = [] } = {}) {
  if (typeof id !== 'string' || id.trim() === '') {
    throw new TypeError('event id must be a non-empty string');
  }
  if (typeof title !== 'string' || title.trim() === '') {
    throw new TypeError(`event "${id}" title must be a non-empty string`);
  }
  if (typeof source !== 'string' || source.trim() === '') {
    throw new TypeError(`event "${id}" source must be a non-empty string`);
  }
  if (typeof note !== 'string') {
    throw new TypeError(`event "${id}" note must be a string`);
  }
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new TypeError(`event "${id}" tags must be an array of strings`);
  }

  const epoch = parseTimestamp(occurredAt, `event "${id}" occurredAt`);
  return Object.freeze({
    id: id.trim(),
    title: title.trim(),
    occurredAt: new Date(epoch).toISOString(),
    source: source.trim(),
    note,
    tags: Object.freeze([...tags])
  });
}

/** Return a new array ordered from earliest to latest event. */
export function sortEvents(events) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  return [...events].sort(
    (a, b) => parseTimestamp(a.occurredAt, `event "${a.id}" occurredAt`) -
      parseTimestamp(b.occurredAt, `event "${b.id}" occurredAt`)
  );
}

/** Group events whose timestamps fall within the supplied tolerance. */
export function groupSimultaneousEvents(events, toleranceSeconds = 0) {
  if (!Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) {
    throw new RangeError('toleranceSeconds must be a finite, non-negative number');
  }

  const sorted = sortEvents(events);
  const groups = [];
  let current = [];
  let groupStart = null;
  const toleranceMs = toleranceSeconds * 1000;

  for (const event of sorted) {
    const epoch = parseTimestamp(event.occurredAt, `event "${event.id}" occurredAt`);
    if (current.length === 0 || epoch - groupStart <= toleranceMs) {
      if (current.length === 0) groupStart = epoch;
      current.push(event);
    } else {
      if (current.length > 1) groups.push(current);
      current = [event];
      groupStart = epoch;
    }
  }
  if (current.length > 1) groups.push(current);
  return groups;
}
