---
description: End-to-end feature scaffold spanning frontend + backend + tests
---

Implement the following feature end-to-end: $ARGUMENTS

1. Enter Plan Mode (or produce a short written plan if Plan Mode isn't
   available) covering: what changes on the backend, what changes on the
   frontend, what data model changes (if any) are needed, and what could go
   wrong.
2. Once the plan is confirmed (or if no confirmation step is configured,
   proceed with the plan as the working outline):
   a. Implement the backend endpoint(s)/service logic, following existing
      conventions (read 1-2 similar files first).
   b. Implement the frontend component/hook(s) that use the new
      endpoint(s), following the `react-expert`/`nextjs-expert` skill
      conventions if present.
   c. Write tests for both backend and frontend changes.
3. If this introduces a new convention (new pattern, new shared util, new
   directory), add a short note to CLAUDE.md describing it so future work
   follows the same pattern.
4. Run the full test suite for affected areas and fix failures.
5. Summarize: what was built, files touched, and any follow-ups not done
   (e.g., "no e2e test added — recommend one for the checkout flow").
