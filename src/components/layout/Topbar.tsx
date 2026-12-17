import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Building2,
  ChevronDown,
  Clock,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { logOut } from '../../lib/firebase';
import { useInventory } from '../../context/InventoryContext';
import type { NavSection } from '../../types/inventory';
import { NAV_ITEMS } from './Sidebar';

export function Topbar({
  activeSection,
  onSelectSection,
  onOpenMobileMenu,
  onSelectBranchId,
}: {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
  onSelectBranchId: (branchId: string) => void;
}) {
  const { currentUser, firebaseUser, items, locations, movements } = useInventory();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentPageTitle =
    NAV_ITEMS.find((i) => i.id === activeSection)?.label || 'Dashboard';

  const alerts = useMemo(() => {
    const lowStock = items.filter((i) => i.centralStock > 0 && i.centralStock <= i.minStock);
    const outOfStock = items.filter((i) => i.centralStock === 0);
    const pendingTransfers = movements.filter(
      (m) => m.transactionType === 'TRANSFER' && m.status === 'pending',
    );
    return {
      lowStock,
      outOfStock,
      pendingTransfers,
      total: lowStock.length + outOfStock.length + pendingTransfers.length,
    };
  }, [items, movements]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { items: [], branches: [], movements: [] };
    return {
      items: items
        .filter(
          (i) =>
            i.itemCode.toLowerCase().includes(q) ||
            i.itemName.toLowerCase().includes(q) ||
            i.cartridgeModel.toLowerCase().includes(q) ||
            i.printerModel.toLowerCase().includes(q) ||
            i.model.toLowerCase().includes(q),
        )
        .slice(0, 4),
      branches: locations
        .filter(
          (l) =>
            l.name.toLowerCase().includes(q) ||
            l.code.toLowerCase().includes(q) ||
            l.region.toLowerCase().includes(q),
        )
        .slice(0, 4),
      movements: movements
        .filter(
          (m) =>
            m.transactionId.toLowerCase().includes(q) ||
            m.itemName.toLowerCase().includes(q) ||
            m.toLocationName.toLowerCase().includes(q),
        )
        .slice(0, 4),
    };
  }, [searchQuery, items, locations, movements]);

  const hasSearchResults =
    searchResults.items.length > 0 ||
    searchResults.branches.length > 0 ||
    searchResults.movements.length > 0;

  const formattedDateTime = useMemo(
    () =>
      now.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [now],
  );

  const displayName =
    currentUser?.displayName || firebaseUser?.displayName || 'IT Administrator';
  const roleLabel = currentUser?.role
    ? currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)
    : 'Operator';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-[#1E293B] hover:bg-slate-100 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-base sm:text-lg font-semibold text-[#1E293B] truncate">
          {currentPageTitle}
        </h1>
      </div>

      {/* Global Search */}
      <div ref={searchRef} className="relative flex-1 max-w-md hidden md:block">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search items, cartridge models, branches, or TXN ID..."
            className="w-full pl-9 pr-8 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg text-[#1E293B] placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B]"
              aria-label="Clear global search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {searchOpen && searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40 animate-modal-in">
            {!hasSearchResults ? (
              <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                No inventory items, branches, or transactions match &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {searchResults.items.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                      Inventory Items
                    </div>
                    {searchResults.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectSection(
                            item.category === 'Cartridge'
                              ? 'cartridge-management'
                              : 'keyboard-mouse',
                          );
                          setSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-[#F5F7FB] text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Package className="w-4 h-4 text-[#2563EB] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#1E293B] truncate">
                              {item.itemName}
                            </p>
                            <p className="text-[11px] text-[#64748B] truncate font-mono">
                              {item.itemCode} · {item.cartridgeModel || item.model}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-[#1E293B] tabular-nums shrink-0">
                          {item.centralStock} HQ
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.branches.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                      Locations &amp; Branches
                    </div>
                    {searchResults.branches.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => {
                          if (loc.type === 'central') {
                            onSelectSection('central-stock');
                          } else {
                            onSelectBranchId(loc.id);
                            onSelectSection('branches');
                          }
                          setSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-[#F5F7FB] text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Building2 className="w-4 h-4 text-[#14243A] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#1E293B] truncate">
                              {loc.name}
                            </p>
                            <p className="text-[11px] text-[#64748B] truncate">
                              {loc.code} · {loc.region}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.movements.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                      Recent Movements
                    </div>
                    {searchResults.movements.map((mv) => (
                      <button
                        key={mv.id}
                        type="button"
                        onClick={() => {
                          onSelectSection('movement-history');
                          setSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-[#F5F7FB] text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ArrowLeftRight className="w-4 h-4 text-[#16A34A] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#1E293B] truncate">
                              {mv.itemName}
                            </p>
                            <p className="text-[11px] text-[#64748B] truncate font-mono">
                              {mv.transactionId} · {mv.fromLocationName} → {mv.toLocationName}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-[#1E293B] tabular-nums shrink-0">
                          {mv.quantity}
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

      {/* Right Actions: Date/Time, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#64748B] font-mono tabular-nums whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#64748B]" />
          <span>{formattedDateTime}</span>
        </div>

        {/* Notification Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((p) => !p)}
            className="relative p-2 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 transition-colors"
            aria-label="Stock alerts and pending notifications"
          >
            <Bell className="w-5 h-5" />
            {alerts.total > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded bg-[#DC2626] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {alerts.total > 99 ? '99+' : alerts.total}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40 animate-modal-in">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E293B]">
                  Operational Alerts ({alerts.total})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('low-stock-alerts');
                    setNotifOpen(false);
                  }}
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {alerts.total === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    All stock thresholds and transfers are nominal.
                  </div>
                ) : (
                  <>
                    {alerts.outOfStock.map((item) => (
                      <button
                        key={`oos-${item.id}`}
                        type="button"
                        onClick={() => {
                          onSelectSection('low-stock-alerts');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1E293B] truncate">
                            Out of Stock: {item.itemName}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Central Office · 0 units remaining
                          </p>
                        </div>
                      </button>
                    ))}
                    {alerts.lowStock.map((item) => (
                      <button
                        key={`low-${item.id}`}
                        type="button"
                        onClick={() => {
                          onSelectSection('low-stock-alerts');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1E293B] truncate">
                            Low Stock: {item.itemName}
                          </p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {item.centralStock} / {item.minStock} min threshold
                          </p>
                        </div>
                      </button>
                    ))}
                    {alerts.pendingTransfers.map((mv) => (
                      <button
                        key={`pend-${mv.id}`}
                        type="button"
                        onClick={() => {
                          onSelectSection('stock-transfer');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5"
                      >
                        <ArrowLeftRight className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1E293B] truncate">
                            Pending Transfer: {mv.quantity} × {mv.itemCode}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {mv.fromLocationName} → {mv.toLocationName}
                          </p>
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            {firebaseUser?.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-[#14243A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials || 'IT'}
              </div>
            )}
            <div className="hidden sm:block text-left min-w-0">
              <div className="text-xs font-semibold text-[#1E293B] truncate max-w-[130px] leading-tight">
                {displayName}
              </div>
              <div className="text-[11px] text-[#64748B] leading-tight">{roleLabel}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40 animate-modal-in">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                <p className="text-xs font-semibold text-[#1E293B] truncate">{displayName}</p>
                <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                  {currentUser?.email || firebaseUser?.email}
                </p>
                <p className="text-[11px] text-[#2563EB] font-medium mt-1">
                  Role: {roleLabel} · {currentUser?.department || 'IT Operations'}
                </p>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('user-management');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#1E293B] rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#64748B]" />
                  User Management
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#1E293B] rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <Settings className="w-3.5 h-3.5 text-[#64748B]" />
                  ERP Settings
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    logOut();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#DC2626] rounded-lg hover:bg-[#DC2626]/8 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
