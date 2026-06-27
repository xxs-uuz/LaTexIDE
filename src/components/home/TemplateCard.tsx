import { Files, LayoutTemplate, Network } from "lucide-react";

import type { TemplateSummary } from "@/types/project";

type TemplateCardProps = {
  template: TemplateSummary;
  onCreate: () => void;
};

export function TemplateCard({ template, onCreate }: TemplateCardProps) {
  const Icon = template.category === "research" ? Files : Network;

  return (
    <article className="group flex h-full flex-col rounded-[28px] border border-[#cabd9f] bg-white/80 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)] transition hover:-translate-y-1 hover:shadow-[0_24px_80px_rgba(78,55,26,0.12)]">
      <div className="flex items-start justify-between gap-4">
        <div className="inline-flex items-center gap-3 rounded-full border border-[#d8cbb2] bg-[#f8f1e5] px-4 py-2 text-sm text-[#6e502d]">
          <Icon size={16} />
          {template.name}
        </div>
        <div className="rounded-full bg-[#6e502d] p-3 text-[#f8f1e5]">
          <LayoutTemplate size={18} />
        </div>
      </div>

      <div className="mt-6 flex-1 space-y-4">
        <div>
          <h3 className="font-serif text-2xl text-[#2f2416]">{template.name}</h3>
          <p className="mt-2 text-sm leading-7 text-[#5f503b]">{template.tone}</p>
        </div>
        <p className="rounded-2xl bg-[#f6efe2] px-4 py-4 text-sm leading-7 text-[#5b4a34]">{template.summary}</p>
        <div className="flex flex-wrap gap-2">
          {template.sections.map((section) => (
            <span
              key={section}
              className="rounded-full border border-[#d9ccb5] bg-white px-3 py-1 text-xs tracking-[0.12em] text-[#7f5d35]"
            >
              {section}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCreate}
          className="rounded-full bg-[#6f4f2b] px-5 py-3 text-sm text-white transition hover:bg-[#4f371d]"
        >
          新建项目
        </button>
        <span className="text-sm text-[#8a6a42]">创建后再进入编辑</span>
      </div>
    </article>
  );
}
