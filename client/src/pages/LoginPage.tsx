import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { extractErrorMessage } from "../utils/format";

export function LoginPage() {
  const { isAuthenticated, isBootstrapping, login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isBootstrapping && isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier.trim(), secret);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Invalid administrator credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5F7FA]">
      {/* Left Brand & Governance Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#101D2C] p-12 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(242,169,0,0.12),transparent_45%)]" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2A900] text-xl font-extrabold text-[#101D2C] shadow-sm">
              E
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-white">
                Efoy Pay{" "}
                <span className="font-semibold text-[#F2A900]">እፎይ ፔይ</span>
              </p>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Enqopa Technologies PLC
              </p>
            </div>
          </Link>

          <div className="mt-20 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F2A900]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Platform Administration
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
              Centralized payment governance & financial oversight.
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Review and approve merchant onboarding, oversee branch transaction
              activity, configure commission policies, and monitor settlements and
              audit trails from one unified executive workspace.
            </p>

            <div className="mt-8 space-y-3">
              {[
                "Merchant onboarding approvals & branch controls",
                "Immutable financial ledger & settlement reconciliation",
                "Commission rules, tipping policies & compliance logs",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 text-xs font-medium text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F2A900]" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 pt-5 text-xs text-slate-400">
          © 2026 Enqopa Technologies PLC · Restricted Administrator Portal
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-[0_12px_36px_-12px_rgba(16,29,44,0.12)] sm:p-10">
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#101D2C] text-base font-extrabold text-[#F2A900]">
                E
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-[#101D2C]">
                  Efoy Pay <span className="text-[#F2A900]">እፎይ ፔይ</span>
                </h1>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Enqopa Technologies PLC
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-[#101D2C]">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5F7FA] text-[#F2A900]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">
                Administrator Sign In
              </h2>
              <p className="text-xs text-[#64748B]">
                Enter your authorized Efoy Pay administrator credentials.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-semibold text-[#17202A]"
              >
                Email Address or Phone Number
              </label>
              <input
                id="identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@enqopa.com or +251..."
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#17202A] outline-none transition focus:border-[#101D2C] focus:ring-2 focus:ring-[#101D2C]/10"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#17202A]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#17202A] outline-none transition focus:border-[#101D2C] focus:ring-2 focus:ring-[#101D2C]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:text-[#101D2C]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-[#F2A900] px-4 py-3 text-sm font-bold text-[#101D2C] shadow-xs transition hover:bg-[#D99400] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-[#64748B]">
            Restricted to authorized Enqopa administrators. Business owners and
            cashiers sign in via the Efoy Pay Mobile POS app.
          </p>

          <div className="mt-5 border-t border-[#E2E8F0] pt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101D2C] hover:text-[#D97706]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Public Efoy Pay Website
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
