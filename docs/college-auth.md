# College email authentication

## Deployment

1. In the Supabase SQL editor, inspect the existing `auth.users` triggers and
   `public.profiles` schema before applying the migration. The repository does
   not contain the live profile schema or trigger definitions. Back up the
   project and review any existing signup hooks.
2. Apply `sql/college_email_auth.sql` as the database owner. It adds an empty
   allowlist, a signup/email-change trigger, and restrictive policies alongside
   the existing policies. New signups are blocked until domains are configured.
   Existing users outside the allowlist lose access to the protected tables.
3. In the Table Editor, add only the actual approved lowercase domains to
   `approved_college_domains`. Each domain is matched exactly. Add subdomains
   explicitly when approved. Keep this table administrator-managed.
4. In Authentication → Providers → Email, enable email/password and email
   confirmation. Disable automatic confirmation. In the Confirm signup email
   template, include `{{ .Token }}` as the six-digit code. Configure the OTP
   expiry, rate limits and SMTP delivery in Supabase.
5. In Authentication → URL Configuration, set the site URL and allow the
   deployed application's `/reset-password` URL and the local development
   equivalent. Keep the password recovery email template's confirmation link.
6. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project's URL and
   publishable/anon key in the deployment environment. Never put a service-role
   key in Vite environment variables.

The profile RPC preserves existing rows and existing signup triggers. If no
row exists after confirmation, it inserts into the existing `profiles` table
using its UUID `id` and any existing `email`, `name` or `full_name` columns.
Other required columns must have defaults. Review this against the live schema
before deployment. Admin access uses the server-managed `app_metadata.role`
value `admin`; never grant it from user metadata.

## Inspect the live database

These read-only queries show the current hooks, policies and profile columns.

```sql
select tgname, pg_get_triggerdef(oid)
from pg_trigger
where tgrelid = 'auth.users'::regclass and not tgisinternal;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public';

select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by ordinal_position;
```

## Verification

Run `npm run test:auth`, `npm run typecheck` and `npm run build`. The automated
auth tests mock Supabase and cover validation, API parameters and error
propagation. They do not send mail or verify the deployed database.

In a staging Supabase project with a real approved mailbox:

1. Sign up, confirm receipt of the six-digit code, and verify it. Inspect the
   profile row and confirm the existing profile trigger ran at most once.
2. Try an unapproved domain and a direct Auth signup with it. Both must fail.
3. Try an incorrect and expired code, paste a valid code, and verify focus and
   backspace behavior. Check the 60-second resend timer and Supabase rate limits.
4. Open `/dashboard` without a session and with an unconfirmed account. Verify
   access is denied. Check RLS with the unconfirmed account as well.
5. Log out and log in with the password. Request a reset link and set a new
   password. Verify the old password fails.
6. Open matches and book a session; inspect the profile and session views.

## Existing workspace limitations

The workspace still uses its original localStorage-backed demo data for
matching, sessions, points and notes. The auth bridge maps the Supabase UUID
to a stable numeric workspace ID. These local records and balances are not
shared or protected by Supabase RLS, and localStorage is not a secure
multi-user database. Production collaboration and rewards require a separate
server-backed data migration. The SQL policy additions protect the listed
database tables where they exist; review any additional live tables separately.
