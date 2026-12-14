# Siteon

The Next.js app contains the public marketing site and the Armenian team tools. See [ADMIN.md](ADMIN.md) for local Supabase setup.

## Tenant templates and images

Migrations install five Armenian starter templates. Replace text marked `Նմուշ` or `[Փոխարինեք]` before publishing. Empty galleries, maps without an address, and testimonial lists without verified entries stay hidden. Add `verified: true` to a testimonial only after confirming the customer and quotation.

Upload publish-ready images to the Supabase Storage bucket `tenant-public` under `<workspace UUID>/<filename>`. Use an object with `path` and `alt` in the hero or about image field, or in the gallery's `items` array. Next Image serves responsive WebP versions to compatible browsers. Keep private images in `workspace-assets`. When using a loopback Supabase instance, set `SITEON_LOCAL_STORAGE=1` for the optimizer.

## Local tenant hosting

Apply local migrations and set `NEXT_PUBLIC_SUPABASE_URL` and the public Supabase key from `supabase status`. Set `SITEON_LOCAL_HOSTS=1`, then run `npm run dev`. Use `http://localhost:3000` for marketing, `http://app.localhost:3000` for admin, and `http://<subdomain>.localhost:3000` for a published site. If your resolver does not support wildcard localhost, use `curl --resolve '<subdomain>.localhost:3000:127.0.0.1' 'http://<subdomain>.localhost:3000/'`.

Production routes `siteon.am` and `www.siteon.am` to marketing, `app.siteon.am` to admin, and a tenant subdomain or a configured custom domain to its current published version. Domains must point at the deployment. The application checks live status on each request and uses a version-specific ISR cache for content. Publishing invalidates the previous cache tag.

Tenant booking uses the same Turnstile credentials as marketing. Authorize the serving domains in Turnstile and configure the server-only service role key. Tenant bookings use the `siteon_tenant` Turnstile action and validate the actual tenant hostname. Contact counters send no cookies and do not interrupt normal links.
