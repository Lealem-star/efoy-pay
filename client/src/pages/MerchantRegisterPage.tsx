import { ArrowLeft, CheckCircle2, Store } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { LanguageSwitcher } from "../components/layout/LanguageSwitcher";
import { useLanguage } from "../i18n/LanguageProvider";
import { apiClient } from "../services/apiClient";
import type { IndustryCode } from "../types/admin";
import { extractErrorMessage } from "../utils/format";

const REG_COPY = {
  en: {
    backHome: "Back to Efoy Pay Home",
    title: "Become an Efoy Pay Merchant",
    subtitle: "Submit your business profile for merchant onboarding review.",
    successTitle: "Application Submitted Successfully",
    successBodyLead: "has been registered with status",
    successBodyTail:
      "Once verified and activated, you can sign in on the Efoy Pay Mobile App to configure branches, catalog items, and cashiers.",
    businessName: "Registered Business Name *",
    displayName: "Display / Trade Name *",
    industry: "Industry *",
    tin: "TIN Number (Optional)",
    phone: "Primary Ethiopian Phone *",
    email: "Business Email (Optional)",
    ownerName: "Owner Full Name *",
    branchName: "Initial Branch Name *",
    password: "Owner Password * (min 10 chars, upper + lower + digit + symbol)",
    submit: "Submit Merchant Application",
    submitting: "Submitting Application...",
    valRequired: "Please complete all required business and owner fields.",
    valPassword:
      "Password must be at least 10 characters and include uppercase, lowercase, number, and symbol.",
    errFallback: "Registration failed. Please verify your details and try again.",
  },
  am: {
    backHome: "ወደ እፎይ ፔይ መነሻ ይመለሱ",
    title: "የእፎይ ፔይ ነጋዴ ይሁኑ",
    subtitle: "የንግድ ማመልከቻዎን ለማረጋገጫ ያስገቡ።",
    successTitle: "ማመልከቻው በተሳካ ሁኔታ ተልኳል",
    successBodyLead: "በሚከተለው ሁኔታ ተመዝግቧል፦",
    successBodyTail:
      "ሲጸድቅ እና ሲነቃ በእፎይ ፔይ ሞባይል አፕ በመግባት ቅርንጫፎችን፣ እቃዎችን እና ካሸሮችን ማዘጋጀት ይችላሉ።",
    businessName: "የተመዘገበ የንግድ ስም *",
    displayName: "የንግድ መጠሪያ ስም *",
    industry: "የንግድ ዘርፍ *",
    tin: "የግብር ከፋይ መለያ ቁጥር / TIN (አማራጭ)",
    phone: "ዋና የኢትዮጵያ ስልክ ቁጥር *",
    email: "የንግድ ኢሜይል (አማራጭ)",
    ownerName: "የባለቤት ሙሉ ስም *",
    branchName: "የመጀመሪያ ቅርንጫፍ ስም *",
    password: "የባለቤት የይለፍ ቃል * (ቢያንስ 10 ፊደላት፣ አቢይ/ንዑስ፣ ቁጥር እና ምልክት)",
    submit: "የነጋዴ ማመልከቻ ያስገቡ",
    submitting: "በመላክ ላይ...",
    valRequired: "እባክዎ ሁሉንም አስፈላጊ የንግድ እና የባለቤት መረጃዎች ይሙሉ።",
    valPassword:
      "የይለፍ ቃሉ ቢያንስ 10 ቁምፊዎችን እና አቢይ ፊደል፣ ንዑስ ፊደል፣ ቁጥር እና ልዩ ምልክት መያዝ አለበት።",
    errFallback: "ምዝገባው አልተሳካም። እባክዎ ያስገቡትን መረጃ አረጋግጠው እንደገና ይሞክሩ።",
  },
} as const;

export function MerchantRegisterPage() {
  const { lang } = useLanguage();
  const c = REG_COPY[lang];
  const homePath = lang === "am" ? "/am" : "/";

  const [businessName, setBusinessName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [industryCode, setIndustryCode] = useState<IndustryCode>("RESTAURANT_CAFE");
  const [primaryPhone, setPrimaryPhone] = useState("");
  const [primaryEmail, setPrimaryEmail] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [defaultBranchName, setDefaultBranchName] = useState("Main Branch");
  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    id: string;
    displayName: string;
    status: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!businessName.trim() || !primaryPhone.trim() || !ownerFullName.trim()) {
      setError(c.valRequired);
      return;
    }

    const strong =
      ownerPassword.length >= 10 &&
      /[A-Z]/.test(ownerPassword) &&
      /[a-z]/.test(ownerPassword) &&
      /\d/.test(ownerPassword) &&
      /[^A-Za-z0-9]/.test(ownerPassword);

    if (!strong) {
      setError(c.valPassword);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post("/merchants/register", {
        businessName: businessName.trim(),
        displayName: displayName.trim() || businessName.trim(),
        industryCode,
        primaryPhone: primaryPhone.trim(),
        ...(primaryEmail.trim() ? { primaryEmail: primaryEmail.trim() } : {}),
        ...(tinNumber.trim() ? { tinNumber: tinNumber.trim() } : {}),
        ...(defaultBranchName.trim()
          ? { defaultBranchName: defaultBranchName.trim() }
          : {}),
        ownerFullName: ownerFullName.trim(),
        ownerPassword,
      });
      setSubmittedRef(res.data.data.merchant);
    } catch (err) {
      setError(extractErrorMessage(err, c.errFallback));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to={homePath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101D2C] hover:text-[#b77c00]"
          >
            <ArrowLeft className="h-4 w-4" />
            {c.backHome}
          </Link>
          <LanguageSwitcher compact />
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#101D2C] text-[#F2A900]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#101D2C]">{c.title}</h1>
              <p className="text-xs text-[#64748B]">{c.subtitle}</p>
            </div>
          </div>

          {submittedRef ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                {c.successTitle}
              </div>
              <p className="mt-2 text-xs leading-relaxed">
                <strong>{submittedRef.displayName}</strong> {c.successBodyLead}{" "}
                <span className="font-mono font-bold">{submittedRef.status}</span>.{" "}
                {c.successBodyTail}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4 text-xs">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.businessName}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Abebe Coffee Roasters PLC"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.displayName}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Abebe Coffee"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.industry}
                  </label>
                  <select
                    value={industryCode}
                    onChange={(e) => setIndustryCode(e.target.value as IndustryCode)}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  >
                    <option value="RESTAURANT_CAFE">Restaurants & Cafés</option>
                    <option value="HOSPITAL_CLINIC">Hospitals & Clinics</option>
                    <option value="PHARMACY">Pharmacies</option>
                    <option value="SCHOOL_COLLEGE">Schools & Colleges</option>
                    <option value="RETAIL_MINIMARKET">Retail & Mini-Markets</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#17202A]">{c.tin}</label>
                  <input
                    type="text"
                    value={tinNumber}
                    onChange={(e) => setTinNumber(e.target.value)}
                    placeholder="0012345678"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.phone}
                  </label>
                  <input
                    type="tel"
                    required
                    value={primaryPhone}
                    onChange={(e) => setPrimaryPhone(e.target.value)}
                    placeholder="0911223344 or +251911223344"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.email}
                  </label>
                  <input
                    type="email"
                    value={primaryEmail}
                    onChange={(e) => setPrimaryEmail(e.target.value)}
                    placeholder="owner@business.et"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.ownerName}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={ownerFullName}
                    onChange={(e) => setOwnerFullName(e.target.value)}
                    placeholder="Abebe Bikila"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {c.branchName}
                  </label>
                  <input
                    type="text"
                    required
                    value={defaultBranchName}
                    onChange={(e) => setDefaultBranchName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#17202A]">
                  {c.password}
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#F2A900] px-5 py-3 text-sm font-bold text-[#101D2C] transition hover:bg-[#d99700] disabled:opacity-60"
              >
                {submitting ? c.submitting : c.submit}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
