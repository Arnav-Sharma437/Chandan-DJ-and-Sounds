-- Chandan DJ & Sounds — Latest Updates Migration
-- Additive, non-destructive migration preserving all existing data, RLS, and auth.

-- 1. Extend Enums
ALTER TYPE public.duty_slot ADD VALUE IF NOT EXISTS 'Day + Night';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'expense_decision';

-- 2. Employees: Non-Operational Daily Wage + Auto-generated internal employee_code default
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS non_operational_daily_wage numeric(10,2);

ALTER TABLE public.employees
  ALTER COLUMN employee_code SET DEFAULT ('EMP-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

-- 3. Bookings: Custom Requirements / Items to Carry + Auto-generated internal booking_code default
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS items_to_carry text;

ALTER TABLE public.bookings
  ALTER COLUMN booking_code SET DEFAULT ('BK-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

-- 4. Attendance Records: Work Mode, Daily Earning, Bike Brought, and Check-in/Check-out GPS
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS work_mode text NOT NULL DEFAULT 'Operational'
    CHECK (work_mode IN ('Operational', 'Non-Operational')),
  ADD COLUMN IF NOT EXISTS daily_earning numeric(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS bike_brought boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS check_in_lat double precision,
  ADD COLUMN IF NOT EXISTS check_in_lng double precision,
  ADD COLUMN IF NOT EXISTS check_in_location_status text,
  ADD COLUMN IF NOT EXISTS check_out_lat double precision,
  ADD COLUMN IF NOT EXISTS check_out_lng double precision,
  ADD COLUMN IF NOT EXISTS check_out_location_status text;

-- 5. Salary Payments: Snapshot columns for Daily Earnings & Approved Expenses
ALTER TABLE public.salary_payments
  ADD COLUMN IF NOT EXISTS daily_earnings_total numeric(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS approved_expenses_total numeric(10,2) NOT NULL DEFAULT 0.00;

-- 6. Employee Expenses Table
CREATE TABLE IF NOT EXISTS public.employee_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  expense_date date NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  description text NOT NULL CHECK (length(trim(description)) > 0),
  receipt_url text,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  admin_remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_expenses_emp_date
  ON public.employee_expenses(employee_id, expense_date DESC);

DROP TRIGGER IF EXISTS trg_employee_expenses_updated_at ON public.employee_expenses;
CREATE TRIGGER trg_employee_expenses_updated_at
  BEFORE UPDATE ON public.employee_expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employee_expenses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_expenses TO authenticated;

DROP POLICY IF EXISTS expenses_admin_all ON public.employee_expenses;
CREATE POLICY expenses_admin_all ON public.employee_expenses
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS expenses_self_select ON public.employee_expenses;
CREATE POLICY expenses_self_select ON public.employee_expenses
  FOR SELECT TO authenticated
  USING (employee_id = public.current_employee_id());

DROP POLICY IF EXISTS expenses_self_insert ON public.employee_expenses;
CREATE POLICY expenses_self_insert ON public.employee_expenses
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND status = 'Pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND admin_remarks IS NULL
  );

-- 7. Admin-Only Daily Book Table
CREATE TABLE IF NOT EXISTS public.daily_book_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date date NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('Income', 'Expense')),
  payment_direction text NOT NULL CHECK (payment_direction IN ('Received', 'Given')),
  category text NOT NULL CHECK (length(trim(category)) > 0),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  payment_mode text NOT NULL CHECK (payment_mode IN ('Cash', 'UPI', 'Bank')),
  receipt_url text,
  description text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_book_date
  ON public.daily_book_entries(entry_date DESC);

DROP TRIGGER IF EXISTS trg_daily_book_updated_at ON public.daily_book_entries;
CREATE TRIGGER trg_daily_book_updated_at
  BEFORE UPDATE ON public.daily_book_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_book_entries ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_book_entries TO authenticated;

DROP POLICY IF EXISTS daily_book_admin_all ON public.daily_book_entries;
CREATE POLICY daily_book_admin_all ON public.daily_book_entries
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. Private Receipts Storage Bucket (Expenses + Daily Book)
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS receipts_admin_all ON storage.objects;
CREATE POLICY receipts_admin_all ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'receipts' AND public.is_admin())
  WITH CHECK (bucket_id = 'receipts' AND public.is_admin());

DROP POLICY IF EXISTS receipts_employee_insert ON storage.objects;
CREATE POLICY receipts_employee_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = 'expenses'
    AND (storage.foldername(name))[2] = public.current_employee_id()::text
  );

DROP POLICY IF EXISTS receipts_employee_select ON storage.objects;
CREATE POLICY receipts_employee_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = 'expenses'
    AND (storage.foldername(name))[2] = public.current_employee_id()::text
  );

-- Allow employees to upload/update their own profile photo in employee-photos/<employee_id>/*
DROP POLICY IF EXISTS employee_photos_self_insert ON storage.objects;
CREATE POLICY employee_photos_self_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'employee-photos'
    AND (storage.foldername(name))[1] = public.current_employee_id()::text
  );

DROP POLICY IF EXISTS employee_photos_self_update ON storage.objects;
CREATE POLICY employee_photos_self_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'employee-photos'
    AND (storage.foldername(name))[1] = public.current_employee_id()::text
  )
  WITH CHECK (
    bucket_id = 'employee-photos'
    AND (storage.foldername(name))[1] = public.current_employee_id()::text
  );

-- 9. Update Employee-Safe Booking RPC to include items_to_carry (still hiding client & financial info)
DROP FUNCTION IF EXISTS public.get_my_assigned_bookings();
CREATE OR REPLACE FUNCTION public.get_my_assigned_bookings()
RETURNS TABLE (
  assignment_id uuid,
  booking_id uuid,
  event_date date,
  venue text,
  start_time time,
  end_time time,
  items_to_carry text,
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
    b.items_to_carry,
    ba.assigned_at
  FROM public.booking_assignments ba
  INNER JOIN public.bookings b ON b.id = ba.booking_id
  WHERE ba.employee_id = public.current_employee_id()
  ORDER BY b.event_date ASC, b.start_time ASC;
$$;

REVOKE ALL ON FUNCTION public.get_my_assigned_bookings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_assigned_bookings() TO authenticated;

-- 10. Server-Timestamped Employee Check-In RPC (with GPS & auto daily earning)
CREATE OR REPLACE FUNCTION public.employee_check_in(
  p_duty_slot public.duty_slot,
  p_status public.attendance_status,
  p_work_mode text DEFAULT 'Operational',
  p_bike_brought boolean DEFAULT false,
  p_booking_id uuid DEFAULT NULL,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL,
  p_location_status text DEFAULT 'Unavailable',
  p_remarks text DEFAULT NULL
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp public.employees%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_base_rate numeric(10,2) := 0;
  v_earning numeric(10,2) := 0;
  v_record public.attendance_records%ROWTYPE;
BEGIN
  SELECT * INTO v_emp
  FROM public.employees
  WHERE id = public.current_employee_id();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employee record not found for current user';
  END IF;

  IF v_emp.status <> 'Active' THEN
    RAISE EXCEPTION 'Inactive employees cannot mark attendance';
  END IF;

  IF p_work_mode NOT IN ('Operational', 'Non-Operational') THEN
    RAISE EXCEPTION 'Invalid work mode';
  END IF;

  IF p_booking_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.booking_assignments ba
    WHERE ba.booking_id = p_booking_id AND ba.employee_id = v_emp.id
  ) THEN
    RAISE EXCEPTION 'Selected booking is not assigned to you';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance_records ar
    WHERE ar.employee_id = v_emp.id
      AND ar.attendance_date = v_today
      AND ar.duty_slot = p_duty_slot
  ) THEN
    RAISE EXCEPTION 'Attendance already marked for today (%)', p_duty_slot;
  END IF;

  IF v_emp.employee_type = 'Daily Wages' THEN
    IF p_work_mode = 'Non-Operational' THEN
      v_base_rate := COALESCE(v_emp.non_operational_daily_wage, v_emp.daily_wage, 0);
    ELSE
      v_base_rate := COALESCE(v_emp.daily_wage, 0);
    END IF;

    IF p_status = 'Present' THEN
      v_earning := v_base_rate;
    ELSIF p_status = 'Half Day' THEN
      v_earning := round(v_base_rate * 0.5, 2);
    ELSE
      v_earning := 0;
    END IF;
  END IF;

  INSERT INTO public.attendance_records (
    employee_id,
    attendance_date,
    duty_slot,
    status,
    work_mode,
    daily_earning,
    bike_brought,
    check_in_time,
    check_in_lat,
    check_in_lng,
    check_in_location_status,
    booking_id,
    marked_by,
    remarks
  ) VALUES (
    v_emp.id,
    v_today,
    p_duty_slot,
    p_status,
    p_work_mode,
    v_earning,
    COALESCE(p_bike_brought, false),
    CASE WHEN p_status IN ('Present', 'Half Day') THEN now() ELSE NULL END,
    p_lat,
    p_lng,
    p_location_status,
    p_booking_id,
    auth.uid(),
    NULLIF(trim(COALESCE(p_remarks, '')), '')
  )
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

REVOKE ALL ON FUNCTION public.employee_check_in(
  public.duty_slot,
  public.attendance_status,
  text,
  boolean,
  uuid,
  double precision,
  double precision,
  text,
  text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_check_in(
  public.duty_slot,
  public.attendance_status,
  text,
  boolean,
  uuid,
  double precision,
  double precision,
  text,
  text
) TO authenticated;

-- 11. Server-Timestamped Employee Check-Out RPC (with GPS, prevents duplicate check-out)
CREATE OR REPLACE FUNCTION public.employee_check_out(
  p_attendance_id uuid,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL,
  p_location_status text DEFAULT 'Unavailable'
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := public.current_employee_id();
  v_record public.attendance_records%ROWTYPE;
BEGIN
  IF v_emp_id IS NULL THEN
    RAISE EXCEPTION 'Employee record not found';
  END IF;

  SELECT * INTO v_record
  FROM public.attendance_records
  WHERE id = p_attendance_id AND employee_id = v_emp_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Attendance record not found';
  END IF;

  IF v_record.check_out_time IS NOT NULL THEN
    RAISE EXCEPTION 'Check-out already recorded for this attendance entry';
  END IF;

  UPDATE public.attendance_records
  SET
    check_out_time = now(),
    check_out_lat = p_lat,
    check_out_lng = p_lng,
    check_out_location_status = p_location_status
  WHERE id = p_attendance_id
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

REVOKE ALL ON FUNCTION public.employee_check_out(uuid, double precision, double precision, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_check_out(uuid, double precision, double precision, text) TO authenticated;

-- 12. Secure Self-Service Personal Details Update RPC for Employees
CREATE OR REPLACE FUNCTION public.update_my_personal_details(
  p_phone text,
  p_address text,
  p_photo_url text DEFAULT NULL
)
RETURNS public.employees
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := public.current_employee_id();
  v_record public.employees%ROWTYPE;
BEGIN
  IF v_emp_id IS NULL THEN
    RAISE EXCEPTION 'Employee record not found';
  END IF;

  IF length(trim(COALESCE(p_phone, ''))) < 8 THEN
    RAISE EXCEPTION 'Valid phone number is required';
  END IF;

  IF length(trim(COALESCE(p_address, ''))) = 0 THEN
    RAISE EXCEPTION 'Address is required';
  END IF;

  UPDATE public.employees
  SET
    phone = trim(p_phone),
    address = trim(p_address),
    photo_url = COALESCE(p_photo_url, photo_url)
  WHERE id = v_emp_id
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_personal_details(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_personal_details(text, text, text) TO authenticated;
