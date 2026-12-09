"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, CheckCircle2, Save } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import type { DbAppSettings } from "@/types/operations";

export default function SettingsPage() {
  const [settings, setSettings] = useState<DbAppSettings | null>(null);
  const [companyName, setCompanyName] = useState("Chandan DJ & Sounds");
  const [peakSeason, setPeakSeason] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    const supabase = createClient();
    const { data, error: fetchErr } = await supabase
      .from("app_settings")
      .select("*")
      .eq("singleton_key", true)
      .single();

    if (fetchErr) throw new Error(fetchErr.message);
    return data as DbAppSettings;
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSettings()
      .then((res) => {
        if (!cancelled) {
          setSettings(res);
          setCompanyName(res.company_name);
          setPeakSeason(res.peak_season_active);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load settings."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadSettings]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("app_settings")
        .update({
          company_name: companyName.trim() || "Chandan DJ & Sounds",
          peak_season_active: peakSeason,
        })
        .eq("singleton_key", true);

      if (updErr) throw new Error(updErr.message);

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Live Supabase configuration for Chandan DJ & Sounds confirmed client rules."
        actions={
          <Button size="sm" onClick={() => void handleSave()} disabled={saving || loading}>
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                Saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Changes"}
              </>
            )}
          </Button>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {saved && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>Settings saved to Supabase app_settings.</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading settings from Supabase...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Business Profile &amp; Season Mode</CardTitle>
              <CardDescription>
                Organization name and active season control
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Company Name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/70 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Peak Wedding Season Mode
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Enforces season leave restrictions across Leave Management
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPeakSeason((p) => !p)}
                  className="cursor-pointer"
                >
                  <Badge variant={peakSeason ? "success" : "default"}>
                    {peakSeason ? "Peak Season Active" : "Off-Season"}
                  </Badge>
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Confirmed Client Policy Constants</CardTitle>
              <CardDescription>
                Enforced at the PostgreSQL constraint &amp; RLS level
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-4 py-2.5">
                <span className="text-muted-foreground">
                  Fixed Petrol Allowance (Own Bike)
                </span>
                <Badge variant="purple">
                  ₹{settings?.petrol_allowance_per_day ?? 40} / day
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-4 py-2.5">
                <span className="text-muted-foreground">
                  Uniform Violation Fine
                </span>
                <Badge variant="danger">
                  ₹{settings?.uniform_fine_amount ?? 100} fixed
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-4 py-2.5">
                <span className="text-muted-foreground">
                  Monthly Paid Leave Quota
                </span>
                <Badge variant="info">
                  {settings?.monthly_paid_leaves ?? 3} / month (No Carry-Fwd)
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-4 py-2.5">
                <span className="text-muted-foreground">
                  Monthly Salary Payment Window
                </span>
                <Badge variant="success">
                  {settings?.salary_window_start_day ?? 1}st –{" "}
                  {settings?.salary_window_end_day ?? 5}th of month
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-4 py-2.5">
                <span className="text-muted-foreground">
                  Active Rules Agreement Version
                </span>
                <Badge variant="purple">
                  v{settings?.current_rules_version ?? 1}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
