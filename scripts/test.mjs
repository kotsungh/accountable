// `npm test`: runs every test suite (Vitest, pytest, Playwright), even when an earlier one
// fails. The unit tests fail if their coverage is under 80%.

import { endToEndSuite, runSteps, unitTestSuites } from './steps.mjs';

runSteps([...unitTestSuites, endToEndSuite]);
