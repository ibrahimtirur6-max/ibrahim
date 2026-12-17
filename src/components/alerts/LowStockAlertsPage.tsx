import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownToLine, ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { EmptyState, StatusBadge } from '../ui/Primitives';

export function LowStockAlertsPage({
  onRestockCentral,
  onTransferToBranch,
}: {
  onRestockCentral: (itemId: string) => void;
  onTransferToBranch: (branchId: string, itemId: string) => void;
}) {
  const { stockBalances } = useInventory();
  const [scope, setScope] = useState<'ALL' | 'central' | 'branch'>('ALL');
  const [severity, setSeverity] = useState<'ALL' | 'out' | 'low'>('ALL');

  const alerts = useMemo(() => {
    return stockBalances
      .filter((b) => {
        if (b.quantity > b.minStock) return false;
        if (scope === 'central' && b.locationType !== 'central') return false;
        if (scope === 'branch' && b.locationType !== 'branch') return false;
        if (severity === 'out' && b.quantity !== 0) return false;
        if (severity === 'low' && b.quantity === 0) return false;
        return true;
      })
      .sort((a, b) => a.quantity - b.quantity || a.branchNumber - b.branchNumber);
  }, [stockBalances, scope, severity]);

  const counts = useMemo(() => {
    const allAlerts = stockBalances.filter((b) => b.quantity <= b.minStock);
    return {
      total: allAlerts.length,
      out: allAlerts.filter((b) => b.quantity === 0).length,
      low: allAlerts.filter((b) => b.quantity > 0).length,
    };
  }, [stockBalances]);

  return (
    <div className="space-y-5 animate-page-in">
      {/* Alert Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Total Threshold Alerts</div>
          <div className="text-2xl font-bold font-mono text-[#1E293B] tabular-nums mt-1">
            {counts.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Out of Stock (Zero Units)</div>
          <div className="text-2xl font-bold font-mono text-[#DC2626] tabular-nums mt-1">
            {counts.out}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Low Stock Warnings</div>
          <div className="text-2xl font-bold font-mono text-[#D97706] tabular-nums mt-1">
            {counts.low}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-lg">
          {(['ALL', 'central', 'branch'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                scope === s ? 'bg-white text-[#14243A] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {s === 'ALL'
                ? 'All Locations'
                : s === 'central'
                ? 'Central Office'
                : 'Branches 1–22'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-lg">
          {(['ALL', 'out', 'low'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverity(sev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                severity === sev ? 'bg-white text-[#14243A] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {sev === 'ALL' ? 'All Severities' : sev === 'out' ? 'Out of Stock' : 'Low Stock'}
            </button>
          ))}
        </div>
      </div>

      {/* Alerts Table */}
      {alerts.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5 text-[#16A34A]" />}
          title="No Active Stock Alerts"
          description="All monitored inventory locations are above their minimum threshold levels."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Item ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Min Threshold</th>
                  <th className="py-3 px-4">Alert Level</th>
                  <th className="py-3 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {alerts.map((b) => {
                  const isOut = b.quantity === 0;
                  return (
                    <tr key={b.id} className="hover:bg-[#F5F7FB]">
                      <td className="py-3 px-4 font-semibold text-[#1E293B]">
                        {b.locationName}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#14243A]">{b.itemCode}</td>
                      <td className="py-3 px-4">{b.category}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#1E293B]">{b.itemName}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {b.cartridgeModel || b.model}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                          isOut ? 'text-[#DC2626]' : 'text-[#D97706]'
                        }`}
                      >
                        {b.quantity}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums">
                        {b.minStock}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          variant={isOut ? 'danger' : 'warning'}
                          label={isOut ? 'Out of Stock' : 'Low Stock'}
                        />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {b.locationType === 'central' ? (
                          <button
                            type="button"
                            onClick={() => onRestockCentral(b.itemId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg"
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            Stock IN
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onTransferToBranch(b.locationId, b.itemId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            Transfer from HQ
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
