import { sortEvents, groupSimultaneousEvents } from './events.js';
import { checkTravelConstraint } from './constraints.js';

/** Analyze event ordering, near-simultaneous records, and travel constraints. */
export function analyzeTimeline({ events = [], travelConstraints = [], toleranceSeconds = 0 } = {}) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  if (!Array.isArray(travelConstraints)) {
    throw new TypeError('travelConstraints must be an array');
  }

  const seen = new Set();
  for (const event of events) {
    if (!event || typeof event.id !== 'string' || event.id.trim() === '') {
      throw new TypeError('every event must have a non-empty string id');
    }
    if (seen.has(event.id)) throw new RangeError(`duplicate event id: ${event.id}`);
    seen.add(event.id);
  }

  const orderedEvents = sortEvents(events);
  const simultaneousGroups = groupSimultaneousEvents(orderedEvents, toleranceSeconds);
  const travelChecks = travelConstraints.map((constraint) =>
    checkTravelConstraint(orderedEvents, constraint)
  );

  return {
    events: orderedEvents,
    simultaneousGroups,
    travelChecks,
    summary: {
      eventCount: orderedEvents.length,
      simultaneousGroupCount: simultaneousGroups.length,
      travelConstraintCount: travelChecks.length,
      consistentTravelConstraints: travelChecks.filter((result) => result.status === 'consistent').length,
      flaggedTravelConstraints: travelChecks.filter((result) => result.status !== 'consistent').length
    }
  };
}
