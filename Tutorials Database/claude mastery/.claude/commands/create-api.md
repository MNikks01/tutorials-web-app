---
description: Scaffold a new REST API endpoint (route, handler, validation, types, test)
---

Create a new API endpoint: $ARGUMENTS

Expected format: `<resource> <method> <path>` (e.g., `orders POST /api/orders`).

1. Read 1-2 existing route files in this project to learn the conventions:
   router setup, handler structure, validation library (zod/joi/etc.),
   response shape, and error handling pattern.
2. Create the route registration for `$2 $3` in the appropriate router file.
3. Create the handler function for `$1`, following the existing
   layered structure (route → controller → service, if that pattern exists).
4. Add a request validation schema for the body/query/params as appropriate
   for `$2`.
5. Add or update TypeScript types/interfaces for the request and response.
6. Write a test for the new endpoint covering: success case, validation
   failure, and (if applicable) auth/permission failure.
7. Run the new test and fix any failures.
8. Summarize what was created (files touched, route signature) in 3-5 lines.
