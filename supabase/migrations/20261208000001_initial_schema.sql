-- ============================================================================
-- Chandan DJ & Sounds — Staff Management System
-- Initial Supabase PostgreSQL Schema, RLS Policies, Triggers & Storage Policies
-- Migration: 20261208000001_initial_schema.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('admin', 'employee');
CREATE TYPE public.employee_type AS ENUM ('Salary', 'Daily Wages');
CREATE TYPE public.employment_status AS ENUM ('Active', 'Inactive');

CREATE TYPE public.duty_slot AS ENUM ('Day', 'Night');
CREATE TYPE public.attendance_status AS ENUM ('Present', 'Absent', 'Half Day');

CREATE TYPE public.booking_status AS ENUM (
  'Confirmed',
  'Crew Pending',
  'In Progress',
  'Completed',
  'Cancelled'
);

CREATE TYPE public.advance_entry_source AS ENUM ('Employee Request', 'Admin Direct');
CREATE TYPE public.advance_status AS ENUM (
  'Pending',
  'Approved',
  'Rejected',
  'Partially Recovered',
  'Settled'
);

CREATE TYPE public.salary_status AS ENUM ('Pending', 'Partial', 'Paid');
CREATE TYPE public.payment_mode AS ENUM ('Cash', 'UPI');

CREATE TYPE public.leave_type AS ENUM ('Paid', 'Casual', 'Sick', 'Emergency');
CREATE TYPE public.leave_status AS ENUM ('Pending', 'Approved', 'Rejected');

CREATE TYPE public.fine_status AS ENUM ('Pending', 'Deducted', 'Waived');

CREATE TYPE public.task_category AS ENUM (
  'Speaker Maintenance',
  'Cable & Truss Check',
  'Vehicle Service',
  'Warehouse'
);
CREATE TYPE public.task_priority AS ENUM ('High', 'Medium', 'Low');
CREATE TYPE public.task_status AS ENUM ('Pending', 'In Progress', 'Completed');

CREATE TYPE public.rule_category AS ENUM (
  'Attendance',
  'Leave',
  'Uniform & Conduct',
  'Equipment Care',
  'Payments',
  'General'
);

CREATE TYPE public.notification_type AS ENUM (
  'booking_assignment',
  'booking_update',
  'leave_decision',
  'salary_payment',
  'advance_decision',
  'rules_update',
  'task_assignment'
);

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- 2.1 Profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  app_role public.app_role NOT NULL DEFAULT 'employee',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Employees
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  employee_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  photo_url text,
  phone text NOT NULL,
  address text NOT NULL,
  employee_type public.employee_type NOT NULL,
  monthly_salary numeric(10,2),
  daily_wage numeric(10,2),
  joining_date date NOT NULL,
  status public.employment_status NOT NULL DEFAULT 'Active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employees_pay_rate_check CHECK (
    (employee_type = 'Salary' AND monthly_salary IS NOT NULL AND monthly_salary >= 0)
    OR
    (employee_type = 'Daily Wages' AND daily_wage IS NOT NULL AND daily_wage >= 0)
  )
);

-- 2.3 Bookings (Admin-only direct access; employees use get_my_assigned_bookings RPC)
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  event_title text NOT NULL,
  client_name text NOT NULL,
  client_phone text NOT NULL,
  venue text NOT NULL,
  event_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  package_type text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  required_crew integer NOT NULL DEFAULT 1 CHECK (required_crew >= 1),
  status public.booking_status NOT NULL DEFAULT 'Crew Pending',
  notes text,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Booking Assignments
CREATE TABLE public.booking_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES public.profiles(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT booking_assignments_unique UNIQUE (booking_id, employee_id)
);

-- 2.5 Attendance Records
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  duty_slot public.duty_slot NOT NULL,
  status public.attendance_status NOT NULL,
  check_in_time timestamptz,
  check_out_time timestamptz,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  marked_by uuid NOT NULL REFERENCES public.profiles(id),
  corrected_by uuid REFERENCES public.profiles(id),
  corrected_at timestamptz,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_unique_slot UNIQUE (employee_id, attendance_date, duty_slot)
);

-- 2.6 Petrol Allowances (Fixed Rs. 40/day when bike brought; Admin-managed)
CREATE TABLE public.petrol_allowances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  allowance_date date NOT NULL,
  brought_bike boolean NOT NULL DEFAULT false,
  is_qualifying_day boolean NOT NULL DEFAULT true,
  amount numeric(10,2) NOT NULL DEFAULT 0.00,
  notes text,
  managed_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT petrol_unique_day UNIQUE (employee_id, allowance_date),
  CONSTRAINT petrol_fixed_rate_check CHECK (
    (brought_bike = true AND is_qualifying_day = true AND amount = 40.00)
    OR
    ((brought_bike = false OR is_qualifying_day = false) AND amount = 0.00)
  )
);

-- 2.7 Advance Payments
CREATE TABLE public.advance_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  entry_source public.advance_entry_source NOT NULL,
  requested_amount numeric(10,2) NOT NULL CHECK (requested_amount > 0),
  approved_amount numeric(10,2) CHECK (approved_amount IS NULL OR approved_amount >= 0),
  recovered_amount numeric(10,2) NOT NULL DEFAULT 0.00 CHECK (recovered_amount >= 0),
  advance_date date NOT NULL,
  reason text NOT NULL,
  status public.advance_status NOT NULL DEFAULT 'Pending',
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  admin_remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT advance_id_employee_unique UNIQUE (id, employee_id)
);

-- 2.8 Salary Payments (Manual final_salary + historical rate snapshot)
CREATE TABLE public.salary_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  salary_month date NOT NULL,
  employee_type_snapshot public.employee_type NOT NULL,
  base_rate_snapshot numeric(10,2) NOT NULL CHECK (base_rate_snapshot >= 0),
  working_days numeric(5,1) NOT NULL DEFAULT 0 CHECK (working_days >= 0),
  night_duty_payment numeric(10,2) NOT NULL DEFAULT 0 CHECK (night_duty_payment >= 0),
  petrol_allowance numeric(10,2) NOT NULL DEFAULT 0 CHECK (petrol_allowance >= 0),
  advance_deduction numeric(10,2) NOT NULL DEFAULT 0 CHECK (advance_deduction >= 0),
  fine_deduction numeric(10,2) NOT NULL DEFAULT 0 CHECK (fine_deduction >= 0),
  final_salary numeric(10,2) NOT NULL CHECK (final_salary >= 0),
  paid_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  pending_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (pending_amount >= 0),
  status public.salary_status NOT NULL DEFAULT 'Pending',
  remarks text,
  processed_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT salary_unique_month UNIQUE (employee_id, salary_month),
  CONSTRAINT salary_id_employee_unique UNIQUE (id, employee_id),
  CONSTRAINT salary_totals_check CHECK (paid_amount + pending_amount = final_salary)
);

-- 2.9 Salary Transactions (Multiple partial/full payments per monthly salary)
CREATE TABLE public.salary_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salary_payment_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL,
  payment_mode public.payment_mode NOT NULL,
  reference_note text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT salary_tx_parent_fk FOREIGN KEY (salary_payment_id, employee_id)
    REFERENCES public.salary_payments(id, employee_id) ON DELETE CASCADE
);

-- 2.10 Advance Recoveries (Recovery history)
CREATE TABLE public.advance_recoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advance_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  salary_payment_id uuid,
  recovered_amount numeric(10,2) NOT NULL CHECK (recovered_amount > 0),
  recovery_date date NOT NULL,
  notes text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT advance_recovery_parent_fk FOREIGN KEY (advance_id, employee_id)
    REFERENCES public.advance_payments(id, employee_id) ON DELETE CASCADE,
  CONSTRAINT advance_recovery_salary_fk FOREIGN KEY (salary_payment_id, employee_id)
    REFERENCES public.salary_payments(id, employee_id) ON DELETE SET NULL (salary_payment_id)
);

-- 2.11 Leave Requests
CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type public.leave_type NOT NULL,
  from_date date NOT NULL,
  to_date date NOT NULL,
  days_count numeric(4,1) NOT NULL CHECK (days_count > 0),
  is_paid_leave boolean NOT NULL DEFAULT false,
  notified_owner_by_phone boolean NOT NULL DEFAULT false,
  is_event_day_conflict boolean NOT NULL DEFAULT false,
  is_peak_season boolean NOT NULL DEFAULT false,
  reason text NOT NULL,
  status public.leave_status NOT NULL DEFAULT 'Pending',
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  admin_remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_date_range_check CHECK (to_date >= from_date)
);

-- 2.12 Monthly Leave Balances (3 paid leaves/month, no carry-forward)
CREATE TABLE public.monthly_leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_month date NOT NULL,
  allocated_paid_leaves integer NOT NULL DEFAULT 3 CHECK (allocated_paid_leaves = 3),
  used_paid_leaves numeric(4,1) NOT NULL DEFAULT 0 CHECK (used_paid_leaves >= 0 AND used_paid_leaves <= allocated_paid_leaves),
  expired_leaves numeric(4,1) NOT NULL DEFAULT 0 CHECK (expired_leaves >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_balance_unique_month UNIQUE (employee_id, leave_month)
);

-- 2.13 Uniform Fines (Fixed Rs. 100, Admin-only recording)
CREATE TABLE public.uniform_fines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  fine_date date NOT NULL,
  amount numeric(10,2) NOT NULL DEFAULT 100.00 CHECK (amount = 100.00),
  reason text NOT NULL DEFAULT 'Uniform violation',
  status public.fine_status NOT NULL DEFAULT 'Pending',
  salary_payment_id uuid REFERENCES public.salary_payments(id) ON DELETE SET NULL,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.14 Off-Season Tasks
CREATE TABLE public.off_season_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category public.task_category NOT NULL,
  assigned_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  due_date date NOT NULL,
  priority public.task_priority NOT NULL DEFAULT 'Medium',
  status public.task_status NOT NULL DEFAULT 'Pending',
  notes text,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.15 Bilingual Rules & Policies (Hindi / English)
CREATE TABLE public.rules_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key text NOT NULL UNIQUE,
  category public.rule_category NOT NULL,
  title_en text NOT NULL,
  title_hi text NOT NULL,
  content_en text NOT NULL,
  content_hi text NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_active boolean NOT NULL DEFAULT true,
  published_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.16 Digital Agreement Acceptances
CREATE TABLE public.rule_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  rule_version integer NOT NULL CHECK (rule_version >= 1),
  digital_signature text NOT NULL CHECK (length(trim(digital_signature)) > 0),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rule_acceptance_unique_version UNIQUE (employee_id, rule_version)
);

-- 2.17 Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type public.notification_type NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  related_entity_type text,
  related_entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.18 Confirmed App Settings (Singleton Row)
CREATE TABLE public.app_settings (
  singleton_key boolean PRIMARY KEY DEFAULT true CHECK (singleton_key = true),
  company_name text NOT NULL DEFAULT 'Chandan DJ & Sounds',
  petrol_allowance_per_day numeric(10,2) NOT NULL DEFAULT 40.00 CHECK (petrol_allowance_per_day = 40.00),
  uniform_fine_amount numeric(10,2) NOT NULL DEFAULT 100.00 CHECK (uniform_fine_amount = 100.00),
  monthly_paid_leaves integer NOT NULL DEFAULT 3 CHECK (monthly_paid_leaves = 3),
  leave_carry_forward boolean NOT NULL DEFAULT false CHECK (leave_carry_forward = false),
  salary_window_start_day integer NOT NULL DEFAULT 1 CHECK (salary_window_start_day = 1),
  salary_window_end_day integer NOT NULL DEFAULT 5 CHECK (salary_window_end_day = 5),
  current_rules_version integer NOT NULL DEFAULT 1 CHECK (current_rules_version >= 1),
  peak_season_active boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (singleton_key) VALUES (true)
ON CONFLICT (singleton_key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_employees_status ON public.employees(status);
CREATE INDEX idx_booking_assignments_employee ON public.booking_assignments(employee_id);
CREATE INDEX idx_bookings_event_date ON public.bookings(event_date);
CREATE INDEX idx_attendance_date ON public.attendance_records(attendance_date);
CREATE INDEX idx_attendance_employee_date ON public.attendance_records(employee_id, attendance_date);
CREATE INDEX idx_petrol_employee_date ON public.petrol_allowances(employee_id, allowance_date);
CREATE INDEX idx_advance_employee_status ON public.advance_payments(employee_id, status);
CREATE INDEX idx_advance_recoveries_advance ON public.advance_recoveries(advance_id);
CREATE INDEX idx_salary_employee_month ON public.salary_payments(employee_id, salary_month);
CREATE INDEX idx_salary_tx_payment ON public.salary_transactions(salary_payment_id);
CREATE INDEX idx_leave_employee_status ON public.leave_requests(employee_id, status);
CREATE INDEX idx_uniform_fines_employee_date ON public.uniform_fines(employee_id, fine_date);
CREATE INDEX idx_tasks_assigned_employee ON public.off_season_tasks(assigned_employee_id, status);
CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_profile_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Security Helper Functions & Employee-Safe Booking RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND app_role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id
  FROM public.employees
  WHERE profile_id = auth.uid()
  LIMIT 1;
$$;

-- Secure Employee-Safe Booking RPC: exposes ONLY event_date, venue, start_time, end_time
CREATE OR REPLACE FUNCTION public.get_my_assigned_bookings()
RETURNS TABLE (
  assignment_id uuid,
  booking_id uuid,
  event_date date,
  venue text,
  start_time time,
  end_time time,
  assigned_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    ba.id AS assignment_id,
    b.id AS booking_id,
    b.event_date,
    b.venue,
    b.start_time,
    b.end_time,
    ba.assigned_at
  FROM public.booking_assignments ba
  INNER JOIN public.bookings b ON b.id = ba.booking_id
  WHERE ba.employee_id = public.current_employee_id()
  ORDER BY b.event_date ASC, b.start_time ASC;
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_employee_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_assigned_bookings() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_employee_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_assigned_bookings() TO authenticated;

-- Concurrency-safe RPC for Admin to record a salary payment transaction
CREATE OR REPLACE FUNCTION public.record_salary_transaction(
  p_salary_payment_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_mode public.payment_mode,
  p_reference_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_employee_id uuid;
  v_final_salary numeric(10,2);
  v_current_paid numeric(10,2);
  v_tx_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can record salary transactions';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Transaction amount must be greater than zero';
  END IF;

  SELECT employee_id, final_salary
  INTO v_employee_id, v_final_salary
  FROM public.salary_payments
  WHERE id = p_salary_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Salary payment record % not found', p_salary_payment_id;
  END IF;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_current_paid
  FROM public.salary_transactions
  WHERE salary_payment_id = p_salary_payment_id;

  IF (v_current_paid + p_amount) > v_final_salary THEN
    RAISE EXCEPTION 'Payment of % would exceed remaining salary balance (%)', p_amount, (v_final_salary - v_current_paid);
  END IF;

  INSERT INTO public.salary_transactions (
    salary_payment_id,
    employee_id,
    amount,
    payment_date,
    payment_mode,
    reference_note,
    recorded_by
  ) VALUES (
    p_salary_payment_id,
    v_employee_id,
    p_amount,
    p_payment_date,
    p_payment_mode,
    p_reference_note,
    auth.uid()
  )
  RETURNING id INTO v_tx_id;

  RETURN v_tx_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_salary_transaction(uuid, numeric, date, public.payment_mode, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_salary_transaction(uuid, numeric, date, public.payment_mode, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Triggers
-- ----------------------------------------------------------------------------

-- 5.1 Generic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_employees_updated_at BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_attendance_updated_at BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_petrol_updated_at BEFORE UPDATE ON public.petrol_allowances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_advance_updated_at BEFORE UPDATE ON public.advance_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_salary_updated_at BEFORE UPDATE ON public.salary_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_leave_updated_at BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_leave_balance_updated_at BEFORE UPDATE ON public.monthly_leave_balances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_uniform_fines_updated_at BEFORE UPDATE ON public.uniform_fines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tasks_updated_at BEFORE UPDATE ON public.off_season_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_rules_updated_at BEFORE UPDATE ON public.rules_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_settings_updated_at BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5.2 Initialize salary_payments pending_amount = final_salary on INSERT
CREATE OR REPLACE FUNCTION public.init_salary_payment_defaults()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.paid_amount := 0;
  NEW.pending_amount := NEW.final_salary;
  IF NEW.final_salary = 0 THEN
    NEW.status := 'Paid';
  ELSE
    NEW.status := 'Pending';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_salary_init_defaults
  BEFORE INSERT ON public.salary_payments
  FOR EACH ROW EXECUTE FUNCTION public.init_salary_payment_defaults();

-- 5.3 Recalculate salary_payments totals and status from salary_transactions
CREATE OR REPLACE FUNCTION public.recalculate_salary_payment_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_salary_id uuid;
  v_final_salary numeric(10,2);
  v_total_paid numeric(10,2);
  v_pending numeric(10,2);
  v_status public.salary_status;
BEGIN
  v_salary_id := COALESCE(NEW.salary_payment_id, OLD.salary_payment_id);

  SELECT final_salary INTO v_final_salary
  FROM public.salary_payments
  WHERE id = v_salary_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_total_paid
  FROM public.salary_transactions
  WHERE salary_payment_id = v_salary_id;

  IF v_total_paid > v_final_salary THEN
    RAISE EXCEPTION 'Total salary payments (%) exceed final_salary (%)', v_total_paid, v_final_salary;
  END IF;

  v_pending := v_final_salary - v_total_paid;

  IF v_total_paid = 0 AND v_final_salary > 0 THEN
    v_status := 'Pending';
  ELSIF v_pending = 0 THEN
    v_status := 'Paid';
  ELSE
    v_status := 'Partial';
  END IF;

  UPDATE public.salary_payments
  SET
    paid_amount = v_total_paid,
    pending_amount = v_pending,
    status = v_status
  WHERE id = v_salary_id;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_salary_tx_recalculate
  AFTER INSERT OR UPDATE OR DELETE ON public.salary_transactions
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_salary_payment_totals();

-- Prohibit changing salary_payment_id or employee_id on existing salary_transactions
CREATE OR REPLACE FUNCTION public.prevent_salary_tx_reparenting()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.salary_payment_id <> OLD.salary_payment_id OR NEW.employee_id <> OLD.employee_id THEN
    RAISE EXCEPTION 'Changing salary_payment_id or employee_id on an existing salary transaction is prohibited';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_salary_tx_prevent_reparent
  BEFORE UPDATE ON public.salary_transactions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_salary_tx_reparenting();

-- 5.4 Validate rule acceptance against latest active rules version
CREATE OR REPLACE FUNCTION public.validate_rule_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_current_version integer;
BEGIN
  SELECT current_rules_version INTO v_current_version
  FROM public.app_settings
  WHERE singleton_key = true;

  IF NEW.rule_version <> v_current_version THEN
    RAISE EXCEPTION 'Employees must accept the latest active rules version (%)', v_current_version;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.rules_policies
    WHERE version = NEW.rule_version AND is_active = true
  ) THEN
    RAISE EXCEPTION 'No active rules found for version %', NEW.rule_version;
  END IF;

  NEW.accepted_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_rule_acceptance
  BEFORE INSERT ON public.rule_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.validate_rule_acceptance();

-- 5.5 Protect non-updatable columns when Employees update notifications or tasks
CREATE OR REPLACE FUNCTION public.enforce_employee_notification_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.id <> OLD.id
      OR NEW.recipient_profile_id IS DISTINCT FROM OLD.recipient_profile_id
      OR NEW.title <> OLD.title
      OR NEW.message <> OLD.message
      OR NEW.type <> OLD.type
      OR NEW.related_entity_type IS DISTINCT FROM OLD.related_entity_type
      OR NEW.related_entity_id IS DISTINCT FROM OLD.related_entity_id
      OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Employees may only update notifications.is_read';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_employee_notification_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_employee_notification_update();

CREATE OR REPLACE FUNCTION public.enforce_employee_task_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.id <> OLD.id
      OR NEW.title <> OLD.title
      OR NEW.category <> OLD.category
      OR NEW.assigned_employee_id IS DISTINCT FROM OLD.assigned_employee_id
      OR NEW.due_date <> OLD.due_date
      OR NEW.priority <> OLD.priority
      OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.created_by <> OLD.created_by
      OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Employees may only update off_season_tasks.status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_employee_task_update
  BEFORE UPDATE ON public.off_season_tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_employee_task_update();

-- ----------------------------------------------------------------------------
-- 6. Row-Level Security (RLS) & Table Grants
-- ----------------------------------------------------------------------------

-- Lock down anon completely
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.petrol_allowances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advance_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advance_recoveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uniform_fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.off_season_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rules_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rule_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Table privileges for authenticated role (RLS + triggers enforce row & column rules)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.booking_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.petrol_allowances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.advance_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.advance_recoveries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.salary_payments TO authenticated;
GRANT SELECT ON public.salary_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_leave_balances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.uniform_fines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.off_season_tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rules_policies TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.rule_acceptances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;

-- 6.1 Profiles Policies
CREATE POLICY profiles_admin_select ON public.profiles
  FOR SELECT TO authenticated USING (public.is_admin() OR id = auth.uid());

-- 6.2 Employees Policies
CREATE POLICY employees_admin_all ON public.employees
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY employees_self_select ON public.employees
  FOR SELECT TO authenticated USING (id = public.current_employee_id());

-- 6.3 Bookings Policies (Admin only; employees use get_my_assigned_bookings())
CREATE POLICY bookings_admin_all ON public.bookings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6.4 Booking Assignments Policies
CREATE POLICY assignments_admin_all ON public.booking_assignments
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY assignments_self_select ON public.booking_assignments
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.5 Attendance Records Policies
CREATE POLICY attendance_admin_all ON public.attendance_records
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY attendance_self_select ON public.attendance_records
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());
CREATE POLICY attendance_self_insert ON public.attendance_records
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND marked_by = auth.uid()
    AND corrected_by IS NULL
    AND corrected_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = public.current_employee_id() AND e.status = 'Active'
    )
    AND (
      booking_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.booking_assignments ba
        WHERE ba.booking_id = attendance_records.booking_id
          AND ba.employee_id = public.current_employee_id()
      )
    )
  );

-- 6.6 Petrol Allowances Policies (Admin-managed; employee read-only own)
CREATE POLICY petrol_admin_all ON public.petrol_allowances
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY petrol_self_select ON public.petrol_allowances
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.7 Advance Payments & Recoveries Policies
CREATE POLICY advances_admin_all ON public.advance_payments
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY advances_self_select ON public.advance_payments
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());
CREATE POLICY advances_self_insert ON public.advance_payments
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND entry_source = 'Employee Request'
    AND status = 'Pending'
    AND approved_amount IS NULL
    AND recovered_amount = 0
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

CREATE POLICY advance_recoveries_admin_all ON public.advance_recoveries
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY advance_recoveries_self_select ON public.advance_recoveries
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.8 Salary Payments & Transactions Policies (Admin-managed; employee read-only own)
CREATE POLICY salary_admin_all ON public.salary_payments
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY salary_self_select ON public.salary_payments
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

CREATE POLICY salary_tx_admin_select ON public.salary_transactions
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY salary_tx_self_select ON public.salary_transactions
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.9 Leave Requests & Balances Policies
CREATE POLICY leave_admin_all ON public.leave_requests
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY leave_self_select ON public.leave_requests
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());
CREATE POLICY leave_self_insert ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND is_paid_leave = false
    AND notified_owner_by_phone = false
    AND is_event_day_conflict = false
    AND is_peak_season = false
    AND status = 'Pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND admin_remarks IS NULL
  );

CREATE POLICY leave_balance_admin_all ON public.monthly_leave_balances
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY leave_balance_self_select ON public.monthly_leave_balances
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.10 Uniform Fines Policies (Admin-only recording; employee read-only own)
CREATE POLICY fines_admin_all ON public.uniform_fines
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY fines_self_select ON public.uniform_fines
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());

-- 6.11 Off-Season Tasks Policies
CREATE POLICY tasks_admin_all ON public.off_season_tasks
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY tasks_self_select ON public.off_season_tasks
  FOR SELECT TO authenticated USING (assigned_employee_id = public.current_employee_id());
CREATE POLICY tasks_self_update ON public.off_season_tasks
  FOR UPDATE TO authenticated
  USING (assigned_employee_id = public.current_employee_id())
  WITH CHECK (assigned_employee_id = public.current_employee_id());

-- 6.12 Rules & Rule Acceptances Policies
CREATE POLICY rules_admin_all ON public.rules_policies
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY rules_authenticated_select ON public.rules_policies
  FOR SELECT TO authenticated USING (is_active = true);

CREATE POLICY acceptances_admin_all ON public.rule_acceptances
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY acceptances_self_select ON public.rule_acceptances
  FOR SELECT TO authenticated USING (employee_id = public.current_employee_id());
CREATE POLICY acceptances_self_insert ON public.rule_acceptances
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = public.current_employee_id());

-- 6.13 Notifications Policies
CREATE POLICY notifications_admin_all ON public.notifications
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY notifications_self_select ON public.notifications
  FOR SELECT TO authenticated USING (recipient_profile_id = auth.uid());
CREATE POLICY notifications_self_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_profile_id = auth.uid())
  WITH CHECK (recipient_profile_id = auth.uid());

-- 6.14 App Settings Policies
CREATE POLICY settings_admin_update ON public.app_settings
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY settings_authenticated_select ON public.app_settings
  FOR SELECT TO authenticated USING (true);

-- ----------------------------------------------------------------------------
-- 7. Private Employee Photo Storage Bucket & Policies
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-photos', 'employee-photos', false)
ON CONFLICT (id) DO NOTHING;

-- Folder convention: employee-photos/<employee_id>/<filename>
CREATE POLICY employee_photos_admin_all ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'employee-photos' AND public.is_admin())
  WITH CHECK (bucket_id = 'employee-photos' AND public.is_admin());

CREATE POLICY employee_photos_self_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'employee-photos'
    AND (storage.foldername(name))[1] = public.current_employee_id()::text
  );
