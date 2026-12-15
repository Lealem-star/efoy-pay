interface IndustryCardProps {
  imageSrc: string;
  imageAlt: string;
  tag: string;
  title: string;
  description: string;
}

export function IndustryCard({
  imageSrc,
  imageAlt,
  tag,
  title,
  description,
}: IndustryCardProps) {
  return (
    <article className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition hover:border-[#101D2C]/25">
      <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={imageSrc}
          alt={imageAlt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="p-6">
        <span className="inline-block rounded-md bg-[#F2A900]/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#9c6b00]">
          {tag}
        </span>
        <h3 className="mt-3 text-base font-bold text-[#101D2C]">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{description}</p>
      </div>
    </article>
  );
}
