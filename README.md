# Siteon

The Next.js app contains the public marketing site and the Armenian team tools. See [ADMIN.md](ADMIN.md) for local Supabase setup.

## Tenant templates and images

Migrations install five Armenian starter templates. Replace text marked `Նմուշ` or `[Փոխարինեք]` before publishing. Empty galleries, maps without an address, and testimonial lists without verified entries stay hidden. Add `verified: true` to a testimonial only after confirming the customer and quotation.

Upload publish-ready images to the Supabase Storage bucket `tenant-public` under `<workspace UUID>/<filename>`. Use an object with `path` and `alt` in the hero or about image field, or in the gallery's `items` array. Next Image serves responsive WebP versions to compatible browsers. Keep private images in `workspace-assets`. When using a loopback Supabase instance, set `SITEON_LOCAL_STORAGE=1` for the optimizer.

## Local tenant hosting

Apply local migrations and set `NEXT_PUBLIC_SUPABASE_URL` and the public Supabase key from `supabase status`. Set `SITEON_LOCAL_HOSTS=1`, then run `npm run dev`. Use `http://localhost:3000` for marketing, `http://app.localhost:3000` for admin, and `http://<subdomain>.localhost:3000` for a published site. If your resolver does not support wildcard localhost, use `curl --resolve '<subdomain>.localhost:3000:127.0.0.1' 'http://<subdomain>.localhost:3000/'`.

Production routes `siteon.am` and `www.siteon.am` to marketing, `app.siteon.am` to admin, and a tenant subdomain or a configured custom domain to its current published version. Domains must point at the deployment. The application checks live status on each request and uses a version-specific ISR cache for content. Publishing invalidates the previous cache tag.

Tenant booking uses the same Turnstile credentials as marketing. Authorize the serving domains in Turnstile and configure the server-only service role key. Tenant bookings use the `siteon_tenant` Turnstile action and validate the actual tenant hostname. Contact counters send no cookies and do not interrupt normal links.

To test Turnstile on `/start` and tenant booking forms locally, run `npm run dev` with these values in `.env.local`. The forms still require the Supabase configuration above.

```dotenv
SITEON_LOCAL_HOSTS=1
SITEON_INTAKE_HOST=localhost
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

With `NODE_ENV=development`, `SITEON_LOCAL_HOSTS=1`, and a [documented Cloudflare test secret](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), the server accepts a successful Siteverify response even when it contains a dummy hostname or action. All other configurations require an exact hostname and action match. Run the verification tests with `node --test lib/turnstile.test.mjs`.

Tenant metadata and SEO files come from the published snapshot. A custom domain takes canonical precedence over the Siteon subdomain. The active subscription's `geo` flag controls `llms.txt` and AI crawler access. Test workspaces emit `noindex` and block crawling. Enter real business details, services and FAQ answers before publishing; starting placeholder entries are omitted from structured data.

## Lighthouse mobile checks

After the local seed, run `supabase db query --file scripts/seed-tenant-demos.sql` to provision one test site per template. For local audits only, build and start with `SITEON_LOCAL_HOSTS=1 SITEON_LOCAL_SEO_AUDIT=1`. The audit setting permits crawlers only on `*.localhost`. Production test workspaces remain blocked.

Run Lighthouse mobile Performance, SEO, and Accessibility against `http://lh-beauty.localhost:3000/`, then repeat for `lh-dental`, `lh-restaurant`, `lh-auto`, and `lh-education`. Use a production build with local Supabase. The starter demos leave image, map, and testimonial fields empty and can run without Turnstile.

Contact analytics allow 20 counted clicks per IP and site in each minute. The app stores a short-lived keyed hash instead of the raw IP. Vercel uses its platform-provided forwarding header. Other deployments should have their trusted proxy set `X-Forwarded-For` with the client IP at the rightmost position. Requests without a valid address share one per-site bucket.

## Client cabinet

Use `/cabinet` with an owner or staff Auth account and a matching workspace membership. The app hostname also supports `/cabinet` beside `/admin`. Keep `SITEON_CABINET_SMS_OTP` unset until Supabase phone auth and an SMS provider are configured.

For staff invitations, configure `SITEON_CABINET_INVITE_ORIGIN` and Resend. The application sends a verification link and new users set their password on the acceptance page.

Site editing uses the template's field definitions in both admin and cabinet. Replace yellow bracketed text before publishing. Managers can prefill supported business details from a registration lead. Image uploads are converted to WebP before being stored. Staff invitations reserve a seat until expiry and grant access only after the matching, verified email account accepts.

Managers and owners can download an Excel template for the page they are editing. Enter content starting on row 3, preview the changes, then confirm to save the draft. Blank cells leave individual fields alone. Filled rows replace the corresponding repeatable list. Upload photos and the business logo in the editor. The site header, favicon and social metadata use the logo from the published version.

Run `node --test lib/editor/workbook.test.mjs lib/turnstile.test.mjs` to check Excel import, hours metadata and Turnstile verification.

### Notifications

Set the server environment values in .env.example for Telegram, Resend and the scheduled worker. Use a verified Resend sender and the cabinet origin for links in Armenian staff invitation and password reset emails. Configure the Telegram bot webhook at /api/notifications/telegram with TELEGRAM_WEBHOOK_SECRET. Add the bot to the team chat and set its chat ID. Owners connect a private chat from their cabinet with a one-use link.

Call GET /api/notifications/dispatch every minute using Authorization: Bearer followed by CRON_SECRET. Lead creation also starts delivery immediately. The worker retries failures and checks for notes or stage changes before delivering one-hour reminders.

### Registration and first payment

Publish the approved contract text and an immutable version in /admin/onboarding-settings. Set the recipient bank details and/or recipient card details there. Idram and Telcell are optional and appear in client instructions only when filled. Transfers are handled manually. A team manager or superadmin account must exist to receive build tasks. Customers accept the current /paymanner version directly on /start for the 5,000 AMD monthly offer, then receive their first invoice instructions and cabinet invitation. Use /admin/billing to confirm the transfer. The first confirmed payment starts the subscription. The `multi_plans` flag in `private.cabinet_features` controls cabinet plan changes and CRM upgrade hints and is off by default.

Each invoice has a short reference in the transfer instructions. Registered clients can report a transfer in /cabinet/billing and attach a JPEG, PNG, WebP or PDF receipt up to 5 MB. The receipt is stored in the private `payment-receipts` bucket. The submission creates a task and queues a Telegram notification to the configured team chat. In /admin/billing, use the awaiting-confirmation filter to open a receipt and confirm the payment or reject it with a reason. Clients receive the decision through their configured Telegram connection or email. The invoice becomes paid only after confirmation.

Schedule run_siteon_billing as documented in ADMIN.md and keep the notification worker scheduled as well. Queued billing reminders are eligible for Telegram delivery with Resend fallback. Paid or cancelled invoices are checked before delivery.

### Monthly site reports

Schedule `select public.run_siteon_monthly_reports();` in Supabase with a trusted database role at 00:05 Asia/Yerevan daily (`5 20 * * *` in a UTC scheduler, or `5 0 * * *` in a Yerevan scheduler). The function generates reports only when the effective date is the first of the month. If a scheduled run is missed, pass that first-of-month date explicitly (for example, `select public.run_siteon_monthly_reports(date '2026-12-01');`). Retries reuse the same report and notification job. Keep `/api/notifications/dispatch` scheduled to deliver the summary to the workspace's connected Telegram chat or by Resend email. Test and internal workspaces do not receive report messages.

Visits count cookie-free page loads, including repeat visits. Top pages use tracked page views, and lead source totals include only records attributed to the site. Reports mark months as partial until page-view tracking has been observed by the start of that month. Earlier hit counts and top pages cannot be reconstructed from missing data.

### Four-page tenant sites

Templates create Home, Services, About and Contact. Edit services on the Services tab and the business details and hours on Contact. The home teasers and tenant footer reuse those fields. Use the SEO panel on each tab to override the generated title and description. The Excel download groups sheets by page and imports changes across the site as one draft save.

Migration `20261214001700` moves blocks from existing home pages into their corresponding draft and published pages while retaining original content and custom routes. Existing page metadata stays with its original route. A distinct old map address stays in its map block for reference. The contact address is used for the public map. A site can publish only after bracketed placeholders are cleared across its pages.

For the editorial demos, run `node --env-file-if-exists=.env.local scripts/upload-editorial-demos.mjs` with your **test** Supabase URL and service role key after creating the demo workspace. Then run `scripts/seed-editorial-demos.sql` after the normal demo seed. The uploader and SQL seed check the workspace's test flag. The demo contacts use fictional addresses and reserved 555 phone numbers. Photo credits and licensing are in [Editorial demo photography](docs/editorial/ATTRIBUTION.md).

The admin and cabinet editors share the **Գույներ** panel. Pick a palette or a brand color to preview it and save it automatically to the draft. Admins can also set the background tone and font pair. Cabinet palette changes preserve those choices. The public theme changes when the site is published. Reset restores the template palette. Theme settings stay in the editor and are excluded from Excel.

### Shop template

Choose «Խանութ» when creating a site, then use its site editor in admin or cabinet to configure the pages and manage the catalog. Catalog saves take effect on published sites. Excel export includes the product and category sheets. Imports replace the editor's current list when applied and preserve photos for matching product slugs. Upload photos in the editor. The `shop_products` plan limit is enforced by the database and defaults to 50 on Start.

The cart uses browser storage. Checkout requires Turnstile and creates a shop lead with a server-calculated order total and an order number. Use the cabinet CRM's «Խանութի պատվերներ» list to confirm, ship, record payment, or cancel an order. Owner Telegram notifications use the existing cabinet connection and notification queue. The storefront has no payment integration.

For the fictional `lh-shop` demo, run `node scripts/upload-editorial-demos.mjs shop` using a test database and service role, then run `scripts/seed-shop-demo.sql`. The seed requires the designated test workspace. For local Lighthouse use `SITEON_LOCAL_SEO_AUDIT=1`, `SITEON_LOCAL_STORAGE=1` and `SITEON_LOCAL_HOSTS=1` and open `http://lh-shop.localhost:3000`, `/shop`, and `/shop/latte`. Photo credits are in `docs/editorial/ATTRIBUTION.md`.

### Launch settings

Publish the approved policy in Admin → Settings → Privacy and contacts, and enter the company contact details there. Registration requires a published policy. The tenant notice uses the built-in Armenian text until a superadmin publishes a replacement template.

Set `NEXT_PUBLIC_GA4_ID` and/or `NEXT_PUBLIC_META_PIXEL_ID` to enable the marketing consent banner. The corresponding tags initialize after opt-in. The verified registration confirmation then sends `registration_completed` once per registration in that browser.

### Industry catalog and local hot reload

Add templates to the Supabase `templates` catalog through a migration. Signup, admin site creation, the example pages, and the industry label on the editor's Excel template use that catalog. Signup's «Այլ» preselects the general services layout from the beauty template for staff review. Its build task includes «ոլորտը նշված չէ».

Run one Next.js development server on port 3000 for both `localhost` and `app.localhost`, as well as tenant subdomains. Next.js allows development HMR connections from `*.localhost`. Restart the dev server after changing `next.config.mjs`. If you use a local reverse proxy, forward WebSocket upgrades for `/_next/` to the same dev server.

### Live examples

Apply the database migrations, then run `node --env-file-if-exists=.env.local scripts/seed-examples.mjs`.
The script requires the environment's Supabase URL and service role key. It updates the six
`example-*.siteon.am` sites in dedicated internal workspaces. The seed refuses a subdomain already
owned by another workspace or a name matching the client list. For hosted administration,
`scripts/seed-examples.mjs --management` uses `SUPABASE_PROJECT_REF` and `SUPABASE_ACCESS_TOKEN`.

Run `node scripts/draw-example-art.mjs` to regenerate the original geometric illustrations.
For review screenshots, seed locally, start the app on port 3000 with `SITEON_LOCAL_HOSTS=1`,
then run `npx playwright install chromium` and `node scripts/capture-examples.mjs`.
You can set `EXAMPLE_PREVIEW_PORT` or `CHROMIUM_PATH` for a different local setup.
The script checks the example routes and demo-only submissions and writes 1200×750 desktop
WebP images and 360px mobile WebP images into `public/example-assets`. Host the committed assets
with the app. Example sites emit noindex and do not record customer activity.
