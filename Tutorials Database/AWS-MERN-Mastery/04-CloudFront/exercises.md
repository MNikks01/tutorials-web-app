# Module 04: CloudFront — Exercises

## Exercise 1: Deploy React Build to S3 + CloudFront

**Objective:** Set up a complete static hosting pipeline.

**Tasks:**
1. Create an S3 bucket for your React frontend (block all public access)
2. Build a minimal React app: `npx create-react-app my-app && cd my-app && npm run build`
3. Sync the build to S3
4. Create a CloudFront distribution with OAC pointing to the bucket
5. Update the bucket policy to allow OAC access
6. Access your app via the CloudFront domain (*.cloudfront.net)

**Verification:**
```bash
# After setting up, verify your app is accessible
curl -I https://YOUR-DIST.cloudfront.net/
# Should return HTTP/2 200

# Verify S3 bucket is NOT directly accessible
curl -I https://YOUR-BUCKET.s3.amazonaws.com/index.html
# Should return 403 Access Denied
```

---

## Exercise 2: Implement SPA Routing Fix

**Tasks:**
1. Navigate directly to a React Router route (e.g., `/about`) via CloudFront
2. Observe the 403 error (S3 has no `/about` object)
3. Fix it using a CloudFront Function that rewrites URIs to `/index.html`
4. Create and publish the function, attach it to your distribution's default cache behavior as a Viewer Request trigger
5. Verify `/about` and `/users/123` both load correctly after the fix

---

## Exercise 3: Set Up Correct Cache-Control Headers

**Tasks:**
1. Deploy your React build with proper Cache-Control:
   - `index.html`: `no-cache,no-store,must-revalidate`
   - `static/js/*.js` and `static/css/*.css`: `public,max-age=31536000,immutable`
2. Inspect headers using curl:
   ```bash
   curl -I https://YOUR-DIST.cloudfront.net/index.html
   curl -I https://YOUR-DIST.cloudfront.net/static/js/main.HASH.js
   ```
3. Verify `index.html` has `Cache-Control: no-cache` and the JS file has `max-age=31536000`
4. Note the `X-Cache: Hit from cloudfront` or `Miss from cloudfront` header

---

## Exercise 4: Invalidate Cache After Deploy

**Tasks:**
1. Change a visible text in your React app (`src/App.js`)
2. Rebuild: `npm run build`
3. Re-sync to S3
4. Without invalidating, visit CloudFront — you should still see the old version
5. Invalidate only `/index.html`:
   ```bash
   aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/index.html"
   ```
6. Wait ~30 seconds, then verify the new version appears

**Question to answer:** Why don't you need to invalidate `/static/js/main.HASH.js`?

---

## Exercise 5: Add a Custom Domain with SSL

**Tasks:**
1. Request an ACM certificate in `us-east-1` for your domain
2. Validate via DNS (add the CNAME record provided by ACM)
3. Once status is "Issued", update your CloudFront distribution:
   - Add your domain as an alternate domain name (CNAME)
   - Attach the ACM certificate
4. Add a CNAME record in Route 53 (or your DNS provider) pointing your domain to the CloudFront domain
5. Test: visit `https://your-domain.com`

**Common mistake to avoid:** Requesting the ACM certificate in any region other than `us-east-1`.

---

## Exercise 6: Configure Cache Invalidation in CI/CD

Write a GitHub Actions workflow step that:
1. Runs `npm run build`
2. Syncs to S3 with correct cache headers
3. Invalidates only `index.html` in CloudFront

```yaml
# Add this to your existing deploy workflow
- name: Deploy frontend
  env:
    BUCKET: ${{ secrets.FRONTEND_BUCKET }}
    DIST_ID: ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }}
  run: |
    # Your commands here
```

---

## Exercise 7: Benchmark Cache Hit Rate

**Tasks:**
1. Enable CloudWatch metrics for your distribution (free)
2. Make 20 requests to your site
3. Check the `CacheHitRate` metric in CloudWatch
4. Identify any assets with low hit rate and investigate why
5. Check the `x-cache` header on each response type

```bash
# Loop to generate traffic
for i in {1..20}; do
  curl -s -o /dev/null -w "%{http_code} %{time_total}s\n" https://YOUR-DIST.cloudfront.net/
done
```
