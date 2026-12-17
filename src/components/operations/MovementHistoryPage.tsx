import React, { useMemo, useState } from 'react';
import { Download, History, RotateCcw, Search } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import type { ItemCategory, MovementType } from '../../types/inventory';
import { exportToExcel } from '../../utils/exportUtils';
import { EmptyState, StatusBadge } from '../ui/Primitives';

export function MovementHistoryPage() {
  const { movements, locations, items, addToast } = useInventory();

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ItemCategory>('ALL');
  const [itemFilter, setItemFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | MovementType>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((mv) => {
      if (dateFrom && mv.transactionDate < dateFrom) return false;
      if (dateTo && mv.transactionDate > dateTo) return false;
      if (
        locationFilter !== 'ALL' &&
        mv.fromLocationId !== locationFilter &&
        mv.toLocationId !== locationFilter
      ) {
        return false;
      }
      if (categoryFilter !== 'ALL' && mv.category !== categoryFilter) return false;
      if (itemFilter !== 'ALL' && mv.itemId !== itemFilter) return false;
      if (typeFilter !== 'ALL' && mv.transactionType !== typeFilter) return false;
      if (!q) return true;
      return (
        mv.transactionId.toLowerCase().includes(q) ||
        mv.itemName.toLowerCase().includes(q) ||
        mv.itemCode.toLowerCase().includes(q) ||
        mv.fromLocationName.toLowerCase().includes(q) ||
        mv.toLocationName.toLowerCase().includes(q) ||
        mv.issuedBy.toLowerCase().includes(q) ||
        mv.receivedBy.toLowerCase().includes(q)
      );
    });
  }, [
    movements,
    search,
    dateFrom,
    dateTo,
    locationFilter,
    categoryFilter,
    itemFilter,
    typeFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const resetFilters = () => {
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setLocationFilter('ALL');
    setCategoryFilter('ALL');
    setItemFilter('ALL');
    setTypeFilter('ALL');
    setPage(1);
  };

  const handleExport = () => {
    exportToExcel(
      'Stock_Movement_History',
      'Movement History',
      filtered.map((m) => ({
        'Transaction ID': m.transactionId,
        Date: m.transactionDate,
        Time: m.transactionTime,
        'Item Code': m.itemCode,
        Item: m.itemName,
        Category: m.category,
        'From Location': m.fromLocationName,
        'To Location': m.toLocationName,
        Quantity: m.quantity,
        Type: m.transactionType,
        Status: m.status,
        'Issued By': m.issuedBy,
        'Received By': m.receivedBy,
        Remarks: m.remarks,
      })),
    );
    addToast({ type: 'success', title: 'Movement History Exported' });
  };

  return (
    <div className="space-y-5 animate-page-in">
      {/* Advanced Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search TXN ID, item, location, issued by, or received by..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#64748B] hover:text-[#1E293B] bg-white border border-slate-200 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#14243A] hover:bg-[#1E3554] rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Branch / Location</label>
            <select
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'ALL' | ItemCategory);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Categories</option>
              <option value="Cartridge">Cartridge</option>
              <option value="Keyboard">Keyboard</option>
              <option value="Mouse">Mouse</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Item</label>
            <select
              value={itemFilter}
              onChange={(e) => {
                setItemFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Items</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.itemCode} — {i.itemName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">Transaction Type</label>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'ALL' | MovementType);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
            >
              <option value="ALL">All Types</option>
              <option value="IN">Stock IN</option>
              <option value="OUT">Stock OUT</option>
              <option value="TRANSFER">Stock Transfer</option>
            </select>
          </div>
        </div>
      </div>

      {/* History Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<History className="w-5 h-5" />}
          title="No Transactions Match Filters"
          description="Try broadening your date range, branch, category, or transaction type filters."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-3 px-4 whitespace-nowrap">Transaction ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Time</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">From Location</th>
                  <th className="py-3 px-4 whitespace-nowrap">To Location</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Qty</th>
                  <th className="py-3 px-4 whitespace-nowrap">Type / Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Issued By</th>
                  <th className="py-3 px-4 whitespace-nowrap">Received By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginated.map((mv) => (
                  <tr key={mv.id} className="hover:bg-[#F5F7FB] transition-colors">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#14243A] whitespace-nowrap">
                      {mv.transactionId}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#1E293B] whitespace-nowrap">
                      {mv.transactionDate}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#64748B] whitespace-nowrap">
                      {mv.transactionTime}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#1E293B]">{mv.itemName}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">{mv.itemCode}</div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">{mv.category}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#64748B]">
                      {mv.fromLocationName}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap font-medium text-[#1E293B]">
                      {mv.toLocationName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                      {mv.quantity}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge
                          variant={
                            mv.transactionType === 'IN'
                              ? 'in'
                              : mv.transactionType === 'OUT'
                              ? 'out'
                              : 'transfer'
                          }
                          label={mv.transactionType}
                        />
                        {mv.status === 'pending' && (
                          <StatusBadge variant="warning" label="Pending" />
                        )}
                        {mv.status === 'cancelled' && (
                          <StatusBadge variant="neutral" label="Cancelled" />
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#64748B]">{mv.issuedBy}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#64748B]">
                      {mv.receivedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-[#64748B]">
            <span className="tabular-nums">
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} transactions
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[#1E293B] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-2 font-mono tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[#1E293B] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
