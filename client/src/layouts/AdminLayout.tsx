import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  Coins,
  CreditCard,
  FileSearch,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Search,
  Settings,
  ShoppingBag,
  Store,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { adminService } from "../services/adminService";
import type { AdminNotificationsPayload } from "../types/admin";
import { formatEtbFromSantim } from "../utils/format";

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "operations",
    label: "Operations",
    items: [
      { label: "Overview", to: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: "Merchants", to: "/admin/merchants", icon: <Store className="h-4 w-4" /> },
      { label: "Transactions", to: "/admin/transactions", icon: <ArrowLeftRight className="h-4 w-4" /> },
      { label: "Orders", to: "/admin/orders", icon: <ShoppingBag className="h-4 w-4" /> },
    ],
  },
  {
    id: "finance",
    label: "Finance & Pricing",
    items: [
      { label: "Financial Ledger", to: "/admin/ledger", icon: <BookOpen className="h-4 w-4" /> },
      { label: "Settlements", to: "/admin/settlements", icon: <Landmark className="h-4 w-4" /> },
      { label: "Commissions", to: "/admin/commissions", icon: <Percent className="h-4 w-4" /> },
      { label: "Tips", to: "/admin/tips", icon: <Coins className="h-4 w-4" /> },
    ],
  },
  {
    id: "channels",
    label: "Channels & Access",
    items: [
      { label: "Payment Providers", to: "/admin/providers", icon: <CreditCard className="h-4 w-4" /> },
      { label: "Staff & Access", to: "/admin/staff", icon: <Users className="h-4 w-4" /> },
    ],
  },
  {
    id: "compliance",
    label: "Compliance & Platform",
    items: [
      { label: "Reports", to: "/admin/reports", icon: <BarChart3 className="h-4 w-4" /> },
      { label: "Audit Logs", to: "/admin/audit-logs", icon: <FileSearch className="h-4 w-4" /> },
      { label: "Settings", to: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_BOTTOM_NAV: Array<{ label: string; to: string; icon: ReactNode }> = [
  { label: "Overview", to: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Merchants", to: "/admin/merchants", icon: <Store className="h-4 w-4" /> },
  { label: "Txns", to: "/admin/transactions", icon: <ArrowLeftRight className="h-4 w-4" /> },
  { label: "Ledger", to: "/admin/ledger", icon: <BookOpen className="h-4 w-4" /> },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    merchants: Array<{ id: string; displayName: string; status: string }>;
    orders: Array<{ id: string; referenceCode: string; status: string; totalPayableSantim: string }>;
    transactions: Array<{
      id: string;
      status: string;
      amountRequestedSantim: string;
      order: { referenceCode: string };
    }>;
  } | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  const [notifications, setNotifications] = useState<AdminNotificationsPayload | null>(null);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMobileSearchOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    adminService
      .getNotifications()
      .then((res) => {
        if (active) setNotifications(res);
      })
      .catch(() => {
        // Ignore transient badge error
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      setSearchLoading(true);
      adminService
        .searchGlobal(trimmed)
        .then((res) => {
          setSearchResults(res);
          setSearchOpen(true);
        })
        .catch(() => {
          setSearchResults(null);
        })
        .finally(() => setSearchLoading(false));
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const currentGroup =
    NAV_GROUPS.find((g) => g.items.some((n) => n.to === location.pathname)) ??
    NAV_GROUPS[0];
  const currentNav =
    NAV_ITEMS.find((n) => n.to === location.pathname) ?? NAV_ITEMS[0];
  const isPrimaryBottomRoute = MOBILE_BOTTOM_NAV.some((item) => item.to === location.pathname);

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#0B2239] text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B] text-[#0B2239] font-extrabold shadow-xs">
            E
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                Efoy Pay <span className="font-normal text-[#F59E0B]">እፎይ ፔይ</span>
              </p>
              <p className="truncate text-[10px] uppercase tracking-wider text-slate-400">
                Enqopa Technologies
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
        {NAV_GROUPS.map((group, groupIdx) => {
          const isGroupCollapsed = Boolean(collapsedGroups[group.id]);
          const hasActiveItem = group.items.some((i) => i.to === location.pathname);
          const showItems = collapsed || !isGroupCollapsed || hasActiveItem;

          return (
            <div
              key={group.id}
              className={
                groupIdx > 0 && collapsed
                  ? "border-t border-white/10 pt-2.5"
                  : undefined
              }
            >
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="mb-1.5 flex w-full items-center justify-between px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 transition hover:text-slate-200"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${
                      showItems ? "" : "-rotate-90"
                    }`}
                  />
                </button>
              )}

              {showItems && (
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/admin"}
                      title={collapsed ? `${group.label} · ${item.label}` : undefined}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? "border-l-2 border-[#F59E0B] bg-white/12 text-white shadow-xs"
                            : "text-slate-300 hover:bg-white/8 hover:text-white"
                        } ${collapsed ? "justify-center px-2" : ""}`
                      }
                    >
                      <span className="shrink-0 text-[#F59E0B]/90 group-hover:text-[#F59E0B]">
                        {item.icon}
                      </span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-white/5 px-3 py-2 text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-[#F59E0B]">
              <Activity className="h-3.5 w-3.5" />
              <span>Platform Administration</span>
            </div>
            <p className="mt-0.5 text-slate-400">Enqopa Governance Portal</p>
          </div>
        ) : (
          <div className="flex justify-center text-[#F59E0B]">
            <Activity className="h-4 w-4" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {/* Mobile / Tablet drawer sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B2239]/55"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64">{sidebarBody}</aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:inline-flex"
              aria-label="Toggle sidebar"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {currentGroup.label}
              </p>
              <h1 className="truncate text-sm font-bold leading-tight text-[#0B2239] sm:text-lg">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((o) => !o)}
              aria-label="Toggle search"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 md:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Desktop Global Search */}
            <div ref={searchRef} className="relative hidden md:block md:w-64 lg:w-80">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 focus-within:border-[#0B2239] focus-within:bg-white">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchResults) setSearchOpen(true);
                  }}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search merchant, order ref, tx ref..."
                  className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
                />
                {searchLoading && (
                  <span className="h-3 w-3 animate-spin rounded-full border border-slate-400 border-t-transparent" />
                )}
              </div>

              {searchOpen && searchResults && (
                <div className="absolute right-0 mt-1.5 w-96 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  {searchResults.merchants.length === 0 &&
                  searchResults.orders.length === 0 &&
                  searchResults.transactions.length === 0 ? (
                    <p className="p-3 text-xs text-slate-500">
                      No matching merchants, orders, or transactions.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.merchants.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Merchants
                          </p>
                          {searchResults.merchants.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                navigate(`/admin/merchants?q=${encodeURIComponent(m.displayName)}`)
                              }
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                            >
                              <span className="font-medium text-[#0B2239]">{m.displayName}</span>
                              <span className="text-[11px] text-slate-500">{m.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.orders.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Orders
                          </p>
                          {searchResults.orders.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() =>
                                navigate(`/admin/orders?q=${encodeURIComponent(o.referenceCode)}`)
                              }
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                            >
                              <span className="font-mono font-medium text-[#0B2239]">
                                {o.referenceCode}
                              </span>
                              <span className="tabular-nums text-slate-600">
                                {formatEtbFromSantim(o.totalPayableSantim)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.transactions.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Transactions
                          </p>
                          {searchResults.transactions.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() =>
                                navigate(`/admin/transactions?q=${encodeURIComponent(t.order.referenceCode)}`)
                              }
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                            >
                              <span className="font-mono text-[#0B2239]">
                                {t.order.referenceCode}
                              </span>
                              <span className="tabular-nums text-slate-600">
                                {formatEtbFromSantim(t.amountRequestedSantim)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              >
                <Bell className="h-4 w-4" />
                {(notifications?.alertCount ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-bold text-[#0B2239]">
                    {notifications?.alertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-[#0B2239]">
                      Platform Alerts & Activity
                    </span>
                    <span className="text-[11px] text-emerald-600 font-semibold">Live</span>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto text-xs">
                    {notifications && notifications.alerts.length > 0 ? (
                      notifications.alerts.map((al) => (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() => navigate(al.route)}
                          className="w-full rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-left text-amber-900 hover:bg-amber-100/70"
                        >
                          {al.title}
                        </button>
                      ))
                    ) : (
                      <p className="py-2 text-slate-500">
                        All operational queues are clear.
                      </p>
                    )}

                    {notifications && notifications.smsLogs.length > 0 && (
                      <div className="border-t border-slate-100 pt-2">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Recent Dispatched Notifications
                        </p>
                        {notifications.smsLogs.slice(0, 4).map((n) => (
                          <div
                            key={n.id}
                            className="flex items-center justify-between py-1 text-[11px] text-slate-600"
                          >
                            <span className="truncate">{n.templateKey}</span>
                            <span className="font-mono text-slate-400">{n.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B2239] text-xs font-bold text-[#F59E0B]">
                  {user?.fullName?.slice(0, 1).toUpperCase() ?? "A"}
                </div>
                <div className="hidden sm:block">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-[#0B2239]">
                    {user?.fullName ?? "Super Admin"}
                  </p>
                  <p className="text-[10px] font-medium text-[#D97706]">Administrator</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#0B2239]">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {user?.email ?? user?.phone}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#0B2239] px-2 py-0.5 text-[10px] font-semibold text-[#F59E0B]">
                      <UserCheck className="h-3 w-3" />
                      Enqopa Super Admin
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/admin/settings")}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Platform Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Store className="h-3.5 w-3.5" />
                    View Public Website
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>

          {/* Mobile Expandable Search Bar */}
          {mobileSearchOpen && (
            <div className="border-t border-slate-100 bg-white px-3 py-2.5 md:hidden">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 focus-within:border-[#0B2239] focus-within:bg-white">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search merchant, order ref, tx ref..."
                  className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
                />
                {searchLoading && (
                  <span className="h-3 w-3 animate-spin rounded-full border border-slate-400 border-t-transparent" />
                )}
              </div>
              {searchResults && (
                <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 text-xs">
                  {searchResults.merchants.length === 0 &&
                  searchResults.orders.length === 0 &&
                  searchResults.transactions.length === 0 ? (
                    <p className="p-2 text-slate-500">No matching results.</p>
                  ) : (
                    <>
                      {searchResults.merchants.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            navigate(`/admin/merchants?q=${encodeURIComponent(m.displayName)}`)
                          }
                          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="font-medium text-[#0B2239]">{m.displayName}</span>
                          <span className="text-[11px] text-slate-500">{m.status}</span>
                        </button>
                      ))}
                      {searchResults.orders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() =>
                            navigate(`/admin/orders?q=${encodeURIComponent(o.referenceCode)}`)
                          }
                          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="font-mono font-medium text-[#0B2239]">
                            {o.referenceCode}
                          </span>
                          <span className="tabular-nums text-slate-600">
                            {formatEtbFromSantim(o.totalPayableSantim)}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Fixed Mobile / Tablet Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_18px_rgba(11,34,57,0.06)] lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 items-stretch px-1 pb-[env(safe-area-inset-bottom)]">
          {MOBILE_BOTTOM_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/admin"}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition ${
                  isActive
                    ? "font-bold text-[#0B2239]"
                    : "text-slate-500 hover:text-[#0B2239]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#F59E0B]" />
                  )}
                  <span
                    className={`rounded-lg px-2.5 py-1 transition ${
                      isActive ? "bg-[#0B2239]/8 text-[#D97706]" : ""
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="More admin sections"
            aria-expanded={mobileOpen}
            className={`relative flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition ${
              mobileOpen || !isPrimaryBottomRoute
                ? "font-bold text-[#0B2239]"
                : "text-slate-500 hover:text-[#0B2239]"
            }`}
          >
            {(mobileOpen || !isPrimaryBottomRoute) && (
              <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#F59E0B]" />
            )}
            <span
              className={`relative rounded-lg px-2.5 py-1 transition ${
                mobileOpen || !isPrimaryBottomRoute ? "bg-[#0B2239]/8 text-[#D97706]" : ""
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              {!isPrimaryBottomRoute && (
                <span className="absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              )}
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
