# Memoirs of a Hopeless Romantic

A React + Vite static web app that streams photos directly from a Cloudflare R2 bucket in descending order of creation/upload date (`LastModified`), alongside the **Odes** music & synced-lyrics player.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Cloudflare R2

1. **Create an R2 API token** in the Cloudflare dashboard under **R2 Object Storage → Manage R2 API Tokens**:
   - Permission: **Object Read only** for viewing (or use a Cloudflare Worker if adding uploads — see note below).
   - Scope: Apply to your target R2 bucket.
   - Copy the **Access Key ID** and **Secret Access Key** (and note your **Account ID** and **Bucket Name**).
   - Do **not** put the Cloudflare REST API **Token value** into `VITE_R2_ACCESS_KEY_ID` or call `api.cloudflare.com` from the browser (`api.cloudflare.com` blocks browser CORS). You can, however, use that Bearer Token value from your terminal to configure bucket CORS via the Cloudflare REST API below.
2. **Configure CORS on your R2 bucket** so the browser can call `ListObjectsV2` (and `PUT` for future uploads):
   - In the Cloudflare dashboard under **R2 Object Storage → `<your-bucket>` → Settings → CORS Policy**:
     ```json
     [
       {
         "AllowedOrigins": [
           "http://localhost:5173",
           "https://snappibrawn.github.io"
         ],
         "AllowedMethods": ["GET", "HEAD", "PUT"],
         "AllowedHeaders": [
           "authorization",
           "x-amz-content-sha256",
           "x-amz-date",
           "content-type"
         ],
         "ExposeHeaders": ["ETag"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```
   - Or apply it via the Cloudflare REST API using your **Token value** (requires `Workers R2 Storage: Edit` permission):
     ```bash
     curl -X PUT "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/r2/buckets/<BUCKET_NAME>/cors" \
       -H "Authorization: Bearer <CLOUDFLARE_TOKEN_VALUE>" \
       -H "Content-Type: application/json" \
       --data-raw '{
         "rules": [
           {
             "allowed": {
               "origins": ["http://localhost:5173", "https://snappibrawn.github.io"],
               "methods": ["GET", "HEAD", "PUT"],
               "headers": ["authorization", "x-amz-content-sha256", "x-amz-date", "content-type"]
             },
             "exposeHeaders": ["ETag"],
             "maxAgeSeconds": 3600
           }
         ]
       }'
     ```
3. **Create `.env`** from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in:
   - `VITE_R2_ACCOUNT_ID`
   - `VITE_R2_BUCKET_ID` *(must be the R2 **Bucket Name**)*
   - `VITE_R2_ACCESS_KEY_ID` *(S3 Access Key ID)*
   - `VITE_R2_SECRET_ACCESS_KEY` *(S3 Secret Access Key)*
   - `VITE_R2_PUBLIC_URL` *(optional — e.g. your `https://pub-....r2.dev` or custom CDN domain; if omitted, presigned S3 GET URLs are generated automatically)*
   - `VITE_R2_PREFIX` *(optional — subfolder prefix inside the bucket)*

> **Note on Upcoming Image Uploads:** Because `VITE_*` variables are embedded into the public client bundle on GitHub Pages, never ship read+write R2 keys or a Cloudflare API token in frontend JS. For an upload feature, place a small **Cloudflare Worker** in front of the bucket to handle authentication, `GET` listing, and `PUT` uploads (or issue short-lived presigned `PUT` URLs).

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm test` — Run unit tests (`vitest`)
- `npm run build` — Type-check and build static output to `dist/`
- `npm run preview` — Preview the production build locally

## Hosting on GitHub Pages

Vite is configured with `base: './'` and `HashRouter` (`#/` and `#/gallery`), so `dist/` can be deployed directly to GitHub Pages (root or `/memoirs/` subpath) without server-side rewrites.
