# Module 03: Interview Questions — S3 & File Uploads

### Q1: What is a presigned URL and why is it preferred over server-side uploads?

**Answer:** A presigned URL is a time-limited, cryptographically signed URL that grants temporary permission to perform a specific S3 operation (upload or download) without needing AWS credentials. It's preferred for uploads because: the file goes directly from the browser to S3 (bypassing your server entirely), saving bandwidth cost and reducing server load. Your server only generates the URL (~1ms) — it never handles the file bytes. The URL contains an expiry time and a signature that prevents tampering. If a presigned URL is leaked, it only grants access to one specific object for a limited time.

### Q2: How does S3's "11 nines" durability work?

**Answer:** 99.999999999% durability (11 nines) means that if you stored 10 million objects, you'd statistically lose one every 10,000 years. AWS achieves this by automatically storing each object across multiple devices in at least 3 Availability Zones. If a disk fails, AWS automatically re-replicates data. This is durability (protection against data loss), not availability — S3 Standard also offers 99.99% availability (downtime < 52 minutes/year).

### Q3: What is S3 Object Versioning and when should you use it?

**Answer:** Versioning keeps all versions of an object. When you overwrite or delete an object, the old version is preserved with a version ID. Deletes add a "delete marker" rather than permanently removing data. Use versioning for: user-uploaded content that should be recoverable, compliance requirements (audit trail), configuration files that might need rollback. Cons: storage costs multiply — use lifecycle rules to expire old versions after 30-90 days.

### Q4: Explain S3 storage classes and when you'd use each for a MERN app.

**Answer:** Standard — for frequently accessed data like active user profile images ($0.023/GB). Standard-IA — for user uploads accessed rarely, like old documents ($0.0125/GB, with retrieval fee). Glacier Instant — old archives that might occasionally need instant retrieval ($0.004/GB). Glacier — long-term data like exported reports that rarely need access ($0.0036/GB). Use lifecycle rules to automatically move data between classes. Key insight: never manually manage storage classes; define rules based on object age.

### Q5: A user reports their uploaded profile image is accessible to other users' presigned URLs. What went wrong?

**Answer:** This is a S3 key collision bug. If the key naming scheme uses predictable patterns like `profile-images/{userId}.jpg`, a user who knows another's userId could construct a presigned URL for that key. Fix: include a random UUID or cryptographic hash in the key — `profile-images/{userId}/{uuid}.jpg`. Also ensure presigned download URLs require authentication (your API verifies the requesting user owns the object before generating the URL).

### Q6: What is CORS in the context of S3 and why does it matter?

**Answer:** CORS (Cross-Origin Resource Sharing) is a browser security mechanism that blocks JavaScript from making requests to a different origin. When your React app at `myapp.com` tries to upload directly to S3 (`myapp.s3.amazonaws.com`), the browser blocks it unless S3 responds with the right CORS headers. You configure CORS on the S3 bucket with allowed origins (your domain), allowed methods (PUT for upload, GET for download), and allowed headers. Never use wildcard (`*`) origins in production — restrict to your actual domain.

### Q7: What are incomplete multipart uploads and why can they cost you money?

**Answer:** Multipart upload splits large files into parts. If a multipart upload starts but never completes (network failure, user cancels, bug), the uploaded parts sit in S3 and accumulate storage charges — but there's no complete object you can see or use. AWS doesn't automatically clean them up. Fix: set a lifecycle rule to abort incomplete multipart uploads after 7 days. This is one of the most commonly missed cost optimization rules in production S3 setups.
