# Module 03: S3 & File Uploads — Exercises

## Exercise 1: Create a Secure S3 Bucket

**Objective:** Create a production-ready S3 bucket with all security settings.

**Tasks:**
1. Create a bucket named `yourname-mern-uploads-dev`
2. Block all public access (all 4 settings)
3. Enable versioning
4. Enable AES-256 default encryption
5. Add a bucket policy denying non-HTTPS access
6. Enable a lifecycle rule: abort incomplete multipart uploads after 7 days

**Verification:**
```bash
# Verify public access is blocked
aws s3api get-public-access-block --bucket yourname-mern-uploads-dev

# Verify versioning is enabled
aws s3api get-bucket-versioning --bucket yourname-mern-uploads-dev

# Verify encryption
aws s3api get-bucket-encryption --bucket yourname-mern-uploads-dev

# Test that HTTP is rejected (should fail)
curl -v http://yourname-mern-uploads-dev.s3.amazonaws.com/test
```

---

## Exercise 2: Upload a File and Inspect Its Storage

**Tasks:**
1. Upload a file via the AWS CLI
2. Inspect its metadata, ETag, and storage class
3. Set Cache-Control metadata on the upload
4. Generate a presigned download URL valid for 15 minutes
5. Download via the presigned URL using curl

```bash
# Step 1: Upload with metadata
aws s3api put-object \
  --bucket yourname-mern-uploads-dev \
  --key test/hello.txt \
  --body /tmp/hello.txt \
  --cache-control "max-age=3600" \
  --content-type "text/plain"

# Step 2: Inspect object
aws s3api head-object --bucket yourname-mern-uploads-dev --key test/hello.txt

# Step 3: Presigned URL
aws s3 presign s3://yourname-mern-uploads-dev/test/hello.txt --expires-in 900

# Step 4: Download with curl (paste URL from step 3)
curl -o /tmp/downloaded.txt "PASTE_URL_HERE"
```

---

## Exercise 3: Configure CORS and Test in Browser

**Tasks:**
1. Add a CORS rule that allows PUT requests from `http://localhost:3000`
2. Write a minimal HTML page that tries to upload a file directly to S3
3. Open the HTML in Chrome and verify the upload succeeds without CORS error
4. Remove CORS rules and verify the upload fails

```html
<!-- test-upload.html -->
<input type="file" id="fileInput" />
<button onclick="upload()">Upload</button>
<div id="status"></div>

<script>
async function upload() {
  const file = document.getElementById('fileInput').files[0];
  
  // Get presigned URL from your backend
  const res = await fetch('http://localhost:5000/api/uploads/presign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer YOUR_TOKEN' },
    body: JSON.stringify({ fileName: file.name, contentType: file.type, fileSize: file.size })
  });
  const { uploadUrl } = await res.json();
  
  // Direct S3 upload
  const s3Res = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
  document.getElementById('status').innerText = s3Res.ok ? 'Success!' : 'Failed: ' + s3Res.status;
}
</script>
```

---

## Exercise 4: Implement the 3-Step Presigned Upload Flow

**Tasks:**
1. Set up the `/api/uploads/presign` route in your Express server
2. Set up the `/api/uploads/confirm` route that calls HeadObject to verify upload
3. Create an Upload model in Mongoose
4. Test the full flow using curl:

```bash
# Step 1: Get presigned URL
RESPONSE=$(curl -s -X POST http://localhost:5000/api/uploads/presign \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"fileName":"test.jpg","contentType":"image/jpeg","fileSize":102400,"folder":"test"}')

UPLOAD_URL=$(echo $RESPONSE | jq -r '.uploadUrl')
KEY=$(echo $RESPONSE | jq -r '.key')

# Step 2: Upload to S3
curl -s -X PUT "$UPLOAD_URL" \
  -H "Content-Type: image/jpeg" \
  --data-binary @/tmp/test.jpg

# Step 3: Confirm
curl -s -X POST http://localhost:5000/api/uploads/confirm \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"key\":\"$KEY\",\"fileName\":\"test.jpg\",\"fileSize\":102400}"
```

---

## Exercise 5: Implement Lifecycle Rules via CLI

Set up lifecycle rules for a bucket used for user uploads:

**Required rules:**
1. Move objects in `temp/` prefix to EXPIRE after 1 day
2. Move objects in `uploads/` prefix to Standard-IA after 30 days
3. Move `uploads/` objects to Glacier Instant Retrieval after 90 days
4. Abort incomplete multipart uploads after 7 days
5. Delete expired object delete markers

Write a single `lifecycle.json` file and apply it with:
```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket yourname-mern-uploads-dev \
  --lifecycle-configuration file://lifecycle.json
```

---

## Exercise 6: Add Image Processing with Sharp

**Tasks:**
1. Install `sharp` in your project
2. Add a `/api/users/avatar` route that:
   - Accepts a `multipart/form-data` file upload
   - Validates it's an image
   - Resizes to 200x200 square crop
   - Converts to WebP at 85% quality
   - Uploads the result to S3 under `avatars/{userId}/avatar.webp`
   - Saves the S3 key to the User model
3. Test with a 5MB JPEG, verify output is smaller and `.webp` format

---

## Exercise 7: List Files with Presigned Download URLs

**Tasks:**
1. Implement `GET /api/uploads/my-files` that:
   - Queries the Upload collection for the authenticated user's files
   - Generates a fresh 1-hour presigned download URL for each file
   - Returns paginated results (default: 20 per page)
2. Test with 3 uploaded files
3. Verify download URLs expire (try a URL after waiting, or set short expiry in test)

---

## Exercise 8: Set Up Terraform for S3

Using Terraform, define:
1. An upload bucket (versioning on, all block public access on, AES-256 encryption)
2. A frontend bucket (static website hosting for React build)
3. Lifecycle rules for both buckets
4. An S3 VPC endpoint so EC2 can access S3 without NAT Gateway charges
5. Outputs: both bucket names, bucket ARNs

```bash
cd terraform
terraform init
terraform plan
terraform apply
```
