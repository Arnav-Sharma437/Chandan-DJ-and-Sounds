-- Allow unauthenticated (anon) visitors on the pre-login Rules screen
-- to read active bilingual rules and current_rules_version.
-- Rule acceptances remain strictly authenticated-only.

GRANT SELECT ON public.rules_policies TO anon;
GRANT SELECT ON public.app_settings TO anon;

DROP POLICY IF EXISTS rules_anon_select ON public.rules_policies;
CREATE POLICY rules_anon_select ON public.rules_policies
  FOR SELECT TO anon USING (is_active = true);

DROP POLICY IF EXISTS settings_anon_select ON public.app_settings;
CREATE POLICY settings_anon_select ON public.app_settings
  FOR SELECT TO anon USING (true);
