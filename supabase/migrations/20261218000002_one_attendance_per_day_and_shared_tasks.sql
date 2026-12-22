-- Chandan DJ & Sounds — One Attendance Per Day + Shared Tasks + Employee Self-Photo
-- Additive migration preserving all existing data and privacy RLS.

-- 1. Enforce One Attendance Record Per Employee Per Day (for Employee Check-In RPC & RLS)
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

  -- Strict 1 attendance per day rule (cannot mark twice on the same day, even for another duty slot)
  IF EXISTS (
    SELECT 1 FROM public.attendance_records ar
    WHERE ar.employee_id = v_emp.id
      AND ar.attendance_date = v_today
  ) THEN
    RAISE EXCEPTION 'Attendance already marked for today (%). Only one attendance per day is allowed.', v_today;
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

-- Restrict direct employee attendance_records INSERT to today's date only and max 1 per day
DROP POLICY IF EXISTS attendance_self_insert ON public.attendance_records;
CREATE POLICY attendance_self_insert ON public.attendance_records
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.current_employee_id()
    AND marked_by = auth.uid()
    AND corrected_by IS NULL
    AND corrected_at IS NULL
    AND attendance_date = (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND NOT EXISTS (
      SELECT 1 FROM public.attendance_records ar
      WHERE ar.employee_id = public.current_employee_id()
        AND ar.attendance_date = (now() AT TIME ZONE 'Asia/Kolkata')::date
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

-- 2. Shared Tasks: Anyone (Admin or Employee) can add tasks, and all tasks are visible to everyone
DROP POLICY IF EXISTS tasks_self_select ON public.off_season_tasks;
CREATE POLICY tasks_authenticated_select ON public.off_season_tasks
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS tasks_authenticated_insert ON public.off_season_tasks;
CREATE POLICY tasks_authenticated_insert ON public.off_season_tasks
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS tasks_self_update ON public.off_season_tasks;
CREATE POLICY tasks_self_update ON public.off_season_tasks
  FOR UPDATE TO authenticated
  USING (
    assigned_employee_id = public.current_employee_id()
    OR created_by = auth.uid()
  )
  WITH CHECK (
    assigned_employee_id = public.current_employee_id()
    OR created_by = auth.uid()
  );

-- 3. Privacy-Safe Directory & Shared Tasks RPCs (never exposes phone, salary, or address)
CREATE OR REPLACE FUNCTION public.get_active_staff_directory()
RETURNS TABLE (
  id uuid,
  full_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT e.id, e.full_name
  FROM public.employees e
  WHERE e.status = 'Active'
  ORDER BY e.full_name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_active_staff_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_staff_directory() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_all_shared_tasks()
RETURNS TABLE (
  id uuid,
  title text,
  category public.task_category,
  assigned_employee_id uuid,
  assigned_employee_name text,
  due_date date,
  priority public.task_priority,
  status public.task_status,
  notes text,
  created_by uuid,
  creator_name text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    t.id,
    t.title,
    t.category,
    t.assigned_employee_id,
    e.full_name AS assigned_employee_name,
    t.due_date,
    t.priority,
    t.status,
    t.notes,
    t.created_by,
    COALESCE(
      ce.full_name,
      CASE WHEN p.app_role = 'admin' THEN 'Admin' ELSE p.email END
    ) AS creator_name,
    t.created_at,
    t.updated_at
  FROM public.off_season_tasks t
  LEFT JOIN public.employees e ON e.id = t.assigned_employee_id
  LEFT JOIN public.employees ce ON ce.profile_id = t.created_by
  LEFT JOIN public.profiles p ON p.id = t.created_by
  ORDER BY t.due_date ASC, t.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_all_shared_tasks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_all_shared_tasks() TO authenticated;

-- 4. Strict Database Trigger on attendance_records INSERT:
--    (a) Only today's date (Asia/Kolkata) — no backday, no future date
--    (b) Only 1 attendance record per employee per day
CREATE OR REPLACE FUNCTION public.enforce_strict_attendance_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF NEW.attendance_date <> v_today THEN
    RAISE EXCEPTION 'Backday or future-date attendance is not allowed. Only today (%) can be marked.', v_today;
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

DROP TRIGGER IF EXISTS trg_enforce_strict_attendance_insert ON public.attendance_records;
CREATE TRIGGER trg_enforce_strict_attendance_insert
  BEFORE INSERT ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_strict_attendance_insert();
