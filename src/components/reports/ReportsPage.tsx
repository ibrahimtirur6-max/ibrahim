import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { formatDateYYYYMMDD } from '../../services/inventoryService';
import type { ItemCategory } from '../../types/inventory';
import { exportToExcel, exportToPdf } from '../../utils/exportUtils';
import { StatusBadge } from '../ui/Primitives';

type ReportType =
  | 'daily'
  | 'monthly'
  | 'branch-wise'
  | 'category-wise'
  | 'item-wise'
  | 'stock-transfer'
  | 'low-stock';

const REPORT_TABS: Array<{ id: ReportType; label: string }> = [
  { id: 'daily', label: 'Daily Stock Report' },
  { id: 'monthly', label: 'Monthly Stock Report' },
  { id: 'branch-wise', label: 'Branch-wise Report' },
  { id: 'category-wise', label: 'Category-wise Report' },
  { id: 'item-wise', label: 'Item-wise Report' },
  { id: 'stock-transfer', label: 'Stock Transfer Report' },
  { id: 'low-stock', label: 'Low Stock Report' },
];

export function ReportsPage() {
  const { items, locations, stockBalances, movements, addToast } = useInventory();

  const [reportType, setReportType] = useState<ReportType>('daily');
  const [dateFrom, setDateFrom] = useState(() => formatDateYYYYMMDD());
  const [dateTo, setDateTo] = useState(() => formatDateYYYYMMDD());
  const [monthKey, setMonthKey] = useState(() => formatDateYYYYMMDD().slice(0, 7));
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ItemCategory>('ALL');

  const reportData = useMemo(() => {
    const matchCategory = (cat: ItemCategory) =>
      categoryFilter === 'ALL' || cat === categoryFilter;
    const matchLocation = (fromId: string, toId: string) =>
      branchFilter === 'ALL' || fromId === branchFilter || toId === branchFilter;

    if (reportType === 'daily') {
      const rows = movements.filter(
        (m) =>
          m.transactionDate >= dateFrom &&
          m.transactionDate <= dateTo &&
          matchCategory(m.category) &&
          matchLocation(m.fromLocationId, m.toLocationId),
      );
      return {
        title: 'Daily Stock Movement Report',
        subtitle: `Period: ${dateFrom} to ${dateTo}`,
        columns: ['TXN ID', 'Date', 'Type', 'Item', 'Category', 'From', 'To', 'Qty', 'Status'],
        rows: rows.map((m) => [
          m.transactionId,
          m.transactionDate,
          m.transactionType,
          m.itemName,
          m.category,
          m.fromLocationName,
          m.toLocationName,
          m.quantity,
          m.status,
        ]),
      };
    }

    if (reportType === 'monthly') {
      const rows = movements.filter(
        (m) =>
          m.monthKey === monthKey &&
          matchCategory(m.category) &&
          matchLocation(m.fromLocationId, m.toLocationId),
      );
      return {
        title: 'Monthly Stock Movement Report',
        subtitle: `Month: ${monthKey}`,
        columns: ['TXN ID', 'Date', 'Type', 'Item', 'Category', 'From', 'To', 'Qty', 'Issued By'],
        rows: rows.map((m) => [
          m.transactionId,
          m.transactionDate,
          m.transactionType,
          m.itemName,
          m.category,
          m.fromLocationName,
          m.toLocationName,
          m.quantity,
          m.issuedBy,
        ]),
      };
    }

    if (reportType === 'branch-wise') {
      const targetLocations = locations.filter(
        (l) => branchFilter === 'ALL' || l.id === branchFilter,
      );
      return {
        title: 'Branch-wise Inventory Valuation & Stock Report',
        subtitle: `Locations Covered: ${targetLocations.length}`,
        columns: [
          'Code',
          'Location',
          'Region',
          'Cartridges',
          'Keyboards',
          'Mice',
          'Total Units',
          'Low Stock SKUs',
        ],
        rows: targetLocations.map((loc) => {
          const bals = stockBalances.filter(
            (b) => b.locationId === loc.id && matchCategory(b.category),
          );
          const cart = bals.filter((b) => b.category === 'Cartridge').reduce((s, b) => s + b.quantity, 0);
          const kb = bals.filter((b) => b.category === 'Keyboard').reduce((s, b) => s + b.quantity, 0);
          const ms = bals.filter((b) => b.category === 'Mouse').reduce((s, b) => s + b.quantity, 0);
          const low = bals.filter((b) => b.quantity <= b.minStock).length;
          return [loc.code, loc.name, loc.region, cart, kb, ms, cart + kb + ms, low];
        }),
      };
    }

    if (reportType === 'category-wise') {
      const cats: ItemCategory[] = (['Cartridge', 'Keyboard', 'Mouse'] as ItemCategory[]).filter(
        (c) => matchCategory(c),
      );
      return {
        title: 'Category-wise Stock Summary Report',
        subtitle: 'Central Office vs 22 Branches by Equipment Category',
        columns: [
          'Category',
          'Active SKUs',
          'Central Stock',
          'Branch Stock',
          'Total Enterprise Stock',
          'Low/Out SKUs',
        ],
        rows: cats.map((cat) => {
          const list = items.filter((i) => i.category === cat);
          const central = list.reduce((s, i) => s + i.centralStock, 0);
          const branch = list.reduce((s, i) => s + i.totalBranchStock, 0);
          const low = list.filter((i) => i.centralStock <= i.minStock).length;
          return [cat, list.length, central, branch, central + branch, low];
        }),
      };
    }

    if (reportType === 'item-wise') {
      const list = items.filter((i) => matchCategory(i.category));
      return {
        title: 'Item-wise Master Stock Report',
        subtitle: `Total Catalog SKUs: ${list.length}`,
        columns: [
          'Item ID',
          'Category',
          'Item Name',
          'Model / Cartridge',
          'Central Qty',
          'Branch Qty',
          'Total Qty',
          'Min Stock',
        ],
        rows: list.map((i) => [
          i.itemCode,
          i.category,
          i.itemName,
          i.cartridgeModel || i.model || '-',
          i.centralStock,
          i.totalBranchStock,
          i.centralStock + i.totalBranchStock,
          i.minStock,
        ]),
      };
    }

    if (reportType === 'stock-transfer') {
      const list = movements.filter(
        (m) =>
          m.transactionType === 'TRANSFER' &&
          matchCategory(m.category) &&
          matchLocation(m.fromLocationId, m.toLocationId),
      );
      return {
        title: 'Stock Transfer Audit Report',
        subtitle: `Total Transfers: ${list.length}`,
        columns: [
          'TXN ID',
          'Date',
          'Item',
          'From Location',
          'To Location',
          'Qty',
          'Issued By',
          'Received By',
          'Status',
        ],
        rows: list.map((m) => [
          m.transactionId,
          m.transactionDate,
          m.itemName,
          m.fromLocationName,
          m.toLocationName,
          m.quantity,
          m.issuedBy,
          m.receivedBy,
          m.status,
        ]),
      };
    }

    // low-stock
    const lowRows = stockBalances.filter(
      (b) =>
        b.quantity <= b.minStock &&
        matchCategory(b.category) &&
        (branchFilter === 'ALL' || b.locationId === branchFilter),
    );
    return {
      title: 'Low Stock & Out of Stock Alert Report',
      subtitle: `Alerts Triggered: ${lowRows.length}`,
      columns: [
        'Location',
        'Item ID',
        'Category',
        'Item Name',
        'Available Qty',
        'Min Threshold',
        'Severity',
      ],
      rows: lowRows.map((b) => [
        b.locationName,
        b.itemCode,
        b.category,
        b.itemName,
        b.quantity,
        b.minStock,
        b.quantity === 0 ? 'Out of Stock' : 'Low Stock',
      ]),
    };
  }, [
    reportType,
    dateFrom,
    dateTo,
    monthKey,
    branchFilter,
    categoryFilter,
    movements,
    locations,
    stockBalances,
    items,
  ]);

  const handleExportExcel = () => {
    const formatted = reportData.rows.map((r) => {
      const obj: Record<string, string | number> = {};
      reportData.columns.forEach((col, idx) => {
        obj[col] = r[idx];
      });
      return obj;
    });
    exportToExcel(`Premier_IT_${reportType}_Report`, reportType, formatted);
    addToast({ type: 'success', title: 'Excel Report Downloaded' });
  };

  const handleDownloadPdf = () => {
    exportToPdf(
      `Premier_IT_${reportType}_Report`,
      reportData.title,
      reportData.subtitle,
      reportData.columns,
      reportData.rows,
    );
    addToast({ type: 'success', title: 'PDF Report Downloaded' });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5 animate-page-in">
      {/* Report Type Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                reportType === t.id
                  ? 'bg-[#14243A] text-white'
                  : 'bg-[#F5F7FB] text-[#64748B] hover:text-[#1E293B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Report Filters & Export Actions */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            {reportType === 'daily' && (
              <>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">From Date</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">To Date</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </>
            )}

            {reportType === 'monthly' && (
              <div>
                <label className="block text-[11px] text-[#64748B] mb-1">Select Month</label>
                <input
                  type="month"
                  value={monthKey}
                  onChange={(e) => setMonthKey(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg font-mono"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">Branch / Location</label>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Locations (HQ + 22 Branches)</option>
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
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ItemCategory)}
                className="w-full px-3 py-1.5 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Categories</option>
                <option value="Cartridge">Cartridge</option>
                <option value="Keyboard">Keyboard</option>
                <option value="Mouse">Mouse</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#15803D] bg-[#16A34A]/10 hover:bg-[#16A34A]/15 border border-[#16A34A]/25 rounded-lg"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
            >
              <FileText className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1E293B] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>
        </div>
      </div>

      {/* Report Preview Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-bold text-[#1E293B]">{reportData.title}</h2>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">{reportData.subtitle}</p>
          </div>
          <span className="text-xs font-mono text-[#64748B] tabular-nums">
            {reportData.rows.length} rows
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                {reportData.columns.map((col) => (
                  <th key={col} className="py-2.5 px-4 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.columns.length} className="py-10 text-center text-[#64748B]">
                    No records found for the selected report filters.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F5F7FB]">
                    {row.map((cell, cIdx) => {
                      const valStr = String(cell);
                      if (valStr === 'Out of Stock') {
                        return (
                          <td key={cIdx} className="py-2.5 px-4">
                            <StatusBadge variant="danger" label="Out of Stock" />
                          </td>
                        );
                      }
                      if (valStr === 'Low Stock') {
                        return (
                          <td key={cIdx} className="py-2.5 px-4">
                            <StatusBadge variant="warning" label="Low Stock" />
                          </td>
                        );
                      }
                      return (
                        <td
                          key={cIdx}
                          className={`py-2.5 px-4 ${
                            typeof cell === 'number' ? 'font-mono font-semibold tabular-nums' : ''
                          }`}
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
