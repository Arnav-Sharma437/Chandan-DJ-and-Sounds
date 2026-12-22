-- Chandan DJ & Sounds — Allow Yesterday (1-Day Backday) Attendance & Add Night Duty Upgrade
-- Preserves 1 attendance record per employee per day and blocks future or >1 day old dates.

-- 1. Update strict insert trigger: allow Today or Yesterday (v_today - 1), still 1 per day
CREATE OR REPLACE FUNCTION public.enforce_strict_attendance_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_yesterday date := v_today - 1;
BEGIN
  IF NEW.attendance_date < v_yesterday OR NEW.attendance_date > v_today THEN
    RAISE EXCEPTION 'Only today (%) or yesterday (%) attendance can be marked.', v_today, v_yesterday;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance_records ar
    WHERE ar.employee_id = NEW.employee_id
      AND ar.attendance_date = NEW.attendance_date
  ) THEN
    RAISE EXCEPTION 'Attendance already marked for this employee on %. Only one attendance per day is allowed.', NEW.attendance_date;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Update Employee Check-In RPC to accept optional p_attendance_date (default today, max 1 day back)
CREATE OR REPLACE FUNCTION public.employee_check_in(
  p_duty_slot public.duty_slot,
  p_status public.attendance_status,
  p_work_mode text DEFAULT 'Operational',
  p_bike_brought boolean DEFAULT false,
  p_booking_id uuid DEFAULT NULL,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL,
  p_location_status text DEFAULT 'Unavailable',
  p_remarks text DEFAULT NULL,
  p_attendance_date date DEFAULT NULL
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp public.employees%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_yesterday date := v_today - 1;
  v_target_date date := COALESCE(p_attendance_date, v_today);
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

  IF v_target_date < v_yesterday OR v_target_date > v_today THEN
    RAISE EXCEPTION 'Only today (%) or yesterday (%) attendance can be marked.', v_today, v_yesterday;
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
      AND ar.attendance_date = v_target_date
  ) THEN
    RAISE EXCEPTION 'Attendance already marked for %. Only one attendance per day is allowed.', v_target_date;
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
    v_target_date,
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
  text,
  date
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
  text,
  date
) TO authenticated;

-- 3. Update direct RLS insert policy to allow Today or Yesterday, max 1 per day
DROP POLICY IF EXISTS attendance_self_insert ON public.attendance_records;
CREATE POLICY attendance_self_insert ON public.attendance_records
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND marked_by = auth.uid()
    AND corrected_by IS NULL
    AND corrected_at IS NULL
    AND attendance_date BETWEEN ((now() AT TIME ZONE 'Asia/Kolkata')::date - 1)
                            AND (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND NOT EXISTS (
      SELECT 1 FROM public.attendance_records ar
      WHERE ar.employee_id = public.current_employee_id()
        AND ar.attendance_date = attendance_records.attendance_date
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

-- 4. Secure RPC to upgrade a Day shift record (Today or Yesterday) to 'Day + Night'
CREATE OR REPLACE FUNCTION public.employee_add_night_duty(
  p_attendance_id uuid
)
RETURNS public.attendance_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := public.current_employee_id();
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_yesterday date := v_today - 1;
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

  IF v_record.attendance_date < v_yesterday OR v_record.attendance_date > v_today THEN
    RAISE EXCEPTION 'Night duty can only be added for today or yesterday.';
  END IF;

  IF v_record.status = 'Absent' THEN
    RAISE EXCEPTION 'Cannot add night duty to an Absent record.';
  END IF;

  IF v_record.duty_slot <> 'Day' THEN
    RAISE EXCEPTION 'Night duty is already included for this day (%).', v_record.duty_slot;
  END IF;

  UPDATE public.attendance_records
  SET duty_slot = 'Day + Night'
  WHERE id = p_attendance_id
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

REVOKE ALL ON FUNCTION public.employee_add_night_duty(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.employee_add_night_duty(uuid) TO authenticated;
