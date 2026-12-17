-- Clean up ALL dummy/test users, uploaded employee photos, and operational dashboard data
-- while preserving:
--   1. Admin user(s) in auth.users and public.profiles (app_role = 'admin')
--   2. Published rules in public.rules_policies
--   3. System configuration in public.app_settings
--
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> Run.

BEGIN;

-- 1. Remove operational & dashboard records (in dependency order)
DELETE FROM public.notifications;
DELETE FROM public.rule_acceptances;
DELETE FROM public.off_season_tasks;
DELETE FROM public.uniform_fines;
DELETE FROM public.monthly_leave_balances;
DELETE FROM public.leave_requests;
DELETE FROM public.salary_transactions;
DELETE FROM public.advance_recoveries;
DELETE FROM public.salary_payments;
DELETE FROM public.advance_payments;
DELETE FROM public.petrol_allowances;
DELETE FROM public.attendance_records;
DELETE FROM public.booking_assignments;
DELETE FROM public.bookings;
DELETE FROM public.employees;

-- 2. Remove uploaded test employee photos from Storage
DELETE FROM storage.objects WHERE bucket_id = 'employee-photos';

-- 3. Remove all non-Admin auth users & profiles (keeps Admin account intact)
DELETE FROM auth.users
WHERE id NOT IN (
  SELECT id FROM public.profiles WHERE app_role = 'admin'
);

DELETE FROM public.profiles
WHERE app_role <> 'admin';

COMMIT;
