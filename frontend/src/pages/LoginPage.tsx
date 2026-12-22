import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { apiRequest, assetUrl, setAuthToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SignaturePad } from "@/components/rules/SignaturePad";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import type { DbRulePolicy } from "@/types/operations";

export function LoginPage() {
  const navigate = useNavigate();
  const { user, refreshAuth } = useAuth();

  const [mode, setMode] = useState<"employee" | "admin">("employee");
  const [step, setStep] = useState<"rules" | "pin">("rules");

  const [rulesVersion, setRulesVersion] = useState(1);
  const [rules, setRules] = useState<DbRulePolicy[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.app_role === "admin") navigate("/admin", { replace: true });
    if (user?.app_role === "employee") navigate("/employee", { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    apiRequest<{ version: number; rules: DbRulePolicy[] }>("/api/rules/public")
      .then((res) => {
        setRulesVersion(res.version);
        setRules(res.rules);
      })
      .catch(() => {})
      .finally(() => setRulesLoading(false));
  }, []);

  const handleContinueFromRules = () => {
    setError(null);
    if (!agreed) {
      setError("Please read and tick the agreement checkbox.");
      return;
    }
    if (!signature) {
      setError("Please draw your digital signature before continuing.");
      return;
    }
    setStep("pin");
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string }>("/api/auth/employee/login", {
        method: "POST",
        body: JSON.stringify({
          phone: phone.trim(),
          pin: pin.trim(),
          rule_version: rulesVersion,
          digital_signature: signature,
        }),
      });
      setAuthToken(res.token);
      await refreshAuth();
      navigate("/employee", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Employee login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string }>("/api/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuthToken(res.token);
      await refreshAuth();
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-amber-500/40">
          <CardHeader className="space-y-3 text-center">
            <img
              src={assetUrl("chandan-logo.jpg")}
              alt="Chandan DJ & Sounds"
              className="mx-auto h-16 w-24 rounded-xl border border-amber-500/40 bg-black object-contain p-1"
            />
            <div>
              <CardTitle className="text-xl text-white">Admin Portal Login</CardTitle>
              <CardDescription>
                Sign in with your Administrator email and password.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@chandandjsounds.com"
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-sm text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-10 text-sm text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-3 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                <ShieldCheck className="h-4 w-4" />
                {submitting ? "Signing in..." : "Sign In as Admin"}
              </Button>
            </form>

            <div className="border-t border-border pt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode("employee");
                }}
                className="text-xs font-medium text-amber-300 hover:underline cursor-pointer"
              >
                Staff / Employee Mobile Login →
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl space-y-4">
        <Card className="border-amber-500/40">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={assetUrl("chandan-logo.jpg")}
                alt="Chandan DJ & Sounds"
                className="h-12 w-16 rounded-xl border border-amber-500/40 bg-black object-contain p-0.5"
              />
              <div>
                <CardTitle className="text-lg text-white">
                  Chandan DJ &amp; Sounds — Staff Portal
                </CardTitle>
                <CardDescription>
                  {step === "rules"
                    ? `Step 1 of 2: Read Rules (v${rulesVersion}) & Sign Agreement`
                    : "Step 2 of 2: Enter Registered Mobile Number & Login PIN"}
                </CardDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode("admin");
              }}
              className="text-xs font-semibold text-amber-300 hover:underline cursor-pointer"
            >
              Admin Login
            </button>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === "rules" ? (
              <>
                <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-border bg-surface-elevated/60 p-3.5">
                  {rulesLoading ? (
                    <p className="text-center text-xs text-muted-foreground">
                      Loading company rules...
                    </p>
                  ) : (
                    rules.map((r, i) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-amber-500/20 bg-surface p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">
                            {i + 1}. {r.title_en}
                          </span>
                          <Badge variant="purple">{r.category}</Badge>
                        </div>
                        <p className="text-muted-foreground">{r.content_en}</p>
                        <p className="text-amber-200/90">
                          {r.title_hi}: {r.content_hi}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-surface-elevated p-3 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-amber-400"
                  />
                  <span>
                    I have read and agree to all Hindi &amp; English rules of
                    Chandan DJ &amp; Sounds (v{rulesVersion}).
                  </span>
                </label>

                <SignaturePad onSignatureChange={setSignature} />

                <Button
                  type="button"
                  onClick={handleContinueFromRules}
                  className="w-full"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Accept &amp; Continue to Login
                </Button>
              </>
            ) : (
              <form onSubmit={handleEmployeeLogin} className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
                  <span>Rules v{rulesVersion} Accepted &amp; Signed</span>
                  <button
                    type="button"
                    onClick={() => setStep("rules")}
                    className="underline cursor-pointer"
                  >
                    Review Rules
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Registered Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-sm text-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Login PIN *
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <input
                      type={showPin ? "text" : "password"}
                      required
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Enter Admin-assigned PIN"
                      className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-10 text-sm text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      className="absolute right-3 top-3 text-muted-foreground"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? "Signing in..." : "Sign In to Employee Dashboard"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
