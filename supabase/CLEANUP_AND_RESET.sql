-- ============================================================================
-- Chandan DJ & Sounds — Supabase Complete Business & Test Data Cleanup SQL
-- ============================================================================
-- IMPORTANT:
-- 1. DO NOT RUN THIS until you have verified the new Laravel + MySQL app
--    or confirmed you want to wipe all Supabase business/test records.
-- 2. Storage files (employee-photos, receipts) CANNOT be deleted via SQL
--    because Supabase blocks direct DELETE on storage.objects
--    (ERROR 42501: Direct deletion from storage tables is not allowed).
--    Delete storage objects manually in Supabase Dashboard -> Storage.
-- 3. This script preserves Admin user(s), app_settings, and rules_policies.
-- ============================================================================

BEGIN;

-- 1. Clear all transactional, payroll, operations, and notification tables
DELETE FROM public.notifications;
DELETE FROM public.daily_book_entries;
DELETE FROM public.employee_expenses;
DELETE FROM public.salary_transactions;
DELETE FROM public.advance_recoveries;
DELETE FROM public.salary_payments;
DELETE FROM public.advance_payments;
DELETE FROM public.uniform_fines;
DELETE FROM public.petrol_allowances;
DELETE FROM public.leave_requests;
DELETE FROM public.monthly_leave_balances;
DELETE FROM public.off_season_tasks;
DELETE FROM public.rule_acceptances;
DELETE FROM public.attendance_records;
DELETE FROM public.booking_assignments;
DELETE FROM public.bookings;
DELETE FROM public.employees;

-- 2. Remove all non-admin auth accounts & profiles (keeps Admin intact)
DELETE FROM auth.users
WHERE id NOT IN (
  SELECT id FROM public.profiles WHERE app_role = 'admin'
);

DELETE FROM public.profiles
WHERE app_role <> 'admin';

COMMIT;
