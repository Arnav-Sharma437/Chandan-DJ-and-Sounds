-- Ensure authenticated role has required schema, table, and function privileges
-- for Employee Management while keeping RLS strictly enforced and anon/public restricted.

GRANT USAGE ON SCHEMA public TO authenticated;

-- 1. public.employees privileges & RLS
REVOKE ALL ON TABLE public.employees FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.employees TO authenticated;

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employees_admin_all ON public.employees;
CREATE POLICY employees_admin_all ON public.employees
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS employees_self_select ON public.employees;
CREATE POLICY employees_self_select ON public.employees
  FOR SELECT TO authenticated
  USING (id = public.current_employee_id());

-- 2. public.profiles privileges & RLS
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.profiles TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_admin_select ON public.profiles;
CREATE POLICY profiles_admin_select ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_admin() OR id = auth.uid());

-- 3. Security helper function execution privileges
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_employee_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_employee_id() TO authenticated;

-- 4. Private employee-photos Storage bucket & policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-photos', 'employee-photos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS employee_photos_admin_all ON storage.objects;
CREATE POLICY employee_photos_admin_all ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'employee-photos' AND public.is_admin())
  WITH CHECK (bucket_id = 'employee-photos' AND public.is_admin());

DROP POLICY IF EXISTS employee_photos_self_select ON storage.objects;
CREATE POLICY employee_photos_self_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'employee-photos'
    AND (storage.foldername(name))[1] = public.current_employee_id()::text
  );
