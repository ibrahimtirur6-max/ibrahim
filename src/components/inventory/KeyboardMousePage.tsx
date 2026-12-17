import React, { useMemo, useState } from 'react';
import { Edit3, Keyboard, Mouse, Plus, Search } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { createInventoryItem, updateInventoryItem } from '../../services/inventoryService';
import type { InventoryItem } from '../../types/inventory';
import { EmptyState, Modal, StatusBadge } from '../ui/Primitives';

export function KeyboardMousePage() {
  const { items, firebaseUser, addToast } = useInventory();
  const [tab, setTab] = useState<'ALL' | 'Keyboard' | 'Mouse'>('ALL');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [itemCode, setItemCode] = useState('');
  const [category, setCategory] = useState<'Keyboard' | 'Mouse'>('Keyboard');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [itemName, setItemName] = useState('');
  const [openingStock, setOpeningStock] = useState(30);
  const [minStock, setMinStock] = useState(25);

  const peripherals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (i.category !== 'Keyboard' && i.category !== 'Mouse') return false;
      if (tab !== 'ALL' && i.category !== tab) return false;
      if (!q) return true;
      return (
        i.itemCode.toLowerCase().includes(q) ||
        i.brand.toLowerCase().includes(q) ||
        i.model.toLowerCase().includes(q) ||
        i.itemName.toLowerCase().includes(q)
      );
    });
  }, [items, tab, search]);

  const summary = useMemo(() => {
    const kb = items.filter((i) => i.category === 'Keyboard');
    const ms = items.filter((i) => i.category === 'Mouse');
    return {
      kbCentral: kb.reduce((s, i) => s + i.centralStock, 0),
      kbBranch: kb.reduce((s, i) => s + i.totalBranchStock, 0),
      msCentral: ms.reduce((s, i) => s + i.centralStock, 0),
      msBranch: ms.reduce((s, i) => s + i.totalBranchStock, 0),
    };
  }, [items]);

  const openAdd = () => {
    setItemCode(`ITM-${Math.floor(2100 + Math.random() * 7800)}`);
    setCategory('Keyboard');
    setBrand('');
    setModel('');
    setItemName('');
    setOpeningStock(30);
    setMinStock(25);
    setAddOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditItem(item);
    setBrand(item.brand);
    setModel(item.model);
    setItemName(item.itemName);
    setMinStock(item.minStock);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await createInventoryItem({
        itemCode,
        category,
        itemName: itemName || `${brand} ${model} ${category}`,
        brand,
        printerBrand: '',
        printerModel: '',
        cartridgeModel: '',
        model,
        openingStock: Number(openingStock),
        minStock: Number(minStock),
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
      });
      addToast({ type: 'success', title: `${category} SKU Added` });
      setAddOpen(false);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Unable to Create Peripheral',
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
        itemName,
        brand,
        printerBrand: '',
        printerModel: '',
        cartridgeModel: '',
        model,
        minStock: Number(minStock),
        status: editItem.status,
      });
      addToast({ type: 'success', title: 'Peripheral Updated' });
      setEditItem(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Failed to update peripheral.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-page-in">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-[#64748B]">Keyboards (Central HQ)</div>
            <div className="text-2xl font-bold font-mono text-[#1E293B] tabular-nums mt-1">
              {summary.kbCentral}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
            <Keyboard className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-[#64748B]">Keyboards (22 Branches)</div>
            <div className="text-2xl font-bold font-mono text-[#2563EB] tabular-nums mt-1">
              {summary.kbBranch}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#14243A]/8 text-[#14243A] flex items-center justify-center">
            <Keyboard className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-[#64748B]">Mice (Central HQ)</div>
            <div className="text-2xl font-bold font-mono text-[#1E293B] tabular-nums mt-1">
              {summary.msCentral}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
            <Mouse className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-[#64748B]">Mice (22 Branches)</div>
            <div className="text-2xl font-bold font-mono text-[#16A34A] tabular-nums mt-1">
              {summary.msBranch}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#14243A]/8 text-[#14243A] flex items-center justify-center">
            <Mouse className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-lg">
            {(['ALL', 'Keyboard', 'Mouse'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === t ? 'bg-white text-[#14243A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                {t === 'ALL' ? 'All Peripherals' : `${t}s`}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, model, or item code..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Keyboard / Mouse
        </button>
      </div>

      {/* Quantity-Based Table (No individual serial number tracking) */}
      {peripherals.length === 0 ? (
        <EmptyState
          icon={<Keyboard className="w-5 h-5" />}
          title="No Peripheral SKUs Found"
          description="Track keyboards and mice purely by quantity across Central Office and branches."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              Add Peripheral SKU
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-3 px-4">Item ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4">Model</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Opening Stock</th>
                  <th className="py-3 px-4 text-right">Available Qty (HQ)</th>
                  <th className="py-3 px-4 text-right">Branches Qty</th>
                  <th className="py-3 px-4 text-right">Min Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {peripherals.map((item) => {
                  const isOut = item.centralStock === 0;
                  const isLow = item.centralStock > 0 && item.centralStock <= item.minStock;
                  return (
                    <tr key={item.id} className="hover:bg-[#F5F7FB]">
                      <td className="py-3 px-4 font-mono font-semibold text-[#14243A]">
                        {item.itemCode}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1E293B]">{item.category}</td>
                      <td className="py-3 px-4">{item.brand}</td>
                      <td className="py-3 px-4 font-mono text-[#1E293B]">{item.model}</td>
                      <td className="py-3 px-4 text-[#64748B]">{item.itemName}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums">
                        {item.openingStock}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                        {item.centralStock}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#2563EB] tabular-nums">
                        {item.totalBranchStock}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums">
                        {item.minStock}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                          label={isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-md text-[#64748B] hover:text-[#1E293B] hover:bg-slate-200/70"
                          title="Edit Peripheral"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Peripheral Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Keyboard / Mouse SKU"
        subtitle="Quantity-based tracking without individual serial numbers"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Item ID</label>
              <input
                type="text"
                required
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'Keyboard' | 'Mouse')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="Keyboard">Keyboard</option>
                <option value="Mouse">Mouse</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Brand</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Logitech, Dell, HP"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Model</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g., K120 USB / B100"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1">Item Name</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Logitech K120 Wired Business Keyboard"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Opening Stock</label>
              <input
                type="number"
                min={0}
                required
                value={openingStock}
                onChange={(e) => setOpeningStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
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
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={`Edit ${editItem?.itemCode || 'Peripheral'}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Brand</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Model</label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1">Item Name</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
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
              value={minStock}
              onChange={(e) => setMinStock(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
