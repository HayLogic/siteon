# Admin development

Install Node 24, Docker and the [Supabase CLI 3.5.0](https://supabase.com/docs/guides/local-development/cli/getting-started).
From the repository root, run `npm ci`, `supabase start` and `supabase test db`.
The local seed includes two clearly marked test workspaces. The SQL migrations install four plan entries and five empty template schemas in every environment.

Copy `.env.example` to `.env.local` and fill in the URL and publishable key shown by `supabase status`. To create the first superadmin, also set the service-role key, admin email and admin password, then run `npm run admin:bootstrap`. Use an account and password dedicated to the local stack when testing. Remove the service-role key and bootstrap credentials from the web application's environment afterward. Keep the Supabase URL and publishable key.

Run `npm run dev` and open `/admin`. Sign in with the account you just created, connect an authenticator app, and verify the six-digit code. Later sign-ins require the password and a current code. The hosted Supabase project must enable TOTP MFA and disable public Auth signups, as the checked-in local config does.

Apply database changes through migrations in `supabase/migrations`. Never reset a hosted database to run tests. For a fresh local reset, use `supabase db reset` and repeat the bootstrap.

## Sales intake

To enable the public `/start` form, configure a Turnstile widget for the deployed site and fill in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, and `SITEON_INTAKE_HOST` with the exact hostname. The web server also needs `SUPABASE_SERVICE_ROLE_KEY` for the captcha-gated intake RPC. Keep both secrets out of public environment variables. The admin routes continue to use the signed-in user's Supabase session and RLS.

Check submitted leads and campaign parameters in `/admin/sales`. For local browser verification use Turnstile test configuration on your local domain. Without intake configuration, the dashboard and manual sales entry still work.
