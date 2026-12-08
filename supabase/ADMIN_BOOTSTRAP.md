# Supabase Admin Bootstrap Guide

Follow these steps **after** applying `supabase/migrations/20261208000001_initial_schema.sql` to your Supabase project.

## 1. Disable Public Self-Signup
In the **Supabase Dashboard → Authentication → Providers → Email** (and Signups):
- Disable **Allow new users to sign up** so unauthorized users cannot register accounts.
- All employee accounts should be provisioned by the Admin using the server-side `service_role` key (`supabase.auth.admin.createUser()`).

## 2. Create the Initial Admin Account
1. Go to **Supabase Dashboard → Authentication → Users → Add User → Create new user**.
2. Enter the Admin's email and a strong password, and confirm the user.
3. Copy the generated **User UID** from the Users table.
4. Open **Supabase Dashboard → SQL Editor** and run (replacing `<ADMIN_AUTH_USER_UUID>` with the copied UID):

```sql
INSERT INTO public.profiles (id, app_role)
VALUES ('<ADMIN_AUTH_USER_UUID>', 'admin')
ON CONFLICT (id) DO UPDATE SET app_role = 'admin';
```

## 3. Security Notes
- Never commit `SUPABASE_SERVICE_ROLE_KEY` or Admin passwords to Git.
- Employees cannot insert or update `public.profiles`; `app_role` can only be set by a database administrator or `service_role` server-side code.
