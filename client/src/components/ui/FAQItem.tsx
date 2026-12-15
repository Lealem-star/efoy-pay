import { ChevronDown } from "lucide-react";

interface FAQItemProps {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
  panelId: string;
}

export function FAQItem({
  question,
  answer,
  isOpen,
  onToggle,
  panelId,
}: FAQItemProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white">
      <h3>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#101D2C] transition hover:bg-[#F5F7FA]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101D2C] sm:px-6 sm:text-base"
        >
          <span>{question}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
              isOpen ? "rotate-180 text-[#F2A900]" : ""
            }`}
          />
        </button>
      </h3>
      {isOpen && (
        <div
          id={panelId}
          className="border-t border-[#E2E8F0] px-5 py-4 text-sm leading-relaxed text-[#64748B] sm:px-6"
        >
          {answer}
        </div>
      )}
    </div>
  );
}
