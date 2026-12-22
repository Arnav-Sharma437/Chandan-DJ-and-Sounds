-- Chandan DJ & Sounds — Auto-Sync Daily Wage Earnings to Monthly Salary Record
-- Whenever a Daily Wages employee logs attendance (or Admin marks/corrects it),
-- their monthly salary_payments record automatically reflects updated working days & total earnings.

CREATE OR REPLACE FUNCTION public.sync_daily_wage_salary_on_attendance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_emp_id uuid := COALESCE(NEW.employee_id, OLD.employee_id);
  v_att_date date := COALESCE(NEW.attendance_date, OLD.attendance_date);
  v_month date := date_trunc('month', v_att_date)::date;
  v_emp public.employees%ROWTYPE;
  v_working_days numeric(5,1) := 0;
  v_daily_total numeric(10,2) := 0;
  v_existing public.salary_payments%ROWTYPE;
  v_final numeric(10,2) := 0;
  v_pending numeric(10,2) := 0;
  v_status public.salary_status := 'Pending';
  v_actor uuid := COALESCE(NEW.corrected_by, NEW.marked_by, OLD.marked_by, auth.uid());
BEGIN
  SELECT * INTO v_emp FROM public.employees WHERE id = v_emp_id;
  IF NOT FOUND OR v_emp.employee_type <> 'Daily Wages' THEN
    RETURN COALESCE(NEW, OLD);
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
  WHERE ar.employee_id = v_emp_id
    AND date_trunc('month', ar.attendance_date)::date = v_month;

  SELECT * INTO v_existing
  FROM public.salary_payments sp
  WHERE sp.employee_id = v_emp_id
    AND sp.salary_month = v_month
  FOR UPDATE;

  IF FOUND THEN
    v_final := GREATEST(
      v_existing.paid_amount,
      GREATEST(
        0,
        v_daily_total
          + v_existing.night_duty_payment
          + v_existing.petrol_allowance
          + v_existing.approved_expenses_total
          - v_existing.advance_deduction
          - v_existing.fine_deduction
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
      daily_earnings_total = v_daily_total,
      final_salary = v_final,
      pending_amount = v_pending,
      status = v_status
    WHERE id = v_existing.id;
  ELSIF v_daily_total > 0 OR v_working_days > 0 THEN
    IF v_actor IS NOT NULL THEN
      INSERT INTO public.salary_payments (
        employee_id,
        salary_month,
        employee_type_snapshot,
        base_rate_snapshot,
        working_days,
        daily_earnings_total,
        final_salary,
        paid_amount,
        pending_amount,
        status,
        remarks,
        processed_by
      ) VALUES (
        v_emp_id,
        v_month,
        'Daily Wages',
        COALESCE(v_emp.daily_wage, 0),
        v_working_days,
        v_daily_total,
        v_daily_total,
        0,
        v_daily_total,
        'Pending',
        'Auto-calculated from daily attendance',
        v_actor
      );
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_daily_wage_salary_on_attendance ON public.attendance_records;
CREATE TRIGGER trg_sync_daily_wage_salary_on_attendance
  AFTER INSERT OR UPDATE OR DELETE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.sync_daily_wage_salary_on_attendance();
