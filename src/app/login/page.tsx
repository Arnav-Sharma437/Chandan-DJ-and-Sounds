"use client";

import {
  Suspense,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Disc3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { SignaturePad } from "@/components/rules/SignaturePad";
import { createClient } from "@/lib/supabase/client";
import { APP_CONFIG } from "@/lib/constants";
import {
  DEFAULT_BILINGUAL_RULES,
  type DbRuleCategory,
} from "@/types/operations";

const PENDING_ACCEPTANCE_STORAGE_KEY = "chandan_pending_rules_acceptance";

interface DisplayRule {
  id: string;
  category: DbRuleCategory;
  title_en: string;
  title_hi: string;
  content_en: string;
  content_hi: string;
}

interface PendingRulesAcceptance {
  signatureData: string;
  acceptedVersion: number;
  acceptedAt: string;
}

function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "");
  if (/^\+\d{10,15}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

function LoginPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const errorParam = searchParams.get("error");
  const initialError =
    errorParam === "inactive"
      ? "Your employee account is marked Inactive. Please contact Admin."
      : errorParam === "unauthorized"
      ? "Access denied. Only authorized staff or admin accounts can access this portal."
      : null;

  const initialMode =
    searchParams.get("mode") === "admin" ? "admin" : "employee";

  const [mode, setMode] = useState<"employee" | "admin">(initialMode);
  const [employeeStep, setEmployeeStep] = useState<"rules" | "otp">("rules");

  // Rules-First state
  const [rules, setRules] = useState<DisplayRule[]>(() =>
    DEFAULT_BILINGUAL_RULES.map((r) => ({ id: r.rule_key, ...r }))
  );
  const [rulesVersion, setRulesVersion] = useState<number>(1);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [pendingAcceptance, setPendingAcceptance] =
    useState<PendingRulesAcceptance | null>(null);

  // Employee Mobile OTP state
  const [phoneInput, setPhoneInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  // Admin Email/Password state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);

  const [error, setError] = useState<string | null>(initialError);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("rules_policies")
        .select("id, category, title_en, title_hi, content_en, content_hi")
        .eq("is_active", true)
        .order("created_at", { ascending: true }),
      supabase
        .from("app_settings")
        .select("current_rules_version")
        .eq("singleton_key", true)
        .maybeSingle(),
    ])
      .then(([rulesRes, settingsRes]) => {
        if (cancelled) return;
        if (rulesRes.data && rulesRes.data.length > 0) {
          setRules(rulesRes.data as DisplayRule[]);
        }
        if (settingsRes.data?.current_rules_version) {
          setRulesVersion(settingsRes.data.current_rules_version);
        }
        setRulesLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setRulesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAcceptRulesAndContinue = () => {
    setError(null);
    if (!agreed) {
      setError(
        "Please read and check the confirmation box to accept all Rules & Regulations."
      );
      return;
    }
    if (!signatureData || signatureData.trim().length < 20) {
      setError("Please draw your digital signature before continuing.");
      return;
    }

    const payload: PendingRulesAcceptance = {
      signatureData,
      acceptedVersion: rulesVersion,
      acceptedAt: new Date().toISOString(),
    };

    try {
      sessionStorage.setItem(
        PENDING_ACCEPTANCE_STORAGE_KEY,
        JSON.stringify(payload)
      );
    } catch {
      // Ignore storage quota issues; React state holds it as primary
    }

    setPendingAcceptance(payload);
    setEmployeeStep("otp");
  };

  const handleSendOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setOtpMessage(null);

    if (!pendingAcceptance) {
      setEmployeeStep("rules");
      setError("Please accept the Rules & Regulations and sign first.");
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phoneInput);
    if (!normalizedPhone) {
      setError(
        "Enter a valid 10-digit mobile number (e.g. 9876543210) or E.164 format (+91...)."
      );
      return;
    }

    setSendingOtp(true);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        phone: normalizedPhone,
        options: {
          shouldCreateUser: false,
        },
      });

      if (otpError) {
        const lower = otpError.message.toLowerCase();
        if (lower.includes("signups not allowed")) {
          setError(
            "This mobile number is not registered for Employee Portal access. Contact Admin to register and provision your mobile number."
          );
        } else {
          setError(otpError.message);
        }
        return;
      }

      setOtpSent(true);
      setOtpMessage(
        `OTP sent to ${normalizedPhone}. Enter the 6-digit code below.`
      );
    } catch {
      setError("Unable to send OTP right now. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    let activeAcceptance = pendingAcceptance;
    if (!activeAcceptance) {
      try {
        const stored = sessionStorage.getItem(PENDING_ACCEPTANCE_STORAGE_KEY);
        if (stored) {
          activeAcceptance = JSON.parse(stored) as PendingRulesAcceptance;
        }
      } catch {
        activeAcceptance = null;
      }
    }

    if (!activeAcceptance?.signatureData) {
      setEmployeeStep("rules");
      setError(
        "Rules acceptance & signature are required before completing login."
      );
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phoneInput);
    if (!normalizedPhone) {
      setError("Invalid mobile number.");
      return;
    }

    const cleanedOtp = otpCode.trim();
    if (!/^\d{4,8}$/.test(cleanedOtp)) {
      setError("Please enter the valid OTP received on your mobile.");
      return;
    }

    setVerifyingOtp(true);
    try {
      const supabase = createClient();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        phone: normalizedPhone,
        token: cleanedOtp,
        type: "sms",
      });

      if (verifyError || !data.user) {
        setError(verifyError?.message ?? "Invalid or expired OTP.");
        setVerifyingOtp(false);
        return;
      }

      // 1. Verify profile role is employee
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("app_role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || profile?.app_role !== "employee") {
        await supabase.auth.signOut();
        setError(
          "Access denied. This mobile login is restricted to authorized Employee accounts."
        );
        setVerifyingOtp(false);
        return;
      }

      // 2. Verify linked employee exists and is Active
      const { data: employeeRecord, error: empError } = await supabase
        .from("employees")
        .select("id, status")
        .eq("profile_id", data.user.id)
        .maybeSingle();

      if (empError || !employeeRecord?.id) {
        await supabase.auth.signOut();
        setError(
          "Access denied. No employee record is linked to this account."
        );
        setVerifyingOtp(false);
        return;
      }

      if (employeeRecord.status !== "Active") {
        await supabase.auth.signOut();
        setError(
          "Access denied. Your employee account is Inactive. Please contact Admin."
        );
        setVerifyingOtp(false);
        return;
      }

      // 3. Fetch authoritative current_rules_version & save confirmed acceptance
      const { data: settingsRow } = await supabase
        .from("app_settings")
        .select("current_rules_version")
        .eq("singleton_key", true)
        .maybeSingle();

      const authoritativeVersion =
        settingsRow?.current_rules_version ?? rulesVersion;

      const { data: existingAcceptance } = await supabase
        .from("rule_acceptances")
        .select("id")
        .eq("employee_id", employeeRecord.id)
        .eq("rule_version", authoritativeVersion)
        .maybeSingle();

      if (!existingAcceptance) {
        const { error: acceptError } = await supabase
          .from("rule_acceptances")
          .insert({
            employee_id: employeeRecord.id,
            rule_version: authoritativeVersion,
            digital_signature: activeAcceptance.signatureData,
          });

        if (acceptError && acceptError.code !== "23505") {
          setError(
            `Signed in, but failed to save rules agreement: ${acceptError.message}`
          );
          setVerifyingOtp(false);
          return;
        }
      }

      try {
        sessionStorage.removeItem(PENDING_ACCEPTANCE_STORAGE_KEY);
      } catch {
        // Ignore
      }

      router.replace("/employee");
      router.refresh();
    } catch {
      setError("Unable to verify OTP right now. Please try again.");
      setVerifyingOtp(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setAdminLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError || !data.user) {
        setError(signInError?.message ?? "Invalid email or password.");
        setAdminLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("app_role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || profile?.app_role !== "admin") {
        await supabase.auth.signOut();
        setError(
          "Access denied. Admin email login is restricted to Administrator accounts."
        );
        setAdminLoading(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
      setAdminLoading(false);
    }
  };

  // Admin Email/Password Login View
  if (mode === "admin") {
    return (
      <Card className="w-full max-w-md border-border/90 shadow-2xl shadow-black/40">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-brand/30">
            <Disc3 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <div className="flex justify-center">
              <Badge variant="purple">
                <ShieldCheck className="h-3 w-3" />
                Admin Portal
              </Badge>
            </div>
            <CardTitle className="pt-1 text-xl font-bold">
              {APP_CONFIG.name}
            </CardTitle>
            <CardDescription>
              Sign in with your Administrator email and password.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="text-xs font-medium text-muted-foreground"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@chandandjsounds.com"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="text-xs font-medium text-muted-foreground"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={adminLoading}
              className="w-full"
              size="lg"
            >
              {adminLoading
                ? "Verifying Access..."
                : "Sign In to Admin Dashboard"}
            </Button>
          </form>

          <div className="border-t border-border pt-3 text-center">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode("employee");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-light hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Employee Rules &amp; Mobile OTP Login
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Employee Step 1: Rules & Regulations (Before Login)
  if (employeeStep === "rules") {
    return (
      <Card className="w-full max-w-3xl border-border/90 shadow-2xl shadow-black/40">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-brand/30">
                <Disc3 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg font-bold">
                    {APP_CONFIG.name}
                  </CardTitle>
                  <Badge variant="purple">Rules v{rulesVersion}</Badge>
                </div>
                <CardDescription>
                  Step 1 of 2: Read &amp; Accept Rules &amp; Regulations before
                  Employee Login
                </CardDescription>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setError(null);
                setMode("admin");
              }}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Login
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Active Bilingual Rules */}
          <div className="max-h-[42vh] space-y-3 overflow-y-auto rounded-xl border border-border bg-surface-elevated/50 p-3.5 pr-2">
            {rulesLoading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading active Rules &amp; Regulations...
              </p>
            ) : (
              rules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-border bg-surface p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {idx + 1}. {rule.title_en}
                    </p>
                    <Badge variant="purple">{rule.category}</Badge>
                  </div>
                  <p className="text-xs font-medium text-brand-light">
                    {rule.title_hi}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 pt-1 md:grid-cols-2">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {rule.content_en}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {rule.content_hi}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Digital Signature & Acceptance */}
          <div className="space-y-3 rounded-xl border border-border bg-surface-elevated/40 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ScrollText className="h-4 w-4 text-brand-light" />
              Digital Signature Required
            </div>

            <SignaturePad onSignatureChange={setSignatureData} />

            <label className="flex items-start gap-2.5 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-brand"
              />
              <span>
                I have read and understood all Hindi &amp; English Rules and
                Regulations (Version {rulesVersion}) and agree to abide by them.
                मैं सभी नियमों और शर्तों को पढ़कर स्वीकार करता/करती हूँ।
              </span>
            </label>

            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={handleAcceptRulesAndContinue}
            >
              Accept &amp; Continue to Mobile OTP Login
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Employee Step 2: Mobile OTP Login (only revealed after rules acceptance + signature)
  return (
    <Card className="w-full max-w-md border-border/90 shadow-2xl shadow-black/40">
      <CardHeader className="space-y-3 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-brand/30">
          <Phone className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <div className="flex justify-center">
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" />
              Rules v{rulesVersion} Accepted &amp; Signed
            </Badge>
          </div>
          <CardTitle className="pt-1 text-xl font-bold">
            Employee Mobile OTP Login
          </CardTitle>
          <CardDescription>
            Step 2 of 2: Enter your registered mobile number to receive a
            one-time password.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {otpMessage && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{otpMessage}</span>
          </div>
        )}

        <form onSubmit={handleSendOtp} className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="employee-phone"
              className="text-xs font-medium text-muted-foreground"
            >
              Registered Mobile Number
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="employee-phone"
                type="tel"
                required
                disabled={otpSent}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="9876543210 or +919876543210"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-70"
              />
            </div>
          </div>

          {!otpSent && (
            <Button
              type="submit"
              disabled={sendingOtp}
              className="w-full"
              size="lg"
            >
              {sendingOtp ? "Sending OTP..." : "Send OTP"}
            </Button>
          )}
        </form>

        {otpSent && (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="employee-otp"
                className="text-xs font-medium text-muted-foreground"
              >
                Enter OTP Code
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="employee-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-sm tracking-widest text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={verifyingOtp}
              className="w-full"
              size="lg"
            >
              {verifyingOtp
                ? "Verifying OTP & Saving Agreement..."
                : "Verify OTP & Sign In"}
            </Button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtpCode("");
                  setOtpMessage(null);
                  setError(null);
                }}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Change Mobile Number
              </button>
              <button
                type="button"
                disabled={sendingOtp}
                onClick={(e) =>
                  handleSendOtp(e as unknown as FormEvent<HTMLFormElement>)
                }
                className="font-medium text-brand-light hover:underline cursor-pointer"
              >
                {sendingOtp ? "Sending..." : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setEmployeeStep("rules");
            }}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Review Rules
          </button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode("admin");
            }}
            className="font-medium text-brand-light hover:underline cursor-pointer"
          >
            Admin Login
          </button>
        </div>

        <p className="text-center text-[11px] text-muted-foreground">
          Only active Admin-registered employee mobile numbers can sign in.
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <Suspense fallback={null}>
        <LoginPortal />
      </Suspense>
    </div>
  );
}
