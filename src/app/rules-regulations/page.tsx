"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSignature,
  Languages,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { SignaturePad } from "@/components/rules/SignaturePad";
import { createClient } from "@/lib/supabase/client";
import { createNotifications } from "@/lib/supabase/notifications";
import {
  DEFAULT_BILINGUAL_RULES,
  type DbRuleAcceptance,
  type DbRuleCategory,
  type DbRulePolicy,
  type SimpleEmployeeOption,
} from "@/types/operations";

const RULE_CATEGORIES: DbRuleCategory[] = [
  "Attendance",
  "Leave",
  "Uniform & Conduct",
  "Equipment Care",
  "Payments",
  "General",
];

export default function RulesRegulationsPage() {
  const [rules, setRules] = useState<DbRulePolicy[]>([]);
  const [acceptances, setAcceptances] = useState<DbRuleAcceptance[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployeeOption[]>([]);
  const [currentVersion, setCurrentVersion] = useState(1);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"rules" | "acceptances">("rules");
  const [langView, setLangView] = useState<"both" | "en" | "hi">("both");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<DbRulePolicy | null>(null);
  const [ruleKey, setRuleKey] = useState("");
  const [ruleCategory, setRuleCategory] = useState<DbRuleCategory>("General");
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [contentHi, setContentHi] = useState("");

  const [previewSignOpen, setPreviewSignOpen] = useState(false);
  const [previewEmployeeId, setPreviewEmployeeId] = useState("");
  const [signatureData, setSignatureData] = useState("");

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [rulesRes, accRes, empRes, setRes] = await Promise.all([
      supabase
        .from("rules_policies")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("rule_acceptances")
        .select("*, employee:employees(id, employee_code, full_name)")
        .order("accepted_at", { ascending: false }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, status")
        .order("full_name", { ascending: true }),
      supabase
        .from("app_settings")
        .select("current_rules_version")
        .eq("singleton_key", true)
        .maybeSingle(),
    ]);

    if (rulesRes.error) throw new Error(rulesRes.error.message);
    if (accRes.error) throw new Error(accRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);
    if (setRes.error) throw new Error(setRes.error.message);

    return {
      rules: (rulesRes.data ?? []) as DbRulePolicy[],
      acceptances: (accRes.data ?? []) as DbRuleAcceptance[],
      employees: (empRes.data ?? []) as SimpleEmployeeOption[],
      version: setRes.data?.current_rules_version ?? 1,
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setRules(res.rules);
      setAcceptances(res.acceptances);
      setEmployees(res.employees);
      setCurrentVersion(res.version);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load rules & policies."
      );
    } finally {
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    let cancelled = false;
    loadData()
      .then((res) => {
        if (!cancelled) {
          setRules(res.rules);
          setAcceptances(res.acceptances);
          setEmployees(res.employees);
          setCurrentVersion(res.version);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load rules & policies."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleSeedDefaultRules = async () => {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const rows = DEFAULT_BILINGUAL_RULES.map((r) => ({
        ...r,
        version: currentVersion,
        is_active: true,
        published_by: user.id,
      }));

      const { error: upsertErr } = await supabase
        .from("rules_policies")
        .upsert(rows, { onConflict: "rule_key" });

      if (upsertErr) throw new Error(upsertErr.message);

      await refreshData();
      showSuccess("Loaded all 11 bilingual Chandan DJ & Sounds rules.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed rules.");
    } finally {
      setBusy(false);
    }
  };

  const handlePublishNewVersion = async () => {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const nextVersion = currentVersion + 1;

      const { error: setErr } = await supabase
        .from("app_settings")
        .update({ current_rules_version: nextVersion })
        .eq("singleton_key", true);

      if (setErr) throw new Error(setErr.message);

      const { error: ruleErr } = await supabase
        .from("rules_policies")
        .update({ version: nextVersion })
        .eq("is_active", true);

      if (ruleErr) throw new Error(ruleErr.message);

      await createNotifications({
        recipientProfileIds: employees.map((e) => e.profile_id),
        title: `Rules Updated (v${nextVersion}) — Re-acceptance Required`,
        message: `Chandan DJ & Sounds rules have been updated to Version ${nextVersion}. Please review and sign the digital agreement.`,
        type: "rules_update",
        entityType: "app_settings",
      });

      await refreshData();
      showSuccess(
        `Published Rules Version v${nextVersion} and notified employees.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to publish new version."
      );
    } finally {
      setBusy(false);
    }
  };

  const openRuleModal = (rule?: DbRulePolicy) => {
    if (rule) {
      setEditingRule(rule);
      setRuleKey(rule.rule_key);
      setRuleCategory(rule.category);
      setTitleEn(rule.title_en);
      setTitleHi(rule.title_hi);
      setContentEn(rule.content_en);
      setContentHi(rule.content_hi);
    } else {
      setEditingRule(null);
      setRuleKey(`rule-${Date.now()}`);
      setRuleCategory("General");
      setTitleEn("");
      setTitleHi("");
      setContentEn("");
      setContentHi("");
    }
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const payload = {
        rule_key: ruleKey.trim(),
        category: ruleCategory,
        title_en: titleEn.trim(),
        title_hi: titleHi.trim(),
        content_en: contentEn.trim(),
        content_hi: contentHi.trim(),
        version: currentVersion,
        is_active: true,
        published_by: user.id,
      };

      if (editingRule) {
        const { error: updErr } = await supabase
          .from("rules_policies")
          .update(payload)
          .eq("id", editingRule.id);
        if (updErr) throw new Error(updErr.message);
      } else {
        const { error: insErr } = await supabase
          .from("rules_policies")
          .insert(payload);
        if (insErr) throw new Error(insErr.message);
      }

      setRuleModalOpen(false);
      await refreshData();
      showSuccess(editingRule ? "Rule updated." : "New rule added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rule.");
    } finally {
      setBusy(false);
    }
  };

  const handleDigitalSignatureSubmit = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError(null);
    if (!previewEmployeeId) {
      setError("Select an employee to record digital acceptance.");
      return;
    }
    if (!signatureData.trim()) {
      setError("Please draw a digital signature before submitting.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: insErr } = await supabase
        .from("rule_acceptances")
        .insert({
          employee_id: previewEmployeeId,
          rule_version: currentVersion,
          digital_signature: signatureData,
        });

      if (insErr) {
        if (insErr.code === "23505") {
          throw new Error(
            `This employee has already accepted Rules Version v${currentVersion}.`
          );
        }
        throw new Error(insErr.message);
      }

      setPreviewSignOpen(false);
      setSignatureData("");
      await refreshData();
      showSuccess(`Digital agreement recorded for v${currentVersion}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save signature."
      );
    } finally {
      setBusy(false);
    }
  };

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      const matchesCat =
        categoryFilter === "ALL" || r.category === categoryFilter;
      const matchesSearch =
        !q ||
        r.title_en.toLowerCase().includes(q) ||
        r.title_hi.toLowerCase().includes(q) ||
        r.content_en.toLowerCase().includes(q) ||
        r.content_hi.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [rules, search, categoryFilter]);

  const employeeAcceptanceRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .map((emp) => {
        const match = acceptances.find(
          (a) =>
            a.employee_id === emp.id && a.rule_version === currentVersion
        );
        return {
          employeeId: emp.id,
          employeeCode: emp.employee_code,
          employeeName: emp.full_name,
          accepted: Boolean(match),
          acceptedAt: match?.accepted_at ?? null,
          signature: match?.digital_signature ?? null,
          version: currentVersion,
        };
      })
      .filter(
        (row) =>
          !q ||
          row.employeeName.toLowerCase().includes(q) ||
          row.employeeCode.toLowerCase().includes(q)
      );
  }, [employees, acceptances, currentVersion, search]);

  const acceptedCount = employeeAcceptanceRows.filter((r) => r.accepted).length;

  const acceptanceColumns: Column<(typeof employeeAcceptanceRows)[number]>[] =
    [
      {
        key: "employee",
        header: "Employee",
        render: (r) => (
          <div>
            <p className="font-semibold text-foreground">{r.employeeName}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {r.employeeCode}
            </p>
          </div>
        ),
      },
      {
        key: "version",
        header: "Version",
        align: "center",
        render: (r) => <Badge variant="purple">v{r.version}</Badge>,
      },
      {
        key: "status",
        header: "Agreement Status",
        align: "center",
        render: (r) => (
          <Badge variant={r.accepted ? "success" : "warning"}>
            {r.accepted ? "Accepted" : "Pending Sign-off"}
          </Badge>
        ),
      },
      {
        key: "acceptedAt",
        header: "Accepted At",
        render: (r) => (
          <span className="font-mono text-xs text-muted-foreground">
            {r.acceptedAt
              ? new Date(r.acceptedAt).toLocaleString("en-IN")
              : "—"}
          </span>
        ),
      },
      {
        key: "signature",
        header: "Digital Signature",
        align: "right",
        render: (r) =>
          r.signature?.startsWith("data:image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={r.signature}
              alt={`${r.employeeName} signature`}
              className="ml-auto h-9 w-24 rounded border border-border bg-surface-elevated object-contain p-0.5"
            />
          ) : r.signature ? (
            <span className="font-mono text-xs text-violet-300">
              {r.signature}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Not signed</span>
          ),
      },
    ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rules & Digital Agreement"
        description={`Bilingual English & Hindi company rules (Active Version: v${currentVersion}).`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshData()}
              disabled={loading || busy}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            {rules.length === 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleSeedDefaultRules()}
                disabled={busy}
              >
                Load 11 Standard Rules
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreviewEmployeeId(employees[0]?.id ?? "");
                setSignatureData("");
                setPreviewSignOpen(true);
              }}
            >
              <FileSignature className="h-4 w-4" />
              Record Signature
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handlePublishNewVersion()}
              disabled={busy}
            >
              <Send className="h-4 w-4" />
              Publish v{currentVersion + 1}
            </Button>
            <Button size="sm" onClick={() => openRuleModal()}>
              <Plus className="h-4 w-4" />
              Add Rule
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Version"
          value={`v${currentVersion}`}
          subtitle="Requires employee re-acceptance on bump"
          icon={ShieldCheck}
          tone="purple"
        />
        <StatCard
          label="Active Rules"
          value={rules.length}
          subtitle="Bilingual English + Hindi"
          icon={Languages}
          tone="sky"
        />
        <StatCard
          label="Staff Accepted"
          value={`${acceptedCount} / ${employees.length}`}
          subtitle={`Signed v${currentVersion}`}
          icon={FileSignature}
          tone="emerald"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "rules" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("rules")}
          >
            Bilingual Rules ({filteredRules.length})
          </Button>
          <Button
            variant={activeTab === "acceptances" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("acceptances")}
          >
            Acceptance Status ({acceptedCount}/{employees.length})
          </Button>
        </div>

        {activeTab === "rules" && (
          <div className="flex items-center gap-1.5">
            {(["both", "en", "hi"] as const).map((mode) => (
              <Button
                key={mode}
                variant={langView === mode ? "primary" : "secondary"}
                size="sm"
                onClick={() => setLangView(mode)}
              >
                {mode === "both"
                  ? "EN + हिंदी"
                  : mode === "en"
                    ? "English"
                    : "हिंदी"}
              </Button>
            ))}
          </div>
        )}
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          activeTab === "rules"
            ? "Search rules in English or Hindi..."
            : "Search employee name or code..."
        }
        filterValue={activeTab === "rules" ? categoryFilter : undefined}
        onFilterChange={
          activeTab === "rules" ? setCategoryFilter : undefined
        }
        filterOptions={
          activeTab === "rules"
            ? [
                { label: "All", value: "ALL" },
                ...RULE_CATEGORIES.map((c) => ({ label: c, value: c })),
              ]
            : undefined
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading rules &amp; acceptances from Supabase...
        </div>
      ) : activeTab === "rules" ? (
        filteredRules.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="text-sm text-muted-foreground">
              No rules in Supabase yet. Click &ldquo;Load 11 Standard Rules&rdquo;
              or &ldquo;Add Rule&rdquo;.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredRules.map((rule) => (
              <Card key={rule.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="purple">{rule.category}</Badge>
                      <Badge variant="default">v{rule.version}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openRuleModal(rule)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  </div>
                  {(langView === "both" || langView === "en") && (
                    <>
                      <CardTitle>{rule.title_en}</CardTitle>
                      <CardDescription>{rule.content_en}</CardDescription>
                    </>
                  )}
                </CardHeader>
                {(langView === "both" || langView === "hi") && (
                  <CardContent>
                    <div className="rounded-lg border border-border bg-surface-elevated/60 p-3 text-xs space-y-1">
                      <p className="font-semibold text-violet-200">
                        {rule.title_hi}
                      </p>
                      <p className="text-muted-foreground">{rule.content_hi}</p>
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )
      ) : (
        <DataTable
          columns={acceptanceColumns}
          data={employeeAcceptanceRows}
          keyExtractor={(r) => r.employeeId}
        />
      )}

      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-lg font-semibold text-foreground">
                {editingRule ? "Edit Bilingual Rule" : "Add Bilingual Rule"}
              </h2>
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Rule Key *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingRule)}
                    value={ruleKey}
                    onChange={(e) => setRuleKey(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Category *
                  </label>
                  <select
                    value={ruleCategory}
                    onChange={(e) =>
                      setRuleCategory(e.target.value as DbRuleCategory)
                    }
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                  >
                    {RULE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    English Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Hindi Title (हिंदी शीर्षक) *
                  </label>
                  <input
                    type="text"
                    required
                    value={titleHi}
                    onChange={(e) => setTitleHi(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  English Content *
                </label>
                <textarea
                  rows={2}
                  required
                  value={contentEn}
                  onChange={(e) => setContentEn(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Hindi Content (हिंदी विवरण) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={contentHi}
                  onChange={(e) => setContentHi(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRuleModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? "Saving..." : "Save Rule"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewSignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Digital Agreement Acceptance (v{currentVersion})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Draws signature on screen and saves to rule_acceptances.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSignOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleDigitalSignatureSubmit}
              className="space-y-4 p-6"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Employee *
                </label>
                <select
                  required
                  value={previewEmployeeId}
                  onChange={(e) => setPreviewEmployeeId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="" disabled>
                    Select employee...
                  </option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </option>
                  ))}
                </select>
              </div>

              <SignaturePad onSignatureChange={setSignatureData} />

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreviewSignOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? "Submitting..." : "Accept & Sign Agreement"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
