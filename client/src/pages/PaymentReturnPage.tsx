import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Link } from "react-router";

export function PaymentReturnPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-[#101D2C]">
          Checkout Completed / Submitted
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          Thank you for using Efoy Pay. You can now return to the cashier to
          confirm your verified receipt on the POS terminal.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#101D2C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1A2F46]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Efoy Pay
          </Link>
        </div>
      </div>
    </div>
  );
}
