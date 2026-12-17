import React from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  History,
  Keyboard,
  LayoutDashboard,
  Network,
  Package,
  Printer,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { NavSection } from '../../types/inventory';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'overview' | 'operations' | 'catalog' | 'admin';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'overview' },
  { id: 'central-stock', label: 'Central Office Stock', icon: Building2, group: 'overview' },
  { id: 'branches', label: 'Branch Management', icon: Network, group: 'overview' },
  { id: 'stock-in', label: 'Stock IN', icon: ArrowDownToLine, group: 'operations' },
  { id: 'stock-out', label: 'Stock OUT', icon: ArrowUpFromLine, group: 'operations' },
  { id: 'stock-transfer', label: 'Stock Transfer', icon: ArrowLeftRight, group: 'operations' },
  { id: 'inventory-items', label: 'Inventory Items', icon: Package, group: 'catalog' },
  { id: 'cartridge-management', label: 'Cartridge Management', icon: Printer, group: 'catalog' },
  { id: 'keyboard-mouse', label: 'Keyboard & Mouse', icon: Keyboard, group: 'catalog' },
  { id: 'movement-history', label: 'Movement History', icon: History, group: 'admin' },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, group: 'admin' },
  { id: 'low-stock-alerts', label: 'Low Stock Alerts', icon: AlertTriangle, group: 'admin' },
  { id: 'user-management', label: 'User Management', icon: Users, group: 'admin' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'admin' },
];

export function PremierLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5v-9z" strokeLinejoin="round" />
          <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" strokeLinejoin="round" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-white whitespace-nowrap truncate">
            PREMIER IT STOCK
          </div>
          <div className="text-[11px] text-slate-400 whitespace-nowrap truncate">
            Movement Tracker
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  lowStockCount,
  pendingTransferCount,
}: {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  lowStockCount: number;
  pendingTransferCount: number;
}) {
  const groups: Array<{ key: NavItem['group']; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'operations', label: 'Stock Operations' },
    { key: 'catalog', label: 'Catalogs' },
    { key: 'admin', label: 'Audit & Admin' },
  ];

  const renderContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-[#14243A] text-slate-200 select-none">
        <div
          className={`h-16 flex items-center border-b border-white/10 px-4 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <PremierLogo compact={isCompact} />
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {isCompact && !isMobile && (
          <div className="flex justify-center py-2 border-b border-white/10">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {groups.map((grp) => {
            const items = NAV_ITEMS.filter((i) => i.group === grp.key);
            return (
              <div key={grp.key}>
                {!isCompact && (
                  <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
                    {grp.label}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const badgeCount =
                      item.id === 'low-stock-alerts'
                        ? lowStockCount
                        : item.id === 'stock-transfer'
                        ? pendingTransferCount
                        : 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectSection(item.id);
                          if (isMobile) onCloseMobile();
                        }}
                        title={isCompact ? item.label : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#2563EB] text-white shadow-sm'
                            : 'text-slate-300 hover:bg-white/8 hover:text-white'
                        } ${isCompact ? 'justify-center px-0' : ''}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!isCompact && (
                          <>
                            <span className="flex-1 text-left truncate">{item.label}</span>
                            {badgeCount > 0 && (
                              <span
                                className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                                  item.id === 'low-stock-alerts'
                                    ? active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#DC2626]/20 text-red-200'
                                    : active
                                    ? 'bg-white/20 text-white'
                                    : 'bg-[#F59E0B]/20 text-amber-200'
                                }`}
                              >
                                {badgeCount}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {!isCompact && (
          <div className="px-4 py-3 border-t border-white/10 text-[11px] text-slate-400">
            Central Office &amp; 22 Branches
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#14243A]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
