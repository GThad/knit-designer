import { fc } from "@fast-check/vitest";

// Every property-based test tries this many inputs, unless it says otherwise:
// few enough to keep the unit tests fast on every run, locally and in CI.
fc.configureGlobal({ numRuns: 50 });
