import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTimeline,
  checkTravelConstraint,
  createEvent,
  createTravelConstraint,
  formatDuration,
  groupSimultaneousEvents,
  parseTimestamp,
  sortEvents
} from '../src/index.js';

const event = (id, occurredAt, extra = {}) => createEvent({
  id,
  title: `Event ${id}`,
  occurredAt,
  source: 'test record',
  ...extra
});

test('parseTimestamp accepts timezone-aware ISO timestamps', () => {
  assert.equal(
    parseTimestamp('2026-12-04T22:31:09-04:00'),
    Date.parse('2026-12-05T02:31:09Z')
  );
});

test('parseTimestamp rejects date-only and timezone-free values', () => {
  assert.throws(() => parseTimestamp('2026-12-04'), /explicit timezone/);
  assert.throws(() => parseTimestamp('2026-12-04T22:31:09'), /explicit timezone/);
});

test('parseTimestamp rejects impossible dates and clock values', () => {
  assert.throws(() => parseTimestamp('2026-02-30T10:00:00Z'), /invalid calendar date/);
  assert.throws(() => parseTimestamp('2026-12-04T25:00:00Z'), /invalid clock time/);
});

test('createEvent normalizes timestamp and freezes its data', () => {
  const item = event('a', '2026-12-04T22:31:09-04:00', { tags: ['cctv'] });
  assert.equal(item.occurredAt, '2026-12-05T02:31:09.000Z');
  assert.equal(Object.isFrozen(item), true);
  assert.equal(Object.isFrozen(item.tags), true);
});

test('createEvent validates required fields', () => {
  assert.throws(() => createEvent({}), /id must be/);
  assert.throws(() => createEvent({ id: 'a', title: 'A', occurredAt: '2026-12-04T10:00:00Z' }), /source must be/);
  assert.throws(() => event('a', '2026-12-04T10:00:00Z', { tags: ['ok', 4] }), /array of strings/);
});

test('sortEvents returns chronological order without mutating input', () => {
  const late = event('late', '2026-12-04T12:00:00Z');
  const early = event('early', '2026-12-04T10:00:00Z');
  const input = [late, early];
  assert.deepEqual(sortEvents(input).map((item) => item.id), ['early', 'late']);
  assert.deepEqual(input.map((item) => item.id), ['late', 'early']);
});

test('groupSimultaneousEvents groups events within tolerance', () => {
  const items = [
    event('a', '2026-12-04T10:00:00Z'),
    event('b', '2026-12-04T10:00:30Z'),
    event('c', '2026-12-04T10:03:00Z')
  ];
  const groups = groupSimultaneousEvents(items, 45);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].map((item) => item.id), ['a', 'b']);
});

test('groupSimultaneousEvents rejects negative tolerance', () => {
  assert.throws(() => groupSimultaneousEvents([], -1), /non-negative/);
});

test('createTravelConstraint validates range and IDs', () => {
  assert.throws(() => createTravelConstraint({ id: 'x', fromEventId: 'a', toEventId: 'a' }), /different events/);
  assert.throws(() => createTravelConstraint({ id: 'x', fromEventId: 'a', toEventId: 'b', minMinutes: 20, maxMinutes: 10 }), /greater than or equal/);
});

test('travel check marks a feasible interval consistent', () => {
  const items = [
    event('depart', '2026-12-04T22:00:00Z'),
    event('arrive', '2026-12-04T22:24:00Z')
  ];
  const constraint = createTravelConstraint({
    id: 'route-1', fromEventId: 'depart', toEventId: 'arrive', minMinutes: 18, maxMinutes: 30
  });
  assert.equal(checkTravelConstraint(items, constraint).status, 'consistent');
  assert.equal(checkTravelConstraint(items, constraint).elapsedMinutes, 24);
});

test('travel check flags an interval shorter than the stated minimum', () => {
  const items = [
    event('depart', '2026-12-04T22:00:00Z'),
    event('arrive', '2026-12-04T22:10:00Z')
  ];
  const constraint = createTravelConstraint({
    id: 'route-2', fromEventId: 'depart', toEventId: 'arrive', minMinutes: 18
  });
  assert.equal(checkTravelConstraint(items, constraint).status, 'too-short');
});

test('travel check flags an interval above the stated maximum', () => {
  const items = [
    event('depart', '2026-12-04T22:00:00Z'),
    event('arrive', '2026-12-04T22:40:00Z')
  ];
  const constraint = createTravelConstraint({
    id: 'route-3', fromEventId: 'depart', toEventId: 'arrive', minMinutes: 18, maxMinutes: 30
  });
  assert.equal(checkTravelConstraint(items, constraint).status, 'over-maximum');
});

test('travel check reports missing events', () => {
  const constraint = createTravelConstraint({ id: 'route-4', fromEventId: 'a', toEventId: 'b' });
  assert.equal(checkTravelConstraint([], constraint).status, 'missing-events');
});

test('travel check reports reversed event times', () => {
  const items = [
    event('later', '2026-12-04T22:20:00Z'),
    event('earlier', '2026-12-04T22:00:00Z')
  ];
  const constraint = createTravelConstraint({ id: 'route-5', fromEventId: 'later', toEventId: 'earlier' });
  assert.equal(checkTravelConstraint(items, constraint).status, 'negative-interval');
});

test('analyzeTimeline returns sorted events, groups, checks and summary', () => {
  const items = [
    event('arrive', '2026-12-04T22:24:00Z'),
    event('depart', '2026-12-04T22:00:00Z'),
    event('call', '2026-12-04T22:00:20Z')
  ];
  const route = createTravelConstraint({
    id: 'route', fromEventId: 'depart', toEventId: 'arrive', minMinutes: 18, maxMinutes: 30
  });
  const result = analyzeTimeline({ events: items, travelConstraints: [route], toleranceSeconds: 30 });
  assert.deepEqual(result.events.map((item) => item.id), ['depart', 'call', 'arrive']);
  assert.equal(result.simultaneousGroups.length, 1);
  assert.equal(result.travelChecks[0].status, 'consistent');
  assert.deepEqual(result.summary, {
    eventCount: 3,
    simultaneousGroupCount: 1,
    travelConstraintCount: 1,
    consistentTravelConstraints: 1,
    flaggedTravelConstraints: 0
  });
});

test('analyzeTimeline rejects duplicate event IDs', () => {
  const duplicate = [
    event('same', '2026-12-04T22:00:00Z'),
    event('same', '2026-12-04T22:01:00Z')
  ];
  assert.throws(() => analyzeTimeline({ events: duplicate }), /duplicate event id/);
});

test('formatDuration handles minutes and hours', () => {
  assert.equal(formatDuration(8), '8 min');
  assert.equal(formatDuration(60), '1 hr');
  assert.equal(formatDuration(84), '1 hr 24 min');
  assert.throws(() => formatDuration(-1), /non-negative/);
});
