-- Chandan DJ & Sounds — Full Automatic Payroll Sync
-- Automatically syncs:
--   1. Bike Brought (₹40/day) from attendance_records -> petrol_allowances
--   2. Attendance working days & daily earnings
--   3. Petrol Allowance total
--   4. Approved Employee Expenses
--   5. Uniform Fines deduction
--   6. Approved Advance deduction
-- into salary_payments for BOTH Salary and Daily Wages employees.

-- Helper function to recalculate & upsert one employee's monthly salary_payments row
CREATE OR REPLACE FUNCTION public.sync_employee_monthly_salary(
  p_employee_id uuid,
  p_month date,
  p_actor uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_emp public.employees%ROWTYPE;
  v_working_days numeric(5,1) := 0;
  v_daily_total numeric(10,2) := 0;
  v_petrol_total numeric(10,2) := 0;
  v_expenses_total numeric(10,2) := 0;
  v_fines_total numeric(10,2) := 0;
  v_month_recovered numeric(10,2) := 0;
  v_outstanding_adv numeric(10,2) := 0;
  v_advance_deduction numeric(10,2) := 0;
  v_existing public.salary_payments%ROWTYPE;
  v_base_pay numeric(10,2) := 0;
  v_final numeric(10,2) := 0;
  v_pending numeric(10,2) := 0;
  v_status public.salary_status := 'Pending';
  v_actor uuid := COALESCE(
    p_actor,
    auth.uid(),
    (SELECT id FROM public.profiles WHERE app_role = 'admin' LIMIT 1)
  );
BEGIN
  SELECT * INTO v_emp FROM public.employees WHERE id = p_employee_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(SUM(
      CASE
        WHEN ar.status = 'Present' THEN 1.0
        WHEN ar.status = 'Half Day' THEN 0.5
        ELSE 0.0
      END
    ), 0),
    COALESCE(SUM(ar.daily_earning), 0)
  INTO v_working_days, v_daily_total
  FROM public.attendance_records ar
  WHERE ar.employee_id = p_employee_id
    AND date_trunc('month', ar.attendance_date)::date = v_month;

  SELECT COALESCE(SUM(pa.amount), 0)
  INTO v_petrol_total
  FROM public.petrol_allowances pa
  WHERE pa.employee_id = p_employee_id
    AND date_trunc('month', pa.allowance_date)::date = v_month
    AND pa.brought_bike = true
    AND pa.is_qualifying_day = true;

  SELECT COALESCE(SUM(ee.amount), 0)
  INTO v_expenses_total
  FROM public.employee_expenses ee
  WHERE ee.employee_id = p_employee_id
    AND date_trunc('month', ee.expense_date)::date = v_month
    AND ee.status = 'Approved';

  SELECT COALESCE(SUM(uf.amount), 0)
  INTO v_fines_total
  FROM public.uniform_fines uf
  WHERE uf.employee_id = p_employee_id
    AND date_trunc('month', uf.fine_date)::date = v_month
    AND uf.status <> 'Waived';

  SELECT * INTO v_existing
  FROM public.salary_payments sp
  WHERE sp.employee_id = p_employee_id
    AND sp.salary_month = v_month
  FOR UPDATE;

  IF FOUND THEN
    SELECT COALESCE(SUM(ar.recovered_amount), 0)
    INTO v_month_recovered
    FROM public.advance_recoveries ar
    WHERE ar.salary_payment_id = v_existing.id;
  ELSE
    v_month_recovered := 0;
  END IF;

  SELECT COALESCE(SUM(GREATEST(0, COALESCE(ap.approved_amount, ap.requested_amount) - ap.recovered_amount)), 0)
  INTO v_outstanding_adv
  FROM public.advance_payments ap
  WHERE ap.employee_id = p_employee_id
    AND ap.status IN ('Approved', 'Partially Recovered');

  v_advance_deduction := v_month_recovered + v_outstanding_adv;

  IF v_emp.employee_type = 'Salary' THEN
    v_base_pay := COALESCE(v_emp.monthly_salary, 0);
  ELSE
    v_base_pay := v_daily_total;
  END IF;

  IF FOUND THEN
    v_final := GREATEST(
      v_existing.paid_amount,
      GREATEST(
        0,
        v_base_pay
          + v_existing.night_duty_payment
          + v_petrol_total
          + v_expenses_total
          - v_advance_deduction
          - v_fines_total
      )
    );
    v_pending := v_final - v_existing.paid_amount;
    v_status := CASE
      WHEN v_pending = 0 AND v_final > 0 THEN 'Paid'::public.salary_status
      WHEN v_existing.paid_amount > 0 THEN 'Partial'::public.salary_status
      ELSE 'Pending'::public.salary_status
    END;

    UPDATE public.salary_payments
    SET
      working_days = v_working_days,
      daily_earnings_total = CASE WHEN v_emp.employee_type = 'Daily Wages' THEN v_daily_total ELSE 0 END,
      petrol_allowance = v_petrol_total,
      approved_expenses_total = v_expenses_total,
      advance_deduction = v_advance_deduction,
      fine_deduction = v_fines_total,
      final_salary = v_final,
      pending_amount = v_pending,
      status = v_status
    WHERE id = v_existing.id;
  ELSIF (v_working_days > 0 OR v_petrol_total > 0 OR v_expenses_total > 0 OR v_fines_total > 0 OR v_advance_deduction > 0) AND v_actor IS NOT NULL THEN
    v_final := GREATEST(
      0,
      v_base_pay
        + v_petrol_total
        + v_expenses_total
        - v_advance_deduction
        - v_fines_total
    );

    INSERT INTO public.salary_payments (
      employee_id,
      salary_month,
      employee_type_snapshot,
      base_rate_snapshot,
      working_days,
      daily_earnings_total,
      petrol_allowance,
      approved_expenses_total,
      advance_deduction,
      fine_deduction,
      final_salary,
      paid_amount,
      pending_amount,
      status,
      remarks,
      processed_by
    ) VALUES (
      p_employee_id,
      v_month,
      v_emp.employee_type,
      CASE WHEN v_emp.employee_type = 'Salary' THEN COALESCE(v_emp.monthly_salary, 0) ELSE COALESCE(v_emp.daily_wage, 0) END,
      v_working_days,
      CASE WHEN v_emp.employee_type = 'Daily Wages' THEN v_daily_total ELSE 0 END,
      v_petrol_total,
      v_expenses_total,
      v_advance_deduction,
      v_fines_total,
      v_final,
      0,
      v_final,
      'Pending',
      'Auto-calculated payroll',
      v_actor
    );
  END IF;
END;
$$;

-- 1. Attendance trigger: also auto-sync Bike Brought (₹40) -> petrol_allowances, then sync salary
CREATE OR REPLACE FUNCTION public.sync_daily_wage_salary_on_attendance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := COALESCE(NEW.employee_id, OLD.employee_id);
  v_att_date date := COALESCE(NEW.attendance_date, OLD.attendance_date);
  v_actor uuid := COALESCE(NEW.corrected_by, NEW.marked_by, OLD.marked_by, auth.uid());
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') AND v_actor IS NOT NULL THEN
    IF NEW.bike_brought = true AND NEW.status IN ('Present', 'Half Day') THEN
      INSERT INTO public.petrol_allowances (
        employee_id,
        allowance_date,
        brought_bike,
        is_qualifying_day,
        amount,
        notes,
        managed_by
      ) VALUES (
        NEW.employee_id,
        NEW.attendance_date,
        true,
        true,
        40.00,
        'Auto-synced from attendance bike check-in',
        v_actor
      )
      ON CONFLICT (employee_id, allowance_date) DO UPDATE
      SET
        brought_bike = true,
        is_qualifying_day = true,
        amount = 40.00;
    ELSIF TG_OP = 'UPDATE' AND (OLD.bike_brought = true AND (NEW.bike_brought = false OR NEW.status = 'Absent')) THEN
      UPDATE public.petrol_allowances
      SET
        brought_bike = false,
        amount = 0.00
      WHERE employee_id = NEW.employee_id
        AND allowance_date = NEW.attendance_date;
    END IF;
  END IF;

  PERFORM public.sync_employee_monthly_salary(v_emp_id, v_att_date, v_actor);
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 2. Trigger on petrol_allowances
CREATE OR REPLACE FUNCTION public.trg_fn_sync_salary_petrol()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.sync_employee_monthly_salary(
    COALESCE(NEW.employee_id, OLD.employee_id),
    COALESCE(NEW.allowance_date, OLD.allowance_date),
    COALESCE(NEW.managed_by, OLD.managed_by, auth.uid())
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_salary_on_petrol ON public.petrol_allowances;
CREATE TRIGGER trg_sync_salary_on_petrol
  AFTER INSERT OR UPDATE OR DELETE ON public.petrol_allowances
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_salary_petrol();

-- 3. Trigger on uniform_fines
CREATE OR REPLACE FUNCTION public.trg_fn_sync_salary_fine()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.sync_employee_monthly_salary(
    COALESCE(NEW.employee_id, OLD.employee_id),
    COALESCE(NEW.fine_date, OLD.fine_date),
    COALESCE(NEW.issued_by, OLD.issued_by, auth.uid())
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_salary_on_fine ON public.uniform_fines;
CREATE TRIGGER trg_sync_salary_on_fine
  AFTER INSERT OR UPDATE OR DELETE ON public.uniform_fines
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_salary_fine();

-- 4. Trigger on employee_expenses
CREATE OR REPLACE FUNCTION public.trg_fn_sync_salary_expense()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.sync_employee_monthly_salary(
    COALESCE(NEW.employee_id, OLD.employee_id),
    COALESCE(NEW.expense_date, OLD.expense_date),
    COALESCE(NEW.reviewed_by, OLD.reviewed_by, auth.uid())
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_salary_on_expense ON public.employee_expenses;
CREATE TRIGGER trg_sync_salary_on_expense
  AFTER INSERT OR UPDATE OR DELETE ON public.employee_expenses
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_salary_expense();

-- 5. Trigger on advance_payments
CREATE OR REPLACE FUNCTION public.trg_fn_sync_salary_advance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_month date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  PERFORM public.sync_employee_monthly_salary(
    COALESCE(NEW.employee_id, OLD.employee_id),
    COALESCE(NEW.advance_date, OLD.advance_date, v_month),
    COALESCE(NEW.approved_by, NEW.created_by, OLD.created_by, auth.uid())
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_salary_on_advance ON public.advance_payments;
CREATE TRIGGER trg_sync_salary_on_advance
  AFTER INSERT OR UPDATE OR DELETE ON public.advance_payments
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_sync_salary_advance();
