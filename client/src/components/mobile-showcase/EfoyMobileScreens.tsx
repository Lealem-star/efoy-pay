import {
  CheckCircle2,
  Eye,
  Globe,
  LogOut,
  Lock,
  Phone,
  PlusCircle,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";

export type MobileScreenId =
  | "login"
  | "register"
  | "posHome"
  | "oneTimeSale"
  | "paymentRequest"
  | "paymentSuccess"
  | "receipt"
  | "history";

interface ScreenLabels {
  brand: string;
  brandPos: string;
  langPill: string;
  phoneLabel: string;
  pinLabel: string;
  signInBtn: string;
  forgotPin: string;
  ownerRegTitle: string;
  fullName: string;
  businessName: string;
  industry: string;
  sendCodeBtn: string;
  helloCashier: string;
  tipsBalance: string;
  salesToday: string;
  cashToday: string;
  myWallet: string;
  mySales: string;
  oneTimeSale: string;
  recentTx: string;
  viewSale: string;
  oneTimeSub: string;
  itemName: string;
  saleAmount: string;
  cancel: string;
  addToSale: string;
  payPromptTitle: string;
  subtotal: string;
  payMethod: string;
  customerPhone: string;
  tipOptional: string;
  efoyFee: string;
  customerTotal: string;
  sendPrompt: string;
  pinNotice: string;
  paySuccess: string;
  verifiedSub: string;
  viewReceipt: string;
  backToPos: string;
  receiptTitle: string;
  paidBadge: string;
  copyReceipt: string;
  mySalesTitle: string;
  activeBadge: string;
  today: string;
  week: string;
  month: string;
  paidSales: string;
  digital: string;
  tips: string;
  cash: string;
}

const LABELS: Record<"en" | "am", ScreenLabels> = {
  en: {
    brand: "Efoy Pay",
    brandPos: "Efoy Pay POS",
    langPill: "EN / አማ",
    phoneLabel: "Phone Number",
    pinLabel: "Cashier PIN / Password",
    signInBtn: "Next · Sign In",
    forgotPin: "Forgot or Activate PIN via OTP?",
    ownerRegTitle: "Owner Registration",
    fullName: "Full Name",
    businessName: "Business Name",
    industry: "Restaurants & Cafés",
    sendCodeBtn: "Submit & Send Login Code",
    helloCashier: "Hello, Tigist (Cashier)",
    tipsBalance: "Tips Balance (ETB)",
    salesToday: "Sales · Today",
    cashToday: "Cash · Today",
    myWallet: "My Wallet",
    mySales: "My Sales",
    oneTimeSale: "One-time sale",
    recentTx: "Recent Transactions",
    viewSale: "1 | View Sale",
    oneTimeSub:
      "For negotiated or off-catalog items. 1.5% Efoy Pay fee adds on top for customer on digital sales.",
    itemName: "Item name",
    saleAmount: "Sale amount (ETB)",
    cancel: "Cancel",
    addToSale: "Add to Sale",
    payPromptTitle: "Send payment request",
    subtotal: "Subtotal",
    payMethod: "Payment method",
    customerPhone: "Customer phone (09...)",
    tipOptional: "Tip Amount (Optional)",
    efoyFee: "Efoy Pay Fee (1.5%)",
    customerTotal: "Customer Total",
    sendPrompt: "Send payment prompt",
    pinNotice: "Customer confirms with provider PIN on their own phone.",
    paySuccess: "Payment Successful",
    verifiedSub: "Verified by provider confirmation",
    viewReceipt: "View Digital Receipt",
    backToPos: "Back to POS",
    receiptTitle: "Digital Receipt",
    paidBadge: "PAID",
    copyReceipt: "Copy Reference",
    mySalesTitle: "My Sales",
    activeBadge: "ACTIVE",
    today: "Today",
    week: "This Week",
    month: "This Month",
    paidSales: "Paid sales",
    digital: "Digital",
    tips: "Tips",
    cash: "Cash",
  },
  am: {
    brand: "እፎይ ፔይ",
    brandPos: "እፎይ ፔይ POS",
    langPill: "አማ / EN",
    phoneLabel: "ስልክ ቁጥር",
    pinLabel: "የካሸር PIN / የይለፍ ቃል",
    signInBtn: "ቀጥል · ግባ",
    forgotPin: "PIN ረስተዋል? በOTP ያስተካክሉ",
    ownerRegTitle: "የባለቤት ምዝገባ",
    fullName: "ሙሉ ስም",
    businessName: "የንግድ ስም",
    industry: "ሬስቶራንት እና ካፌ",
    sendCodeBtn: "ምዝገባ ላክ",
    helloCashier: "ሰላም፣ ትዕግስት (ካሸር)",
    tipsBalance: "የቲፕ ቀሪ ሂሳብ (ብር)",
    salesToday: "የዛሬ ሽያጭ",
    cashToday: "የዛሬ ጥሬ ገንዘብ",
    myWallet: "የእኔ ቦርሳ",
    mySales: "የእኔ ሽያጭ",
    oneTimeSale: "የአንድ ጊዜ ሽያጭ",
    recentTx: "የቅርብ ግብይቶች",
    viewSale: "1 | ሽያጭ ይመልከቱ",
    oneTimeSub:
      "ከዝርዝር ውጭ ለሚሸጡ እቃዎች። 1.5% የእፎይ ፔይ ክፍያ በዲጂታል ሽያጭ ላይ ለደንበኛ ይታከላል።",
    itemName: "የእቃው ስም",
    saleAmount: "መጠን (ብር)",
    cancel: "ሰርዝ",
    addToSale: "ወደ ሽያጭ ጨምር",
    payPromptTitle: "የክፍያ ጥያቄ ላክ",
    subtotal: "ንዑስ ድምር",
    payMethod: "የክፍያ ዘዴ",
    customerPhone: "የደንበኛ ስልክ (09...)",
    tipOptional: "ቲፕ (አማራጭ)",
    efoyFee: "የእፎይ ፔይ ክፍያ (1.5%)",
    customerTotal: "ደንበኛ የሚከፍለው",
    sendPrompt: "የክፍያ ጥያቄ ላክ",
    pinNotice: "ደንበኛው በራሱ ስልክ ላይ በአቅራቢው PIN ያረጋግጣል።",
    paySuccess: "ክፍያው ተሳክቷል",
    verifiedSub: "በክፍያ አቅራቢው የተረጋገጠ",
    viewReceipt: "ዲጂታል ደረሰኝ",
    backToPos: "ወደ POS ተመለስ",
    receiptTitle: "ዲጂታል ደረሰኝ",
    paidBadge: "ተከፍሏል",
    copyReceipt: "መለያ ቅዳ",
    mySalesTitle: "የእኔ ሽያጭ",
    activeBadge: "ንቁ",
    today: "ዛሬ",
    week: "በዚህ ሳምንት",
    month: "በዚህ ወር",
    paidSales: "የተከፈሉ",
    digital: "ዲጂታል",
    tips: "ቲፕ",
    cash: "ጥሬ ገንዘብ",
  },
};

function PosHeader({ labels }: { labels: ScreenLabels }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200 bg-white px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#101D2C] text-[10px] font-extrabold text-[#F2A900]">
          E
        </span>
        <span className="text-[11px] font-extrabold text-[#101D2C]">
          {labels.brandPos}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Globe className="h-3 w-3 text-slate-400" />
        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-600 text-[8px] text-white">
            T
          </span>
          Tigist
        </span>
        <LogOut className="h-3 w-3 text-slate-400" />
      </div>
    </div>
  );
}

export function EfoyMobileScreen({
  screen,
  compact = false,
}: {
  screen: MobileScreenId;
  compact?: boolean;
}) {
  const { lang } = useLanguage();
  const l = LABELS[lang];
  const minH = compact ? "min-h-[368px]" : "min-h-[430px]";

  if (screen === "login") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#F5F7FA] p-3.5`}>
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#101D2C] text-xs font-extrabold text-[#F2A900]">
                E
              </span>
              <span className="text-xs font-extrabold text-[#101D2C]">{l.brand}</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[9px] font-bold text-[#101D2C]">
              <Globe className="h-2.5 w-2.5" />
              {l.langPill}
            </span>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h4 className="mt-2.5 text-center text-xs font-extrabold text-[#101D2C]">
              {l.brandPos}
            </h4>
            <p className="mt-0.5 text-center text-[9px] text-slate-500">
              Enqopa Technologies PLC
            </p>

            <div className="mt-3.5 space-y-2.5">
              <div>
                <p className="text-[9px] font-semibold text-slate-600">{l.phoneLabel}</p>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-2 py-1.5 text-[10px]">
                  <span className="font-bold text-[#101D2C]">+251</span>
                  <span className="text-slate-300">|</span>
                  <span className="font-mono font-semibold text-[#17202A]">911 248 890</span>
                </div>
              </div>
              <div>
                <p className="text-[9px] font-semibold text-slate-600">{l.pinLabel}</p>
                <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px]">
                  <Lock className="h-3 w-3 text-slate-400" />
                  <span className="tracking-widest text-slate-600">••••••</span>
                </div>
              </div>
              <div className="rounded-lg bg-[#059669] py-2 text-center text-[10px] font-bold text-white shadow-sm">
                {l.signInBtn}
              </div>
              <p className="text-center text-[9px] font-semibold text-[#101D2C]">
                {l.forgotPin}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white py-2 text-center text-[9.5px] font-bold text-[#101D2C]">
          + {l.ownerRegTitle}
        </div>
      </div>
    );
  }

  if (screen === "register") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#F5F7FA] p-3`}>
        <div>
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-xs font-extrabold text-[#101D2C]">
              {l.ownerRegTitle}
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[8.5px] font-bold text-[#101D2C] border border-slate-200">
              {l.langPill}
            </span>
          </div>

          <div className="mt-3 space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="rounded-lg border border-slate-200 px-2.5 py-1.5">
              <p className="text-[8px] text-slate-400">{l.fullName}</p>
              <p className="text-[10px] font-bold text-[#101D2C]">Abebe Kebede</p>
            </div>
            <div className="rounded-lg border border-slate-200 px-2.5 py-1.5">
              <p className="text-[8px] text-slate-400">{l.businessName}</p>
              <p className="text-[10px] font-bold text-[#101D2C]">Zema Coffee House</p>
            </div>
            <div className="rounded-lg border border-slate-200 px-2.5 py-1.5">
              <p className="text-[8px] text-slate-400">Industry</p>
              <p className="text-[10px] font-semibold text-[#101D2C]">{l.industry}</p>
            </div>
            <div className="rounded-lg border border-emerald-500 px-2.5 py-1.5">
              <p className="text-[8px] text-emerald-700">{l.phoneLabel}</p>
              <p className="font-mono text-[10px] font-bold text-[#101D2C]">+251 911 248 890</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <p className="text-[8px] text-slate-400">Password</p>
              <p className="text-[10px] tracking-widest text-slate-600">••••••••••••</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#101D2C] py-2.5 text-center text-[10px] font-bold text-[#F2A900]">
          {l.sendCodeBtn}
        </div>
      </div>
    );
  }

  if (screen === "posHome") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#F5F7FA]`}>
        <div>
          <PosHeader labels={l} />
          <div className="space-y-2.5 p-2.5">
            {/* Green POS Balance Card modeled after reference */}
            <div className="rounded-2xl bg-gradient-to-br from-[#047857] to-[#059669] p-3 text-white shadow-sm">
              <div className="flex items-center justify-between text-[9.5px] font-semibold text-emerald-100">
                <span>{l.helloCashier}</span>
                <UserCheck className="h-3 w-3" />
              </div>
              <div className="mt-2 flex items-center justify-center gap-1 text-[9px] text-emerald-100">
                <span>{l.tipsBalance}</span>
                <Eye className="h-2.5 w-2.5" />
              </div>
              <p className="mt-0.5 text-center text-xl font-extrabold tracking-tight">
                145.00
              </p>
              <div className="mt-2.5 grid grid-cols-2 divide-x divide-white/20 border-t border-white/20 pt-2 text-center">
                <div>
                  <p className="text-[8px] text-emerald-100">{l.cashToday}</p>
                  <p className="text-[10.5px] font-bold">1,200.00</p>
                </div>
                <div>
                  <p className="text-[8px] text-emerald-100">{l.salesToday}</p>
                  <p className="text-[10.5px] font-bold">4,250.00</p>
                </div>
              </div>
            </div>

            {/* Quick action tiles */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white py-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Wallet className="h-3.5 w-3.5" />
                </span>
                <span className="mt-1 text-[9.5px] font-bold text-[#101D2C]">
                  {l.myWallet}
                </span>
              </div>
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white py-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[#101D2C]">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
                <span className="mt-1 text-[9.5px] font-bold text-[#101D2C]">
                  {l.mySales}
                </span>
              </div>
            </div>

            {/* One-time sale button matching reference */}
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 bg-emerald-50 px-3.5 py-1.5 text-[10px] font-bold text-emerald-700">
                <PlusCircle className="h-3.5 w-3.5" />
                {l.oneTimeSale}
              </span>
            </div>

            {/* Recent Tx preview */}
            <div>
              <p className="mb-1 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                {l.recentTx}
              </p>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[9.5px]">
                <div>
                  <p className="font-bold text-[#101D2C]">#EFY-1042</p>
                  <p className="text-[8px] text-slate-500">Telebirr · 1 item</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#101D2C]">1,015.00 ETB</p>
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[7.5px] font-bold text-emerald-700">
                    {l.paidBadge}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky cart bar */}
        <div className="m-2 flex items-center justify-between rounded-xl bg-[#059669] px-3 py-2 text-[10px] font-bold text-white">
          <span>{l.viewSale}</span>
          <span>215.00 ETB ›</span>
        </div>
      </div>
    );
  }

  if (screen === "oneTimeSale") {
    return (
      <div className={`relative flex ${minH} flex-col justify-center bg-[#334155]/90 p-3`}>
        {/* Dimmed background hint */}
        <div className="pointer-events-none absolute inset-x-3 top-3 rounded-xl bg-emerald-900/40 p-2 text-[9px] text-white/40">
          {l.brandPos} · Zema Coffee House
        </div>

        {/* Centered white dialog matching MelaPays One-time sale screenshot */}
        <div className="relative z-10 rounded-2xl bg-white p-3.5 shadow-xl">
          <h4 className="text-xs font-extrabold text-[#101D2C]">{l.oneTimeSale}</h4>
          <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
            {l.oneTimeSub}
          </p>

          <div className="mt-3 space-y-2.5">
            <div className="rounded-xl border-2 border-emerald-500 px-2.5 py-2">
              <p className="text-[8px] font-semibold text-emerald-700">{l.itemName}</p>
              <p className="text-[10.5px] font-bold text-[#101D2C]">
                Special Coffee & Pastry
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 px-2.5 py-2">
              <p className="text-[8px] text-slate-400">{l.saleAmount}</p>
              <p className="font-mono text-[10.5px] font-bold text-[#101D2C]">215.00</p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <span className="px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700">
              {l.cancel}
            </span>
            <span className="rounded-lg bg-[#059669] px-3.5 py-1.5 text-[10px] font-bold text-white">
              {l.addToSale}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (screen === "paymentRequest") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#0F1B29] p-3 text-white`}>
        <div>
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-[10.5px] font-bold text-white">
              {l.payPromptTitle}
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[8.5px] text-[#F2A900]">
              #EFY-1042
            </span>
          </div>

          <div className="mt-2.5 rounded-xl bg-white/5 p-2.5 text-[9.5px]">
            <div className="flex justify-between text-slate-300">
              <span>{l.subtotal}</span>
              <span className="font-mono">1,000.00 ETB</span>
            </div>
            <div className="mt-1 flex justify-between text-slate-300">
              <span>{l.efoyFee}</span>
              <span className="font-mono text-[#F2A900]">+15.00 ETB</span>
            </div>
            <div className="mt-1.5 flex justify-between border-t border-white/10 pt-1.5 font-bold text-white">
              <span>{l.customerTotal}</span>
              <span className="font-mono text-emerald-400">1,015.00 ETB</span>
            </div>
          </div>

          <p className="mt-3 text-[9px] font-semibold text-slate-400">{l.payMethod}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[9.5px]">
            <span className="flex items-center justify-between rounded-lg border border-sky-400 bg-sky-500/15 px-2 py-1.5 font-bold text-white">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                Telebirr
              </span>
              <CheckCircle2 className="h-3 w-3 text-sky-400" />
            </span>
            <span className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              CBE Birr
            </span>
            <span className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              M-Pesa
            </span>
            <span className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Awash
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-white/5 px-2.5 py-2">
              <Phone className="h-3.5 w-3.5 text-emerald-400" />
              <div>
                <p className="text-[7.5px] text-emerald-300">{l.customerPhone}</p>
                <p className="font-mono text-[10px] font-bold text-white">0911 842 190</p>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[9px] text-slate-300">
              <span>{l.tipOptional}</span>
              <span className="font-mono font-bold text-white">20.00 ETB</span>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] py-2 text-[10px] font-bold text-white">
            <Send className="h-3 w-3" />
            {l.sendPrompt}
          </div>
          <p className="text-center text-[8px] text-slate-400">{l.pinNotice}</p>
        </div>
      </div>
    );
  }

  if (screen === "paymentSuccess") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#101D2C] p-3.5 text-white`}>
        <div className="mt-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 ring-2 ring-emerald-400">
            <CheckCircle2 className="h-7 w-7 text-emerald-400" />
          </div>
          <h4 className="mt-3 text-sm font-extrabold text-white">{l.paySuccess}</h4>
          <p className="mt-1 text-[9.5px] text-slate-300">{l.verifiedSub}</p>

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3 text-left text-[9.5px]">
            <p className="text-center font-mono text-lg font-extrabold text-[#F2A900]">
              1,015.00 ETB
            </p>
            <div className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Ref</span>
                <span className="font-mono font-bold">#EFY-1042</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Method</span>
                <span className="font-bold">Telebirr</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Customer</span>
                <span className="font-mono">+251 91****90</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] py-2 text-[10px] font-bold text-white">
            <ReceiptText className="h-3.5 w-3.5" />
            {l.viewReceipt}
          </div>
          <div className="rounded-xl border border-white/20 py-1.5 text-center text-[10px] font-semibold text-slate-200">
            {l.backToPos}
          </div>
        </div>
      </div>
    );
  }

  if (screen === "receipt") {
    return (
      <div className={`flex ${minH} flex-col justify-between bg-[#F5F7FA] p-3`}>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="text-center">
            <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-[#101D2C] text-[11px] font-extrabold text-[#F2A900]">
              E
            </span>
            <p className="mt-1.5 text-xs font-extrabold text-[#101D2C]">
              Zema Coffee House
            </p>
            <p className="text-[9px] text-slate-500">Bole Branch · Cashier: Tigist</p>
            <span className="mt-1.5 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[8.5px] font-bold text-emerald-700">
              {l.paidBadge} · #EFY-1042
            </span>
          </div>

          <div className="my-2.5 border-t border-dashed border-slate-200 pt-2 text-[9.5px]">
            <div className="flex justify-between font-semibold text-[#101D2C]">
              <span>1x Coffee Platter</span>
              <span className="font-mono">1,000.00</span>
            </div>
          </div>

          <div className="space-y-1 border-t border-dashed border-slate-200 pt-2 text-[9px] text-slate-600">
            <div className="flex justify-between">
              <span>{l.subtotal}</span>
              <span className="font-mono">1,000.00 ETB</span>
            </div>
            <div className="flex justify-between">
              <span>{l.efoyFee}</span>
              <span className="font-mono">15.00 ETB</span>
            </div>
            <div className="flex justify-between">
              <span>Method</span>
              <span className="font-semibold text-[#101D2C]">Telebirr</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-[10.5px] font-extrabold text-[#101D2C]">
              <span>{l.customerTotal}</span>
              <span className="font-mono text-emerald-700">1,015.00 ETB</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#101D2C] py-2 text-[10px] font-bold text-[#F2A900]">
          <QrCode className="h-3.5 w-3.5" />
          {l.copyReceipt}
        </div>
      </div>
    );
  }

  // history / My sales screen matching reference
  return (
    <div className={`flex ${minH} flex-col justify-between bg-[#F5F7FA]`}>
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
          <span className="text-xs font-extrabold text-[#101D2C]">
            ← {l.mySalesTitle}
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8.5px] font-bold text-emerald-700">
            {l.activeBadge}
          </span>
        </div>

        <div className="space-y-2.5 p-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700">
              T
            </span>
            <div>
              <p className="text-[10px] font-bold text-[#101D2C]">Tigist</p>
              <p className="text-[8.5px] text-slate-500">Cashier · 0911248890</p>
            </div>
          </div>

          <div className="flex gap-1.5 text-[8.5px] font-bold">
            <span className="rounded-full bg-[#059669] px-2.5 py-1 text-white">
              {l.today}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">
              {l.week}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">
              {l.month}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-xl border border-slate-200 bg-white p-2">
              <p className="text-[8px] text-slate-500">Sales</p>
              <p className="text-[10px] font-extrabold text-emerald-700">4,250.00 ETB</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2">
              <p className="text-[8px] text-slate-500">{l.paidSales}</p>
              <p className="text-[10px] font-extrabold text-[#101D2C]">12</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2">
              <p className="text-[8px] text-slate-500">{l.cash}</p>
              <p className="text-[10px] font-extrabold text-sky-700">1,200.00 ETB</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2">
              <p className="text-[8px] text-slate-500">{l.digital}</p>
              <p className="text-[10px] font-extrabold text-emerald-700">3,050.00 ETB</p>
            </div>
            <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2">
              <span className="text-[8.5px] font-semibold text-slate-500">{l.tips}</span>
              <span className="text-[10px] font-extrabold text-amber-600">
                145.00 ETB
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[9px]">
              <span className="font-bold text-[#101D2C]">#EFY-1042 · Telebirr</span>
              <span className="font-mono font-bold text-emerald-700">1,015.00 ETB</span>
            </div>
            <div className="flex justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[9px]">
              <span className="font-bold text-[#101D2C]">#EFY-1041 · Cash</span>
              <span className="font-mono font-bold text-[#101D2C]">420.00 ETB</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-3 py-1.5 text-center text-[8px] text-slate-400">
        {l.brandPos} · Branch Analytics
      </div>
    </div>
  );
}
