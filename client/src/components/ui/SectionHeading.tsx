interface SectionHeadingProps {
  eyebrow: string;
  heading: string;
  subheading?: string;
  centered?: boolean;
  dark?: boolean;
}

export function SectionHeading({
  eyebrow,
  heading,
  subheading,
  centered = false,
  dark = false,
}: SectionHeadingProps) {
  return (
    <div className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p
        className={`text-xs font-bold uppercase tracking-[0.12em] ${
          dark ? "text-[#F2A900]" : "text-[#b77c00]"
        }`}
      >
        {eyebrow}
      </p>
      <h2
        className={`mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl lg:text-[2rem] lg:leading-[1.2] ${
          dark ? "text-white" : "text-[#101D2C]"
        }`}
      >
        {heading}
      </h2>
      {subheading && (
        <p
          className={`mt-3.5 text-sm leading-relaxed sm:text-base ${
            dark ? "text-slate-300" : "text-[#64748B]"
          }`}
        >
          {subheading}
        </p>
      )}
    </div>
  );
}
