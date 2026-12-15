import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../../i18n/LanguageProvider";
import { SectionHeading } from "../ui/SectionHeading";

export function ProblemSolution() {
  const { t } = useLanguage();

  return (
    <section className="bg-[#F5F7FA] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={t.problemSolution.eyebrow}
          heading={t.problemSolution.heading}
          subheading={t.problemSolution.subheading}
        />

        <div className="mt-12 space-y-5">
          {t.problemSolution.items.map((row) => (
            <div
              key={row.challenge}
              className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-12"
            >
              <div className="border-b border-[#E2E8F0] p-6 lg:col-span-6 lg:border-b-0 lg:border-r">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {t.problemSolution.challengeLabel}
                </span>
                <h3 className="mt-2 text-base font-bold text-[#101D2C]">
                  {row.challenge}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                  {row.challengeDetail}
                </p>
              </div>

              <div className="flex flex-col justify-center bg-[#101D2C]/[0.02] p-6 lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.problemSolution.solutionLabel}
                </span>
                <h3 className="mt-2 flex items-center gap-2 text-base font-bold text-[#101D2C]">
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#F2A900]" />
                  {row.solution}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                  {row.solutionDetail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
