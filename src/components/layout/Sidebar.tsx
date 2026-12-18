import { Link, useLocation } from "react-router";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { useAuthStore, useIsAdmin } from "@/stores/auth-store";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui";
import { APP_NAME } from "@/lib/platform";
import { NAV, type NavItem } from "./nav";
import { initials } from "@/lib/format";

/** The floating glass navigation panel, collapsible to icons only. */
export function Sidebar({ onLogout }: { onLogout: () => void }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const employee = useAuthStore((s) => s.employee);
  const admin = useIsAdmin();
  const { pathname } = useLocation();
  const isActive = (item: NavItem) =>
    item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);

  return (
    <nav
      aria-label="Điều hướng chính"
      data-print-hide
      className={cn(
        "glass scrollbar-none flex h-full shrink-0 flex-col gap-0.5 overflow-y-auto rounded-(--radius-card) py-3",
        "transition-[width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        collapsed ? "w-16 px-2" : "w-60 px-3",
      )}
    >
      <div
        className={cn(
          "mb-2 flex items-center",
          collapsed ? "justify-center" : "justify-between px-2",
        )}
      >
        {!collapsed ? (
          <span className="animate-enter text-sm font-semibold text-text-primary">{APP_NAME}</span>
        ) : null}
        <IconButton
          label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          onClick={toggle}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </IconButton>
      </div>

      {NAV.map((group) => {
        const items = group.items.filter((i) => !i.adminOnly || admin);
        if (items.length === 0) return null;
        return (
          <div key={group.heading ?? "main"} className="flex flex-col gap-0.5">
            {group.heading ? (
              collapsed ? (
                <div className="my-2 h-px bg-border" aria-hidden="true" />
              ) : (
                <p className="mt-4 mb-1 px-3 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
                  {group.heading}
                </p>
              )
            ) : null}
            {items.map((item) => (
              <Item key={item.to} item={item} collapsed={collapsed} active={isActive(item)} />
            ))}
          </div>
        );
      })}

      <div className="mt-auto pt-4">
        <div
          className={cn(
            "glass-chip flex items-center gap-2 rounded-(--radius-control) p-2",
            collapsed && "flex-col",
          )}
        >
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-on-primary"
            aria-hidden="true"
          >
            {initials(employee?.name ?? "?")}
          </div>
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text-primary">{employee?.name}</p>
              <p className="truncate text-xs text-text-muted">
                {employee?.roleName ?? "Nhân viên"}
              </p>
            </div>
          ) : null}
          <IconButton label="Đăng xuất" onClick={onLogout}>
            <LogOut size={15} />
          </IconButton>
        </div>
      </div>
    </nav>
  );
}

function Item({ item, collapsed, active }: { item: NavItem; collapsed: boolean; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      data-active={active}
      className={cn(
        "nav-item flex items-center gap-3 rounded-(--radius-control) py-2 text-sm",
        collapsed ? "justify-center px-0" : "px-3",
      )}
    >
      <Icon size={16} className="shrink-0" aria-hidden="true" />
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
    </Link>
  );
}
