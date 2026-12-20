# Member 4 deployment record: website and CloudFront (us-east-1)

No secret values are recorded here.

| Resource | Value |
| --- | --- |
| Site address | https://d1yc4dlqiho10m.cloudfront.net |
| CloudFront distribution | `majra-web` (`E8T8D4F89BJ59`), no WAF, default root object `index.html` |
| S3 bucket | `majra-frontend-572878596170`, Block Public Access on, readable only by this distribution (origin access control) |
| Origin 1 | S3 bucket above (website files) |
| Origin 2 | `majra-alb-1869530095.us-east-1.elb.amazonaws.com`, HTTP only, port 80 |
| Behavior `/api/*` | Origin 2, all HTTP methods, `Managed-CachingDisabled`, `Managed-AllViewer` (forwards `Authorization`), HTTPS redirect |
| Behavior `Default (*)` | Origin 1, GET/HEAD, `Managed-CachingOptimized`, viewer-request function `majra-spa-rewrite` |
| CloudFront Function | `majra-spa-rewrite` (cloudfront-js-2.0), code in [spa-rewrite.js](spa-rewrite.js) |

## Request path

Browser -> CloudFront. Paths under `/api/` go to the load balancer, then EC2, then RDS.
Everything else is served from S3. The frontend calls the relative path `/api`
(`frontend/src/services/api.ts`), so the site and the API share one HTTPS address and
no CORS or backend URL is built into the site.

## Why a function instead of an error page rule

React Router pages such as `/educator-home` do not exist as files in S3. Refreshing one
must return `index.html`. A CloudFront custom error response would also apply to `/api/*`
and turn the backend's 401 and 403 replies into `index.html` with status 200, so the site
could no longer tell that a login was rejected. The function runs on the default behavior
only and rewrites paths without a file extension to `/index.html`.

## Deploying a new frontend build

1. `npm --prefix frontend ci && npm --prefix frontend run build`
2. Upload the contents of `frontend/dist` (not the folder itself) to the bucket root in the
   S3 console, replacing existing files.
3. Create a CloudFront invalidation for `/index.html` (asset file names are hashed, so they
   do not need invalidating).

## Verified 20 Dec 2026 (live site)

| Check | Result |
| --- | --- |
| `/api/streams/feed` without a token | 401 `No token provided` (JSON from backend) |
| Wrong password on `/api/auth/login` | 401 `Invalid email or password` |
| Educator login, dashboard stats, analytics, streams, profile | 200 |
| Dashboard stats with no token / another educator's id | 401 / 403 |
| Refresh of `/educator-home`, `/educator-analytics` | 200, app loads |

Not set in this build: `VITE_STREAM_API_KEY`, `VITE_CLOUDINARY_*`. Going live and image
uploads from the browser need them; everything else works without.
