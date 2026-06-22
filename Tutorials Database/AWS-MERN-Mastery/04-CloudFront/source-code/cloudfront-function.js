// CloudFront Function for SPA (Single Page Application) routing
// Runtime: cloudfront-js-2.0
// Event type: viewer-request
//
// Problem: React Router routes like /users/123 don't exist as S3 objects.
// S3 returns 403/404 when CloudFront forwards these paths.
//
// Solution: Rewrite any URI without a file extension to /index.html.
// React Router then reads window.location and renders the correct component.
//
// Deploy:
//   aws cloudfront create-function \
//     --name SPARouting \
//     --function-config '{"Comment":"SPA routing","Runtime":"cloudfront-js-2.0"}' \
//     --function-code fileb://cloudfront-function.js
//
//   aws cloudfront publish-function --name SPARouting \
//     --if-match $(aws cloudfront describe-function --name SPARouting --query ETag --output text)

function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // Root path — serve index.html
  if (uri === '/') {
    request.uri = '/index.html';
    return request;
  }

  // Path with file extension — serve the asset directly
  // Matches: .js .css .png .webp .jpg .svg .ico .woff2 .json etc.
  if (/\.[a-zA-Z0-9]{1,10}$/.test(uri)) {
    return request;
  }

  // All other paths — React Router routes
  // Examples: /dashboard, /users/123, /settings/profile
  request.uri = '/index.html';
  return request;
}
