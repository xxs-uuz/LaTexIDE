import type { PropsWithChildren, ReactNode } from "react";
import { FileText, Orbit, ScrollText } from "lucide-react";
import { Link, NavLink, useParams } from "react-router-dom";

type PageShellProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  toolbar?: ReactNode;
}>;

export function PageShell({ title, subtitle, toolbar, children }: PageShellProps) {
  const params = useParams<{ projectId: string }>();
  const currentProjectId = params.projectId;
  const navItems = currentProjectId
    ? [
        { to: "/", label: "项目首页" },
        { to: `/projects/${currentProjectId}/edit`, label: "项目编辑" },
        { to: `/projects/${currentProjectId}/data`, label: "数据与图表" },
        { to: `/projects/${currentProjectId}/preview`, label: "预览导出" },
      ]
    : [{ to: "/", label: "项目首页" }];

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(164,120,72,0.16),_transparent_28%),linear-gradient(180deg,_#f9f4ea_0%,_#efe7d7_32%,_#e8decb_100%)] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 pb-8 pt-6 lg:px-10">
        <header className="rounded-[28px] border border-[#b8aa8b] bg-white/70 px-6 py-5 shadow-[0_20px_80px_rgba(72,54,28,0.08)] backdrop-blur">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4">
              <Link to="/" className="inline-flex items-center gap-3 text-sm font-medium tracking-[0.18em] text-[#7f5d35]">
                <span className="rounded-full bg-[#7f5d35] p-2 text-[#f5efe2]">
                  <Orbit size={16} />
                </span>
                TEXPROJECT WEB
              </Link>
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-[0.04em] text-[#2f2416]">{title}</h1>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-[#5a4a35]">{subtitle}</p>
              </div>
            </div>

            <div className="flex flex-col gap-4 lg:items-end">
              <nav className="flex flex-wrap gap-2">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `rounded-full border px-4 py-2 text-sm transition ${
                        isActive
                          ? "border-[#6f4f2b] bg-[#6f4f2b] text-white shadow-lg"
                          : "border-[#c8b99a] bg-white/80 text-[#5e4b31] hover:border-[#7f5d35] hover:text-[#2f2416]"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d4c7ad] bg-[#f8f1e5] px-4 py-2 text-xs text-[#765834]">
                  <ScrollText size={14} />
                  中文界面
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#d4c7ad] bg-white/70 px-4 py-2 text-xs text-[#765834]">
                  <FileText size={14} />
                  Python + LaTeX
                </div>
              </div>
            </div>
          </div>
          {toolbar ? <div className="mt-6 border-t border-[#e8dcc7] pt-4">{toolbar}</div> : null}
        </header>

        <main className="mt-8 flex-1">{children}</main>
      </div>
    </div>
  );
}
