# Siteon

The Next.js app contains the public marketing site and the Armenian team tools. See [ADMIN.md](ADMIN.md) for local Supabase setup.

## Tenant templates and images

Migrations install five Armenian starter templates. Replace text marked `Նմուշ` or `[Փոխարինեք]` before publishing. Empty galleries, maps without an address, and testimonial lists without verified entries stay hidden. Add `verified: true` to a testimonial only after confirming the customer and quotation.

Upload publish-ready images to the Supabase Storage bucket `tenant-public` under `<workspace UUID>/<filename>`. Use an object with `path` and `alt` in the hero or about image field, or in the gallery's `items` array. Next Image serves responsive WebP versions to compatible browsers. Keep private images in `workspace-assets`. When using a loopback Supabase instance, set `SITEON_LOCAL_STORAGE=1` for the optimizer.
