import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import {
  createInventoryItem,
  formatFirestoreTimestamp,
  updateInventoryItem,
} from '../../services/inventoryService';
import type { InventoryItem, ItemCategory } from '../../types/inventory';
import { exportToExcel } from '../../utils/exportUtils';
import { EmptyState, Modal, StatusBadge } from '../ui/Primitives';

type SortField = 'itemCode' | 'itemName' | 'centralStock' | 'updatedAt';

export function CentralStockPage({
  mode = 'central',
  onQuickAction,
}: {
  mode?: 'central' | 'catalog';
  onQuickAction?: (type: 'IN' | 'OUT' | 'TRANSFER', itemId: string) => void;
}) {
  const { items, stockBalances, locations, firebaseUser, addToast } = useInventory();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ItemCategory>('ALL');
  const [modelFilter, setModelFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('itemCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [viewItem, setViewItem] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Add/Edit Form state
  const [formCode, setFormCode] = useState('');
  const [formCategory, setFormCategory] = useState<ItemCategory>('Cartridge');
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formPrinterBrand, setFormPrinterBrand] = useState('');
  const [formPrinterModel, setFormPrinterModel] = useState('');
  const [formCartridgeModel, setFormCartridgeModel] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formOpeningStock, setFormOpeningStock] = useState(0);
  const [formMinStock, setFormMinStock] = useState(15);
  const [formStatus, setFormStatus] = useState<'active' | 'archived'>('active');

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) {
      if (i.printerModel) set.add(i.printerModel);
      if (i.model) set.add(i.model);
    }
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => {
        if (categoryFilter !== 'ALL' && i.category !== categoryFilter) return false;
        if (modelFilter !== 'ALL' && i.printerModel !== modelFilter && i.model !== modelFilter) {
          return false;
        }
        if (!q) return true;
        return (
          i.itemCode.toLowerCase().includes(q) ||
          i.itemName.toLowerCase().includes(q) ||
          i.brand.toLowerCase().includes(q) ||
          i.printerModel.toLowerCase().includes(q) ||
          i.cartridgeModel.toLowerCase().includes(q) ||
          i.model.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'itemCode') cmp = a.itemCode.localeCompare(b.itemCode);
        if (sortField === 'itemName') cmp = a.itemName.localeCompare(b.itemName);
        if (sortField === 'centralStock') cmp = a.centralStock - b.centralStock;
        if (sortField === 'updatedAt') {
          cmp = (a.updatedAt?.toMillis?.() ?? 0) - (b.updatedAt?.toMillis?.() ?? 0);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [items, search, categoryFilter, modelFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const openAddModal = () => {
    setFormCode(`ITM-${Math.floor(1000 + Math.random() * 9000)}`);
    setFormCategory('Cartridge');
    setFormName('');
    setFormBrand('');
    setFormPrinterBrand('');
    setFormPrinterModel('');
    setFormCartridgeModel('');
    setFormModel('');
    setFormOpeningStock(10);
    setFormMinStock(15);
    setAddOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditItem(item);
    setFormCode(item.itemCode);
    setFormCategory(item.category);
    setFormName(item.itemName);
    setFormBrand(item.brand);
    setFormPrinterBrand(item.printerBrand);
    setFormPrinterModel(item.printerModel);
    setFormCartridgeModel(item.cartridgeModel);
    setFormModel(item.model);
    setFormMinStock(item.minStock);
    setFormStatus(item.status);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!formCode.trim() || !formName.trim() || !formBrand.trim()) {
      addToast({ type: 'error', title: 'Missing required fields' });
      return;
    }
    setSaving(true);
    try {
      await createInventoryItem({
        itemCode: formCode,
        category: formCategory,
        itemName: formName,
        brand: formBrand,
        printerBrand: formCategory === 'Cartridge' ? formPrinterBrand || formBrand : '',
        printerModel: formCategory === 'Cartridge' ? formPrinterModel : '',
        cartridgeModel: formCategory === 'Cartridge' ? formCartridgeModel : '',
        model: formCategory === 'Cartridge' ? formCartridgeModel || formModel : formModel,
        openingStock: Number(formOpeningStock),
        minStock: Number(formMinStock),
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
      });
      addToast({
        type: 'success',
        title: 'Inventory Item Added',
        description: `${formName} has been added to Central Office stock.`,
      });
      setAddOpen(false);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Unable to Create Item',
        description: error instanceof Error ? error.message : 'Validation failed.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      await updateInventoryItem(editItem.id, {
        itemName: formName,
        brand: formBrand,
        printerBrand: editItem.category === 'Cartridge' ? formPrinterBrand : '',
        printerModel: editItem.category === 'Cartridge' ? formPrinterModel : '',
        cartridgeModel: editItem.category === 'Cartridge' ? formCartridgeModel : '',
        model: editItem.category === 'Cartridge' ? formCartridgeModel || formModel : formModel,
        minStock: Number(formMinStock),
        status: formStatus,
      });
      addToast({
        type: 'success',
        title: 'Item Updated',
        description: `${formName} details saved.`,
      });
      setEditItem(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Unable to save changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = () => {
    exportToExcel(
      mode === 'central' ? 'Central_Office_Stock' : 'Enterprise_Inventory_Catalog',
      mode === 'central' ? 'Central Stock' : 'Inventory Catalog',
      filtered.map((item) => ({
        'Item ID': item.itemCode,
        Category: item.category,
        'Item Name': item.itemName,
        Brand: item.brand,
        'Printer Model': item.printerModel || '-',
        'Cartridge / Hardware Model': item.cartridgeModel || item.model || '-',
        'Central Office Qty': item.centralStock,
        'Branch Total Qty': item.totalBranchStock,
        'Minimum Stock': item.minStock,
        Status:
          item.centralStock === 0
            ? 'Out of Stock'
            : item.centralStock <= item.minStock
            ? 'Low Stock'
            : 'In Stock',
        'Last Updated': formatFirestoreTimestamp(item.updatedAt),
      })),
    );
    addToast({ type: 'success', title: 'Excel Export Downloaded' });
  };

  const viewBranchBreakdown = useMemo(() => {
    if (!viewItem) return [];
    return locations.map((loc) => {
      const bal = stockBalances.find(
        (b) => b.locationId === loc.id && b.itemId === viewItem.id,
      );
      return {
        locationId: loc.id,
        locationName: loc.name,
        code: loc.code,
        quantity: bal?.quantity ?? 0,
      };
    });
  }, [viewItem, locations, stockBalances]);

  return (
    <div className="space-y-5 animate-page-in">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search item ID, name, printer or cartridge model..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-lg">
            {(['ALL', 'Cartridge', 'Keyboard', 'Mouse'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-[#14243A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#64748B]" />
            <select
              value={modelFilter}
              onChange={(e) => {
                setModelFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">All Models</option>
              {modelOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E293B] bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add New Item
          </button>
        </div>
      </div>

      {/* Data Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No Matching Inventory Items"
          description="Adjust your search query or category filter, or register a new IT inventory SKU."
          action={
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8]"
            >
              Add New Item
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('itemCode')}
                      className="inline-flex items-center gap-1 hover:text-[#1E293B]"
                    >
                      Item ID <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('itemName')}
                      className="inline-flex items-center gap-1 hover:text-[#1E293B]"
                    >
                      Item Name <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Printer Model</th>
                  <th className="py-3 px-4 whitespace-nowrap">Cartridge / Model</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('centralStock')}
                      className="inline-flex items-center gap-1 hover:text-[#1E293B]"
                    >
                      {mode === 'central' ? 'Available Qty' : 'Central / Branch'}
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Min Stock</th>
                  <th className="py-3 px-4 whitespace-nowrap">Stock Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('updatedAt')}
                      className="inline-flex items-center gap-1 hover:text-[#1E293B]"
                    >
                      Last Updated <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginated.map((item) => {
                  const isOut = item.centralStock === 0;
                  const isLow = item.centralStock > 0 && item.centralStock <= item.minStock;
                  return (
                    <tr key={item.id} className="hover:bg-[#F5F7FB] transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-[#14243A] whitespace-nowrap">
                        {item.itemCode}
                      </td>
                      <td className="py-3 px-4 text-[#1E293B] whitespace-nowrap">{item.category}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#1E293B]">{item.itemName}</div>
                        <div className="text-[11px] text-[#64748B]">{item.brand}</div>
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">
                        {item.printerModel || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#1E293B] whitespace-nowrap">
                        {item.cartridgeModel || item.model || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#1E293B] tabular-nums whitespace-nowrap">
                        {mode === 'central' ? (
                          item.centralStock.toLocaleString()
                        ) : (
                          <span>
                            {item.centralStock}{' '}
                            <span className="text-[#64748B] font-normal">
                              / {item.totalBranchStock}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums">
                        {item.minStock}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge
                          variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                          label={isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        />
                      </td>
                      <td className="py-3 px-4 text-[#64748B] whitespace-nowrap font-mono text-[11px]">
                        {formatFirestoreTimestamp(item.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewItem(item)}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-[#2563EB] hover:bg-[#2563EB]/10 transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="p-1.5 rounded-md text-[#64748B] hover:text-[#1E293B] hover:bg-slate-200/70 transition-colors"
                            title="Edit Item"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="tabular-nums">
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} items
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[#1E293B] hover:bg-slate-50 disabled:opacity-40"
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
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-md text-[#1E293B] hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Item Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Inventory Item"
        subtitle="Register a cartridge, keyboard, or mouse SKU in Central Office stock"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Item ID</label>
              <input
                type="text"
                required
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as ItemCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              >
                <option value="Cartridge">Cartridge</option>
                <option value="Keyboard">Keyboard</option>
                <option value="Mouse">Mouse</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Item Name</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., HP 59A Black LaserJet Toner"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Brand</label>
              <input
                type="text"
                required
                value={formBrand}
                onChange={(e) => setFormBrand(e.target.value)}
                placeholder="e.g., HP, Canon, Logitech"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {formCategory === 'Cartridge' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Printer Brand
                </label>
                <input
                  type="text"
                  value={formPrinterBrand}
                  onChange={(e) => setFormPrinterBrand(e.target.value)}
                  placeholder="e.g., HP"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Printer Model
                </label>
                <input
                  type="text"
                  required
                  value={formPrinterModel}
                  onChange={(e) => setFormPrinterModel(e.target.value)}
                  placeholder="e.g., LaserJet Pro M404dn"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Cartridge Part No.
                </label>
                <input
                  type="text"
                  required
                  value={formCartridgeModel}
                  onChange={(e) => setFormCartridgeModel(e.target.value)}
                  placeholder="e.g., CF259A"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Hardware Model
              </label>
              <input
                type="text"
                required
                value={formModel}
                onChange={(e) => setFormModel(e.target.value)}
                placeholder="e.g., K120 USB"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Opening Stock (Central Office)
              </label>
              <input
                type="number"
                min={0}
                required
                value={formOpeningStock}
                onChange={(e) => setFormOpeningStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Minimum Stock Level
              </label>
              <input
                type="number"
                min={0}
                required
                value={formMinStock}
                onChange={(e) => setFormMinStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1E293B] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Create Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Item Modal */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={`Edit ${editItem?.itemCode || 'Item'}`}
        subtitle="Update catalog specifications and minimum threshold"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Item Name</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Brand</label>
              <input
                type="text"
                required
                value={formBrand}
                onChange={(e) => setFormBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {editItem?.category === 'Cartridge' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Printer Brand
                </label>
                <input
                  type="text"
                  value={formPrinterBrand}
                  onChange={(e) => setFormPrinterBrand(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Printer Model
                </label>
                <input
                  type="text"
                  value={formPrinterModel}
                  onChange={(e) => setFormPrinterModel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1">
                  Cartridge Part No.
                </label>
                <input
                  type="text"
                  value={formCartridgeModel}
                  onChange={(e) => setFormCartridgeModel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Hardware Model
              </label>
              <input
                type="text"
                value={formModel}
                onChange={(e) => setFormModel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Minimum Stock Level
              </label>
              <input
                type="number"
                min={0}
                required
                value={formMinStock}
                onChange={(e) => setFormMinStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Status</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as 'active' | 'archived')}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 text-sm font-medium text-[#1E293B] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Item Details Modal */}
      <Modal
        open={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem?.itemName || 'Item Details'}
        subtitle={
          viewItem
            ? `${viewItem.itemCode} · ${viewItem.category} · ${viewItem.brand}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {viewItem && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-[#F5F7FB] border border-slate-200 rounded-lg">
                <div className="text-[11px] text-[#64748B]">Central Office</div>
                <div className="text-lg font-bold font-mono text-[#1E293B] tabular-nums mt-0.5">
                  {viewItem.centralStock}
                </div>
              </div>
              <div className="p-3 bg-[#F5F7FB] border border-slate-200 rounded-lg">
                <div className="text-[11px] text-[#64748B]">All Branches</div>
                <div className="text-lg font-bold font-mono text-[#2563EB] tabular-nums mt-0.5">
                  {viewItem.totalBranchStock}
                </div>
              </div>
              <div className="p-3 bg-[#F5F7FB] border border-slate-200 rounded-lg">
                <div className="text-[11px] text-[#64748B]">Minimum Stock</div>
                <div className="text-lg font-bold font-mono text-[#1E293B] tabular-nums mt-0.5">
                  {viewItem.minStock}
                </div>
              </div>
              <div className="p-3 bg-[#F5F7FB] border border-slate-200 rounded-lg">
                <div className="text-[11px] text-[#64748B]">Opening Stock</div>
                <div className="text-lg font-bold font-mono text-[#64748B] tabular-nums mt-0.5">
                  {viewItem.openingStock}
                </div>
              </div>
            </div>

            {onQuickAction && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onQuickAction('IN', viewItem.id);
                    setViewItem(null);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg"
                >
                  Record Stock IN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onQuickAction('TRANSFER', viewItem.id);
                    setViewItem(null);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg"
                >
                  Transfer to Branch
                </button>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-[#1E293B] mb-2">
                Location Stock Breakdown (HQ + 22 Branches)
              </h4>
              <div className="border border-slate-200 rounded-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                {viewBranchBreakdown.map((loc) => (
                  <div
                    key={loc.locationId}
                    className="flex items-center justify-between px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[#64748B] mr-2">{loc.code}</span>
                      <span className="font-medium text-[#1E293B]">{loc.locationName}</span>
                    </div>
                    <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                      {loc.quantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
