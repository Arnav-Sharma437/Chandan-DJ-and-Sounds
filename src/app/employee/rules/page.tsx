"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { SignaturePad } from "@/components/rules/SignaturePad";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import type { DbRulePolicy } from "@/types/operations";

function EmployeeRulesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRequiredGate = searchParams.get("required") === "1";

  const { context, refreshContext } = useEmployeePortal();
  const employee = context?.employee;
  const currentVersion = context?.currentRulesVersion ?? 1;
  const latestAcceptance = context?.latestAcceptance;
  const hasAccepted = context?.hasAcceptedLatestRules ?? false;

  const [rules, setRules] = useState<DbRulePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("rules_policies")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setRules((data ?? []) as DbRulePolicy[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAcceptRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    setError(null);
    setSuccess(null);

    if (!agreed) {
      setError("Please confirm that you have read and agree to all rules.");
      return;
    }
    if (!signatureData || signatureData.trim().length < 20) {
      setError("Please draw your digital signature above before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: insertError } = await supabase
        .from("rule_acceptances")
        .insert({
          employee_id: employee.id,
          rule_version: currentVersion,
          digital_signature: signatureData,
        });

      if (insertError) {
        throw new Error(insertError.message);
      }

      setSuccess(
        `Rules Version ${currentVersion} accepted and digitally signed.`
      );
      await refreshContext();
      if (isRequiredGate) {
        router.replace("/employee");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit rules acceptance."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rules & Digital Agreement"
        description={`Company Rules & Policies (Version ${currentVersion}) — English & Hindi`}
        actions={
          <Badge variant={hasAccepted ? "success" : "warning"}>
            {hasAccepted
              ? `Accepted (v${currentVersion})`
              : `Acceptance Pending (v${currentVersion})`}
          </Badge>
        }
      />

      {isRequiredGate && !hasAccepted && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <ScrollText className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Mandatory Rules Acceptance</p>
            <p className="text-xs text-amber-200/90">
              You must read and digitally sign the latest active rules (Version{" "}
              {currentVersion}) before accessing the rest of your Employee
              Dashboard.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {/* Bilingual Rules List */}
      <div className="space-y-4">
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading active rules...
          </p>
        ) : rules.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No active rules published yet.
            </CardContent>
          </Card>
        ) : (
          rules.map((rule, idx) => (
            <Card key={rule.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    {idx + 1}. {rule.title_en}
                  </CardTitle>
                  <Badge variant="purple">{rule.category}</Badge>
                </div>
                <CardDescription className="text-sm font-medium text-brand-light">
                  {rule.title_hi}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-surface-elevated p-3.5 text-sm text-foreground">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    English
                  </p>
                  <p className="whitespace-pre-line">{rule.content_en}</p>
                </div>
                <div className="rounded-xl bg-surface-elevated p-3.5 text-sm text-foreground">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    हिन्दी (Hindi)
                  </p>
                  <p className="whitespace-pre-line">{rule.content_hi}</p>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Acceptance Status or Digital Signature Form */}
      {hasAccepted && latestAcceptance ? (
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
              Agreement Signed &amp; Verified
            </CardTitle>
            <CardDescription>
              Accepted Version {latestAcceptance.rule_version} on{" "}
              {latestAcceptance.accepted_at.slice(0, 16).replace("T", " ")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="inline-block rounded-xl border border-border bg-slate-950 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={latestAcceptance.digital_signature}
                alt="Your Digital Signature"
                className="h-24 w-auto object-contain"
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Digital Signature &amp; Acceptance</CardTitle>
            <CardDescription>
              Draw your signature below to accept Rules Version {currentVersion}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAcceptRules} className="space-y-4">
              <SignaturePad onSignatureChange={setSignatureData} />

              <label className="flex items-start gap-2.5 text-sm text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-border accent-brand"
                />
                <span>
                  I have read and understood all English and Hindi company rules
                  (Version {currentVersion}) and agree to abide by them.
                </span>
              </label>

              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Submitting Signature..."
                  : `Accept & Sign Rules v${currentVersion}`}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function EmployeeRulesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading rules...
        </div>
      }
    >
      <EmployeeRulesContent />
    </Suspense>
  );
}
