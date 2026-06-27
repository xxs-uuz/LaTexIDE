import type { PropsWithChildren, ReactNode } from "react";

type ActivityItem = {
  id: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick?: () => void;
};

type PanelTab = {
  id: string;
  label: string;
  active?: boolean;
  onClick?: () => void;
};

type WorkbenchLayoutProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  activityItems: ActivityItem[];
  sidebar: ReactNode;
  sidebarTitle?: string;
  sidebarActions?: ReactNode;
  commandBar?: ReactNode;
  toolbar?: ReactNode;
  tabs?: PanelTab[];
  bottomPanel?: ReactNode;
  bottomTabs?: PanelTab[];
  statusBar?: ReactNode;
}>;

export function WorkbenchLayout({
  title,
  subtitle,
  activityItems,
  sidebar,
  sidebarTitle,
  sidebarActions,
  commandBar,
  toolbar,
  tabs,
  bottomPanel,
  bottomTabs,
  statusBar,
  children,
}: WorkbenchLayoutProps) {
  return (
    <div className="wb-shell flex h-screen overflow-hidden">
      <aside className="wb-activity-bar flex w-[56px] flex-col items-center gap-2 border-r px-1.5 py-3">
        <div className="wb-panel wb-accent mb-2 flex h-10 w-10 items-center justify-center rounded-lg text-sm font-semibold">TP</div>
        {activityItems.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.label}
            onClick={item.onClick}
            className={`group relative flex h-12 w-12 items-center justify-center rounded-lg transition ${
              item.active ? "wb-activity-button-active" : "wb-activity-button"
            }`}
          >
            {item.active ? <span className="wb-activity-indicator absolute left-[-8px] h-7 w-1 rounded-full" /> : null}
            {item.icon}
          </button>
        ))}
      </aside>

      <aside className="wb-sidebar flex w-[320px] flex-col border-r">
        <div className="border-b px-4 py-3" style={{ borderColor: "var(--wb-border-strong)" }}>
          <div className="flex items-center justify-between gap-3">
            <div className="wb-text-dim text-xs uppercase tracking-[0.24em]">{sidebarTitle || "TexProject Desktop"}</div>
            {sidebarActions ? <div className="flex items-center gap-2">{sidebarActions}</div> : null}
          </div>
          <h1 className="wb-text-strong mt-2 text-lg font-semibold">{title}</h1>
          {subtitle ? <p className="wb-text-muted mt-2 text-sm leading-6">{subtitle}</p> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-3 py-3">{sidebar}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="wb-header border-b">
          <div className="flex min-h-[52px] items-center justify-between gap-4 px-5">
            <div className="min-w-0 flex-1">
              <div className="wb-text-strong truncate text-sm font-medium">{title}</div>
              {subtitle ? <div className="wb-text-dim truncate text-xs">{subtitle}</div> : null}
            </div>
            {commandBar ? <div className="hidden min-w-0 max-w-[420px] flex-1 lg:block">{commandBar}</div> : null}
            <div className="flex items-center gap-3">
              {toolbar ? <div className="flex items-center gap-3">{toolbar}</div> : null}
            </div>
          </div>
          {tabs?.length ? (
            <div className="flex items-center gap-1 border-t px-3 py-2" style={{ borderColor: "var(--wb-border-strong)" }}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  className={`rounded-t-lg border border-b-0 px-4 py-2 text-sm transition ${
                    tab.active ? "wb-tab wb-tab-active" : "wb-tab"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
        </header>

        <main className="wb-main min-h-0 flex-1 overflow-auto p-4">{children}</main>

        {bottomPanel ? (
          <section className="wb-bottom-panel h-[220px] border-t">
            <div className="flex items-center gap-1 border-b px-3 py-2" style={{ borderColor: "var(--wb-border-strong)" }}>
              {bottomTabs?.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  className={`rounded px-3 py-1.5 text-xs uppercase tracking-[0.18em] transition ${
                    tab.active ? "wb-panel-tab wb-panel-tab-active" : "wb-panel-tab"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="h-[calc(220px-42px)] overflow-auto p-4">{bottomPanel}</div>
          </section>
        ) : null}

        <footer className="wb-statusbar flex min-h-[28px] items-center justify-between gap-3 border-t px-4 text-xs">
          {statusBar}
        </footer>
      </div>
    </div>
  );
}
