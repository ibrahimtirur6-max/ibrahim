import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Building2,
  Clock,
  Database,
  Layers,
  Network,
  Package,
  XCircle,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { formatDateYYYYMMDD } from '../../services/inventoryService';
import type { NavSection } from '../../types/inventory';
import { StatusBadge } from '../ui/Primitives';

export function DashboardPage({
  onNavigate,
  onOpenBranch,
  onQuickRestock,
}: {
  onNavigate: (section: NavSection) => void;
  onOpenBranch: (branchId: string) => void;
  onQuickRestock: (itemId: string) => void;
}) {
  const {
    items,
    stockBalances,
    movements,
    locations,
    isSeeded,
    seeding,
    triggerInitializeData,
  } = useInventory();

  const [hoveredBranch, setHoveredBranch] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const todayStr = useMemo(() => formatDateYYYYMMDD(new Date()), []);

  const kpis = useMemo(() => {
    const centralStock = items.reduce((sum, i) => sum + i.centralStock, 0);
    const branchStock = items.reduce((sum, i) => sum + i.totalBranchStock, 0);
    const stockInToday = movements
      .filter((m) => m.transactionType === 'IN' && m.transactionDate === todayStr && m.status !== 'cancelled')
      .reduce((sum, m) => sum + m.quantity, 0);
    const stockOutToday = movements
      .filter((m) => m.transactionType === 'OUT' && m.transactionDate === todayStr && m.status !== 'cancelled')
      .reduce((sum, m) => sum + m.quantity, 0);
    const pendingTransfers = movements.filter(
      (m) => m.transactionType === 'TRANSFER' && m.status === 'pending',
    );
    const lowStockItems = items.filter((i) => i.centralStock > 0 && i.centralStock <= i.minStock);
    const outOfStockItems = items.filter((i) => i.centralStock === 0);

    return {
      totalSkus: items.length,
      totalUnits: centralStock + branchStock,
      centralStock,
      branchStock,
      stockInToday,
      stockOutToday,
      pendingCount: pendingTransfers.length,
      pendingUnits: pendingTransfers.reduce((s, m) => s + m.quantity, 0),
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
    };
  }, [items, movements, todayStr]);

  // A. Category Distribution (total stock = central + branch)
  const categoryStats = useMemo(() => {
    const map: Record<'Cartridge' | 'Keyboard' | 'Mouse', { central: number; branch: number; total: number }> = {
      Cartridge: { central: 0, branch: 0, total: 0 },
      Keyboard: { central: 0, branch: 0, total: 0 },
      Mouse: { central: 0, branch: 0, total: 0 },
    };
    for (const item of items) {
      map[item.category].central += item.centralStock;
      map[item.category].branch += item.totalBranchStock;
      map[item.category].total += item.centralStock + item.totalBranchStock;
    }
    const grand = map.Cartridge.total + map.Keyboard.total + map.Mouse.total;
    return { map, grand };
  }, [items]);

  // B. Branch-wise Stock Distribution (Branch 1..22)
  const branchDistribution = useMemo(() => {
    const branches = Array.from({ length: 22 }, (_, i) => ({
      branchNumber: i + 1,
      locationId: `branch-${i + 1}`,
      name: `Branch ${i + 1}`,
      shortName: `B${i + 1}`,
      cartridge: 0,
      keyboard: 0,
      mouse: 0,
      total: 0,
    }));
    for (const bal of stockBalances) {
      if (bal.locationType === 'branch' && bal.branchNumber >= 1 && bal.branchNumber <= 22) {
        const b = branches[bal.branchNumber - 1];
        if (bal.category === 'Cartridge') b.cartridge += bal.quantity;
        if (bal.category === 'Keyboard') b.keyboard += bal.quantity;
        if (bal.category === 'Mouse') b.mouse += bal.quantity;
        b.total += bal.quantity;
      }
    }
    const maxTotal = Math.max(1, ...branches.map((b) => b.total));
    return { branches, maxTotal };
  }, [stockBalances]);

  // C. Monthly Stock Movement (Stock IN vs Stock OUT)
  const monthlyMovements = useMemo(() => {
    const byMonth = new Map<string, { monthKey: string; label: string; inQty: number; outQty: number }>();
    for (const mv of movements) {
      if (mv.status === 'cancelled') continue;
      if (mv.transactionType !== 'IN' && mv.transactionType !== 'OUT') continue;
      const existing = byMonth.get(mv.monthKey) || {
        monthKey: mv.monthKey,
        label: new Date(`${mv.monthKey}-01T00:00:00`).toLocaleDateString(undefined, {
          month: 'short',
          year: '2-digit',
        }),
        inQty: 0,
        outQty: 0,
      };
      if (mv.transactionType === 'IN') existing.inQty += mv.quantity;
      if (mv.transactionType === 'OUT') existing.outQty += mv.quantity;
      byMonth.set(mv.monthKey, existing);
    }
    const sorted = Array.from(byMonth.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6);
    const maxVal = Math.max(1, ...sorted.flatMap((m) => [m.inQty, m.outQty]));
    return { months: sorted, maxVal };
  }, [movements]);

  const recentMovements = useMemo(() => movements.slice(0, 7), [movements]);

  const attentionItems = useMemo(
    () =>
      items
        .filter((i) => i.centralStock <= i.minStock)
        .sort((a, b) => a.centralStock - b.centralStock)
        .slice(0, 6),
    [items],
  );

  // Donut SVG math
  const donutSegments = useMemo(() => {
    const grand = categoryStats.grand || 1;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const specs = [
      { key: 'Cartridge' as const, color: '#14243A', count: categoryStats.map.Cartridge.total },
      { key: 'Keyboard' as const, color: '#2563EB', count: categoryStats.map.Keyboard.total },
      { key: 'Mouse' as const, color: '#16A34A', count: categoryStats.map.Mouse.total },
    ];
    let offset = 0;
    return specs.map((s) => {
      const pct = categoryStats.grand === 0 ? 0 : s.count / grand;
      const dash = pct * circumference;
      const seg = {
        ...s,
        pct: Math.round(pct * 100),
        dasharray: `${dash} ${circumference - dash}`,
        dashoffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [categoryStats]);

  const kpiCards = [
    {
      label: 'Total Items',
      value: kpis.totalSkus.toLocaleString(),
      sub: `${kpis.totalUnits.toLocaleString()} total units across network`,
      icon: Package,
      iconBg: 'bg-[#14243A]/8 text-[#14243A]',
      onClick: () => onNavigate('inventory-items'),
    },
    {
      label: 'Central Office Stock',
      value: kpis.centralStock.toLocaleString(),
      sub: 'Available at HQ central store',
      icon: Building2,
      iconBg: 'bg-[#2563EB]/10 text-[#2563EB]',
      onClick: () => onNavigate('central-stock'),
    },
    {
      label: 'Total Branch Stock',
      value: kpis.branchStock.toLocaleString(),
      sub: `Across ${Math.max(0, locations.filter((l) => l.type === 'branch').length)} branches`,
      icon: Network,
      iconBg: 'bg-[#14243A]/8 text-[#14243A]',
      onClick: () => onNavigate('branches'),
    },
    {
      label: 'Total Stock IN Today',
      value: kpis.stockInToday.toLocaleString(),
      sub: `Units received on ${todayStr}`,
      icon: ArrowDownToLine,
      iconBg: 'bg-[#16A34A]/10 text-[#16A34A]',
      onClick: () => onNavigate('stock-in'),
    },
    {
      label: 'Total Stock OUT Today',
      value: kpis.stockOutToday.toLocaleString(),
      sub: `Units issued on ${todayStr}`,
      icon: ArrowUpFromLine,
      iconBg: 'bg-[#DC2626]/10 text-[#DC2626]',
      onClick: () => onNavigate('stock-out'),
    },
    {
      label: 'Pending Transfers',
      value: kpis.pendingCount.toLocaleString(),
      sub: `${kpis.pendingUnits.toLocaleString()} units in transit`,
      icon: Clock,
      iconBg: 'bg-[#F59E0B]/12 text-[#D97706]',
      onClick: () => onNavigate('stock-transfer'),
    },
    {
      label: 'Low Stock Alerts',
      value: kpis.lowStockCount.toLocaleString(),
      sub: 'At or below minimum threshold',
      icon: AlertTriangle,
      iconBg: 'bg-[#F59E0B]/12 text-[#D97706]',
      onClick: () => onNavigate('low-stock-alerts'),
    },
    {
      label: 'Out of Stock Items',
      value: kpis.outOfStockCount.toLocaleString(),
      sub: 'Zero units at Central Office',
      icon: XCircle,
      iconBg: 'bg-[#DC2626]/10 text-[#DC2626]',
      onClick: () => onNavigate('low-stock-alerts'),
    },
  ];

  return (
    <div className="space-y-6 animate-page-in">
      {/* First-Time Initialization Prompt */}
      {!isSeeded && (
        <div className="bg-white border border-[#2563EB]/30 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1E293B]">
                Initialize Central Office &amp; 22 Branch Locations
              </h2>
              <p className="text-xs text-[#64748B] mt-1 max-w-2xl leading-relaxed">
                Provision Central Office HQ, Branches 1–22, enterprise printer cartridges, keyboards,
                and optical mice catalog records in Firestore so all modules and branch ledgers are
                ready for live stock operations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={triggerInitializeData}
            disabled={seeding}
            className="px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors shrink-0 disabled:opacity-60"
          >
            {seeding ? 'Initializing Database...' : 'Initialize Enterprise Data'}
          </button>
        </div>
      )}

      {/* Top 8 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="group text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 hover:-translate-y-0.5 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-medium text-[#64748B]">{card.label}</span>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl sm:text-3xl font-bold text-[#1E293B] font-mono tabular-nums tracking-tight">
                {card.value}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <span className="truncate">{card.sub}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#2563EB] transition-opacity shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1: Category Distribution + Central Office vs Branch Stock + Monthly Stock Movement */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* A. Category Distribution */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#1E293B]">Category Distribution</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Total inventory share by category</p>
            </div>
            <Layers className="w-4 h-4 text-[#64748B]" />
          </div>

          <div className="flex items-center justify-center my-2">
            <div className="relative w-40 h-40">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r="56"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.key}
                    cx="70"
                    cy="70"
                    r="56"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                    className="transition-all duration-300"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold text-[#1E293B] font-mono tabular-nums">
                  {categoryStats.grand.toLocaleString()}
                </span>
                <span className="text-[11px] text-[#64748B]">Total Units</span>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
            {donutSegments.map((seg) => (
              <div key={seg.key} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-medium text-[#1E293B]">{seg.key}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="text-[#1E293B] font-semibold">
                    {seg.count.toLocaleString()}
                  </span>
                  <span className="text-[#64748B] w-9 text-right">{seg.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* C. Monthly Stock Movement */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#1E293B]">Monthly Stock Movement</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Stock IN vs Stock OUT volume</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" /> IN
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626]" /> OUT
              </span>
            </div>
          </div>

          {monthlyMovements.months.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#64748B] py-12">
              No monthly Stock IN or Stock OUT transactions recorded yet.
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-end pt-4">
              <div className="h-44 flex items-end justify-between gap-2 border-b border-slate-200 pb-2">
                {monthlyMovements.months.map((m) => {
                  const inPct = Math.round((m.inQty / monthlyMovements.maxVal) * 100);
                  const outPct = Math.round((m.outQty / monthlyMovements.maxVal) * 100);
                  const isHovered = hoveredMonth === m.monthKey;
                  return (
                    <div
                      key={m.monthKey}
                      onMouseEnter={() => setHoveredMonth(m.monthKey)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="relative flex-1 h-full flex flex-col items-center justify-end group"
                    >
                      {isHovered && (
                        <div className="absolute -top-2 z-10 bg-[#14243A] text-white text-[11px] rounded-md px-2 py-1 shadow-md whitespace-nowrap font-mono tabular-nums">
                          IN: {m.inQty} · OUT: {m.outQty}
                        </div>
                      )}
                      <div className="w-full flex items-end justify-center gap-1 h-36">
                        <div
                          className="w-3 sm:w-4 bg-[#16A34A] rounded-t-sm transition-all duration-200"
                          style={{ height: `${Math.max(4, inPct)}%` }}
                          title={`Stock IN: ${m.inQty}`}
                        />
                        <div
                          className="w-3 sm:w-4 bg-[#DC2626] rounded-t-sm transition-all duration-200"
                          style={{ height: `${Math.max(4, outPct)}%` }}
                          title={`Stock OUT: ${m.outQty}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2">
                {monthlyMovements.months.map((m) => (
                  <div
                    key={m.monthKey}
                    className="flex-1 text-center text-[11px] text-[#64748B] font-mono"
                  >
                    {m.label}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* D. Central Office vs Branch Stock */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#1E293B]">
                Central Office vs Branch Stock
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">HQ reserve vs 22-branch distribution</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#14243A]" /> Central
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" /> Branches
              </span>
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center space-y-5">
            {(['Cartridge', 'Keyboard', 'Mouse'] as const).map((cat) => {
              const row = categoryStats.map[cat];
              const total = row.central + row.branch || 1;
              const centralPct = Math.round((row.central / total) * 100);
              const branchPct = 100 - centralPct;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#1E293B]">{cat}</span>
                    <span className="font-mono text-[#64748B] tabular-nums">
                      Central: <strong className="text-[#1E293B]">{row.central}</strong> ·
                      Branches: <strong className="text-[#2563EB]">{row.branch}</strong>
                    </span>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-md overflow-hidden flex">
                    <div
                      className="h-full bg-[#14243A] transition-all duration-300"
                      style={{ width: `${row.central + row.branch === 0 ? 0 : centralPct}%` }}
                    />
                    <div
                      className="h-full bg-[#2563EB] transition-all duration-300"
                      style={{ width: `${row.central + row.branch === 0 ? 0 : branchPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-[#64748B]">Enterprise Split Ratio</span>
            <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
              {kpis.totalUnits > 0
                ? `${Math.round((kpis.centralStock / kpis.totalUnits) * 100)}% HQ / ${Math.round(
                    (kpis.branchStock / kpis.totalUnits) * 100,
                  )}% Branch`
                : '0% / 0%'}
            </span>
          </div>
        </div>
      </div>

      {/* B. Branch-wise Stock Distribution (Branch 1 to Branch 22) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-sm font-semibold text-[#1E293B]">
              Branch-wise Stock Distribution (Branch 1 – Branch 22)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Click any branch bar to inspect branch inventory and movement ledger
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#14243A]" /> Cartridge
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" /> Keyboard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" /> Mouse
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[680px]">
            <div className="h-48 flex items-end gap-1.5 border-b border-slate-200 pb-2 px-1">
              {branchDistribution.branches.map((b) => {
                const cH = (b.cartridge / branchDistribution.maxTotal) * 100;
                const kH = (b.keyboard / branchDistribution.maxTotal) * 100;
                const mH = (b.mouse / branchDistribution.maxTotal) * 100;
                const isHov = hoveredBranch === b.branchNumber;

                return (
                  <button
                    key={b.locationId}
                    type="button"
                    onClick={() => onOpenBranch(b.locationId)}
                    onMouseEnter={() => setHoveredBranch(b.branchNumber)}
                    onMouseLeave={() => setHoveredBranch(null)}
                    className="relative flex-1 h-full flex flex-col justify-end items-center group focus:outline-none"
                  >
                    {isHov && (
                      <div className="absolute -top-2 z-20 bg-[#14243A] text-white text-[11px] rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap pointer-events-none">
                        <div className="font-semibold">{b.name}</div>
                        <div className="font-mono text-slate-200 tabular-nums">
                          C: {b.cartridge} · K: {b.keyboard} · M: {b.mouse} (Total {b.total})
                        </div>
                      </div>
                    )}
                    <div className="w-full max-w-[22px] h-40 flex flex-col justify-end rounded-t overflow-hidden group-hover:ring-2 group-hover:ring-[#2563EB]/50 transition-all">
                      <div
                        className="w-full bg-[#16A34A]"
                        style={{ height: `${mH}%` }}
                      />
                      <div
                        className="w-full bg-[#2563EB]"
                        style={{ height: `${kH}%` }}
                      />
                      <div
                        className="w-full bg-[#14243A]"
                        style={{ height: `${cH}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 px-1 pt-2">
              {branchDistribution.branches.map((b) => (
                <div
                  key={b.locationId}
                  className="flex-1 text-center text-[11px] font-mono text-[#64748B]"
                >
                  {b.shortName}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Stock Movements (E) & Low Stock Items (F) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* E. Recent Stock Movements */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1E293B]">Recent Stock Movements</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Latest ledger transactions across HQ and branches</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('movement-history')}
              className="text-xs font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              View Full History
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-2.5 px-4">TXN ID</th>
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-4">Route</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentMovements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#64748B]">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentMovements.map((mv) => (
                    <tr key={mv.id} className="hover:bg-[#F5F7FB] transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[#1E293B] whitespace-nowrap">
                        <div>{mv.transactionId}</div>
                        <div className="text-[11px] text-[#64748B]">{mv.transactionDate}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#1E293B] truncate max-w-[200px]">
                          {mv.itemName}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {mv.category} · {mv.itemCode}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-[#64748B] whitespace-nowrap">
                        {mv.fromLocationName} → {mv.toLocationName}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusBadge
                          variant={
                            mv.transactionType === 'IN'
                              ? 'in'
                              : mv.transactionType === 'OUT'
                              ? 'out'
                              : 'transfer'
                          }
                          label={
                            mv.status === 'pending' ? 'Pending Transfer' : mv.transactionType
                          }
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                        {mv.quantity}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* F. Low Stock Items */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1E293B]">Low Stock Items</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Central Office items requiring replenishment</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('low-stock-alerts')}
              className="text-xs font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              All Alerts
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-4 text-right">Avail / Min</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {attentionItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#64748B]">
                      All Central Office inventory items are above minimum threshold.
                    </td>
                  </tr>
                ) : (
                  attentionItems.map((item) => {
                    const isOut = item.centralStock === 0;
                    return (
                      <tr key={item.id} className="hover:bg-[#F5F7FB] transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-[#1E293B] truncate max-w-[170px]">
                            {item.itemName}
                          </div>
                          <div className="text-[11px] text-[#64748B] font-mono">
                            {item.itemCode} · {item.category}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          <span className={isOut ? 'text-[#DC2626] font-bold' : 'text-[#D97706] font-bold'}>
                            {item.centralStock}
                          </span>
                          <span className="text-[#64748B]"> / {item.minStock}</span>
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusBadge
                            variant={isOut ? 'danger' : 'warning'}
                            label={isOut ? 'Out of Stock' : 'Low Stock'}
                          />
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onQuickRestock(item.id)}
                            className="px-2.5 py-1 text-xs font-medium text-[#2563EB] bg-[#2563EB]/8 hover:bg-[#2563EB]/15 rounded-md transition-colors whitespace-nowrap"
                          >
                            Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
