# Module 14 — Real Projects: Exercises

## Exercise 1: Blog Platform — Add Tag-Based Filtering

The blog platform currently supports pagination but not tag filtering. Add:

1. A `GET /api/posts?tag=aws` endpoint that filters posts by tag
2. The MongoDB query should use the existing `tags` array field
3. Add a tag filter UI component in React that shows available tags
4. Clicking a tag re-fetches posts filtered by that tag

**Hint:** Use `{ tags: { $in: [tag] } }` in the Mongoose query, and React Query's `queryKey: ['posts', { tag }]` to auto-refetch when the tag changes.

---

## Exercise 2: E-Commerce — Add Product Search

Add search to the products API:

1. `GET /api/products?search=laptop` — ILIKE search on `name` and `description`
2. `GET /api/products?minPrice=100&maxPrice=500` — price range filter
3. `GET /api/products?sort=price_asc` — sorting (price_asc, price_desc, newest)
4. Add pagination (page + limit) combining with the above filters

**Requirement:** All filters must be combinable: `?search=laptop&minPrice=500&sort=price_asc&page=2`

**Hint:** Build the WHERE clause dynamically with a params array. Keep track of the `$N` parameter index.

---

## Exercise 3: Chat — Add Typing Indicators

The chat app has the Socket.io infrastructure. Add typing indicators:

1. Frontend: when user types, emit `typing:start` with roomId
2. Frontend: after 3 seconds of no typing, emit `typing:stop`
3. Backend: broadcast `user:typing` / `user:stopped-typing` to room (except sender)
4. Frontend: show "Alice and Bob are typing..." based on received events
5. Handle edge case: if user disconnects while typing, remove them from typing list

**Bonus:** Make the typing indicator use a debounce hook instead of setTimeout — implement `useDebounce(value, delay)`.

---

## Exercise 4: File Sharing — Add File Type Validation

Currently, the file sharing app accepts any file type. Add:

1. Backend: validate `fileType` against an allowlist (`image/*`, `application/pdf`, `text/*`)
2. Return a specific 400 error for disallowed file types: `{ error: "File type not allowed", allowedTypes: ["image/*", "application/pdf"] }`
3. Validate `fileSize` (max 100MB for free users, 1GB for premium — check Cognito group)
4. Frontend: show the allowed file types in the upload UI and validate before calling the API

---

## Exercise 5: Multi-Tenant SaaS — Add Member Invitation Email

When a new member is invited (POST /api/members/invite):

1. After creating the Cognito user, send a welcome email using SES
2. The email should contain:
   - The tenant name
   - A login link to the app
   - The temporary password (Cognito sends this by default, but let's customize it)
3. Use `ses:SendEmail` instead of Cognito's default message
4. Store the SES `ARN` in the app's IAM role policy

**Consider:** What happens if the SES email fails? Should the member be created in Cognito anyway? What's the rollback strategy?

---

## Exercise 6: All Projects — Add Request ID Correlation

Implement end-to-end request tracing across all 5 projects:

1. Assign a `requestId` to every incoming request (use `x-request-id` header if present, otherwise generate UUID)
2. Include `requestId` in every log line
3. Include `requestId` in every error response body (so users can report it to support)
4. Pass `x-request-id` header in all outbound HTTP calls (to external APIs)
5. In React: capture the `requestId` from error responses and display it to users

**Why it matters:** When a user reports "I got an error at 2:47 PM", you can search CloudWatch Logs by `requestId` and find every log line for that exact request chain.

---

## Exercise 7: Build a 6th Project (Your Choice)

Using what you've learned, build a new project from scratch. Ideas:

**Option A: URL Shortener**
- POST /links → create short code → store in DynamoDB (hash key = short code)
- GET /:code → 301 redirect to original URL
- Analytics: increment click counter (DynamoDB atomic update)
- Expiry: TTL on DynamoDB items
- React: link dashboard with click stats

**Option B: Task/Project Manager**
- Multi-user: tasks belong to projects, projects belong to users
- PostgreSQL: projects + tasks + assignees
- Cognito: auth, assignee lookup
- Real-time: Socket.io for live task updates (like Project 03 + Project 02 combined)

**Option C: Media Gallery**
- Upload images/videos to S3 (presigned, like Project 04)
- Generate thumbnails with Lambda triggered by S3 event
- Store metadata in DynamoDB
- CloudFront for delivery
- React: masonry grid with lazy loading
