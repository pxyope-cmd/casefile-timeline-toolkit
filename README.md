# Casefile Timeline Toolkit

A small, dependency-free JavaScript library for checking timestamped evidence records and testing whether a timeline is consistent with stated travel-time assumptions.

The toolkit is intentionally conservative: it flags records that conflict with the assumptions you provide. It does **not** determine whether a witness is truthful, prove that an event occurred, or infer facts that are not in the data.

## Features

- Require timezone-aware ISO-8601 timestamps to reduce ambiguity.
- Normalize timestamps to UTC for consistent comparison.
- Create and chronologically sort evidence events.
- Group records that occur within a configurable time tolerance.
- Check elapsed time between two events against a minimum and optional maximum travel-time range.
- Produce a structured timeline report with a summary.
- No runtime dependencies; uses the built-in Node.js test runner.

## Requirements

- Node.js 20 or newer

## Install

Clone the repository and run the test suite:

```bash
git clone https://github.com/YOUR-USERNAME/casefile-timeline-toolkit.git
cd casefile-timeline-toolkit
npm test
```

The package is not published to npm by this starter repository. Import it directly from the source while developing:

```js
import {
  analyzeTimeline,
  createEvent,
  createTravelConstraint
} from './src/index.js';
```

## Example

```js
import {
  analyzeTimeline,
  createEvent,
  createTravelConstraint
} from './src/index.js';

const events = [
  createEvent({
    id: 'depot-departure',
    title: 'Vehicle leaves depot',
    occurredAt: '2026-12-04T22:31:09-04:00',
    source: 'Gate camera 02'
  }),
  createEvent({
    id: 'motel-arrival',
    title: 'Vehicle reaches motel',
    occurredAt: '2026-12-04T22:55:46-04:00',
    source: 'Motel exterior camera'
  })
];

const travel = createTravelConstraint({
  id: 'depot-to-motel',
  fromEventId: 'depot-departure',
  toEventId: 'motel-arrival',
  minMinutes: 20,
  maxMinutes: 35
});

const report = analyzeTimeline({
  events,
  travelConstraints: [travel],
  toleranceSeconds: 30
});

console.log(report.travelChecks[0]);
// {
//   constraintId: 'depot-to-motel',
//   status: 'consistent',
//   elapsedMinutes: 24.616..., 
//   message: '25 min elapsed, within the stated travel-time range.'
// }
```

## Timestamp rules

Every `occurredAt` value must include an explicit timezone, either `Z` or an offset such as `-04:00`. Date-only values and local times without an offset are rejected. Events are normalized to UTC internally.

## API

### `createEvent(input)`

Creates a frozen event object.

Required fields:

- `id`: stable unique identifier
- `title`: short event description
- `occurredAt`: timezone-aware ISO-8601 date-time
- `source`: source or provenance label

Optional fields: `note` (string) and `tags` (array of strings).

### `createTravelConstraint(input)`

Creates a travel-time constraint between two event IDs. `minMinutes` defaults to `0`; `maxMinutes` defaults to `null` (no upper bound).

### `analyzeTimeline({ events, travelConstraints, toleranceSeconds })`

Returns chronologically sorted events, near-simultaneous groups, travel checks, and a summary. The default tolerance is zero seconds.

Travel-check statuses:

| Status | Meaning |
|---|---|
| `consistent` | Elapsed time falls within the supplied range |
| `too-short` | Elapsed time is below the supplied minimum |
| `over-maximum` | Elapsed time exceeds the supplied maximum |
| `negative-interval` | The destination timestamp precedes the starting timestamp |
| `missing-events` | One or both referenced event IDs are absent |

A flagged result means the supplied records and assumptions need review. It is not, by itself, proof of wrongdoing or proof that a record is false.

### Other exports

- `parseTimestamp(value, fieldName?)`
- `formatDuration(minutes)`
- `sortEvents(events)`
- `groupSimultaneousEvents(events, toleranceSeconds?)`
- `checkTravelConstraint(events, constraint)`

## Development

```bash
npm test
```

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. All contributions should include tests for changed behavior.

## Project status

This is an initial, independently developed starter implementation. Its presence in a public repository does not imply existing adoption, downstream dependents, or prior contribution history. Please report bugs with a minimal reproducible example.

## License

MIT. See [LICENSE](LICENSE).
