# Admin development

Install Node 24, Docker and the [Supabase CLI 3.5.0](https://supabase.com/docs/guides/local-development/cli/getting-started).
From the repository root, run `npm ci`, `supabase start` and `supabase test db`.
The local seed includes two clearly marked test workspaces. The SQL migrations install four plan entries and five empty template schemas in every environment.

Copy `.env.example` to `.env.local` and fill in the URL and publishable key shown by `supabase status`. Projects using a legacy anon key can set `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead. To create the first superadmin, also set the service-role key, admin email and admin password, then run `npm run admin:bootstrap`. Use an account and password dedicated to the local stack when testing. Remove the service-role key and bootstrap credentials from the web application's environment afterward. Keep the Supabase URL and publishable key.

Run `npm run dev` and open `/admin`. Sign in with the account you just created, connect an authenticator app, and verify the six-digit code. Later sign-ins require the password and a current code. The hosted Supabase project must enable TOTP MFA and disable public Auth signups, as the checked-in local config does.

Apply database changes through migrations in `supabase/migrations`. Never reset a hosted database to run tests. For a fresh local reset, use `supabase db reset` and repeat the bootstrap.

## Sales intake

To enable the public `/start` form, configure a Turnstile widget for the deployed site and fill in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, and `SITEON_INTAKE_HOST` with the exact hostname. The web server also needs `SUPABASE_SERVICE_ROLE_KEY` for the captcha-gated intake RPC. Keep both secrets out of public environment variables. The admin routes continue to use the signed-in user's Supabase session and RLS.

Check submitted leads and campaign parameters in `/admin/sales`. For local browser verification use Turnstile test configuration on your local domain. Without intake configuration, the dashboard and manual sales entry still work.

## Billing and support

Schedule `select public.run_siteon_billing();` daily in the Supabase database scheduler using a trusted database role. Dates default to Asia/Yerevan. The job is idempotent, generates charge records and queues reminder rows on days 1, 3 and 7, suspends on day 14, and records the earliest retention review date 90 days after suspension. After publishing the site, use «Նշել որպես հանձնված (սկսել բիլինգը)» on the admin client page to start its postpaid subscription on the confirmed handover date. The daily job creates one handover task for the assigned manager when seven days have passed since the first publication and billing is still pending. The first charge is due one month later. The last of 12 charges is due at contract end. Short months use their last day and the original billing day returns the following month. Run billing daily so the notification queue receives each upcoming payment notice three days before its invoice. The job does not purge customer data or deliver reminders. Invoices can be reconciled manually in `/admin/billing` using the payment method and transaction reference. There is no payment processor or card field.

The dashboard excludes marked test businesses by default. Select the test-data link to include local fixtures. To test support view, give an Auth user an owner or staff profile and membership in a test workspace, then choose that account on the client page as a verified superadmin. Support uses the original authenticated session for attribution while database access is restricted to the selected client. The view is read-only, expires after 30 minutes and can be ended from its banner. It does not create a customer login token or require the client cabinet.

## Admin navigation audit

| Route | Visible entry point |
| --- | --- |
| `/admin` | Վահանակ and the admin logo |
| `/admin/clients` | Հաճախորդներ |
| `/admin/clients/[id]` | Client name in Հաճախորդներ |
| `/admin/sites` | Կայքեր |
| `/admin/sites/[id]` | Site name in Կայքեր or on the client record |
| `/admin/tasks` | Առաջադրանքներ |
| `/admin/sales` | Վաճառք |
| `/admin/billing` | Վճարումներ or the dashboard's unpaid invoices section |
| `/admin/settings` | Կարգավորումներ |
| `/admin/onboarding-settings` | Պայմանագիր և վճարման եղանակներ in Կարգավորումներ |
| `/admin/settings/test-data` | Փորձնական տվյալներ in Կարգավորումներ |
| `/admin/settings/telegram` | Telegram ծանուցումներ in Կարգավորումներ for superadmins |
| `/admin/login` | Team sign-in from app.siteon.am/admin, or sign-out |
| `/admin/verify` | Sign-in form submits to the two-step verification flow |
| `/admin/support` | Support action on a client record for superadmins |

The test-data setting is stored in the current browser and controls the dashboard. The Telegram card reports whether the bot answers Telegram's identity check and whether the team chat is configured. Either wallet field accepts an HTTPS link or an account ID with up to 60 letters, digits, spaces or dashes. To publish a new contract, enter both its version and text. Leave both contract fields blank to update payment settings alone.

Set `INDEXNOW_KEY_SECRET` to a server-only random value to enable IndexNow on the existing authenticated notification cron route. Allow outbound `api.indexnow.org` on the worker. Each live site serves its own verification key on the canonical host. Publication and publicly visible catalog changes queue work. The worker compares current page fingerprints, submits changed indexable URLs, throttles each site and retries failed requests. Test sites are excluded.

The site’s «Լեզուներ» panel copies Armenian content into Russian or English drafts. Review each translation, then mark it ready to publish that language. The ordinary editor publish action updates already published languages. Translation requests from the cabinet appear in the normal change-request queue. The superadmin setting applies the price to newly enabled add-ons. Published languages appear on the next monthly invoice, with prices locked when enabled and no proration. Invoice history keeps the original line items. The legal settings form can add the clause to a new contract draft.
