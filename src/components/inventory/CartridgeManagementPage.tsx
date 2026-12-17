import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Plus, Printer, Search } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { createInventoryItem, updateInventoryItem } from '../../services/inventoryService';
import type { InventoryItem } from '../../types/inventory';
import { EmptyState, Modal, StatusBadge } from '../ui/Primitives';

export function CartridgeManagementPage() {
  const { items, locations, stockBalances, firebaseUser, addToast } = useInventory();
  const [printerSearch, setPrinterSearch] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [branchMatrixItem, setBranchMatrixItem] = useState<InventoryItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [printerBrand, setPrinterBrand] = useState('HP');
  const [printerModel, setPrinterModel] = useState('');
  const [cartridgeBrand, setCartridgeBrand] = useState('HP');
  const [cartridgeModel, setCartridgeModel] = useState('');
  const [quantity, setQuantity] = useState(20);
  const [minStock, setMinStock] = useState(15);

  const cartridges = useMemo(() => {
    const pq = printerSearch.trim().toLowerCase();
    const cq = partSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (item.category !== 'Cartridge') return false;
      if (
        pq &&
        !item.printerModel.toLowerCase().includes(pq) &&
        !item.printerBrand.toLowerCase().includes(pq)
      ) {
        return false;
      }
      if (
        cq &&
        !item.cartridgeModel.toLowerCase().includes(cq) &&
        !item.itemCode.toLowerCase().includes(cq) &&
        !item.itemName.toLowerCase().includes(cq)
      ) {
        return false;
      }
      return true;
    });
  }, [items, printerSearch, partSearch]);

  // Grouped by Printer Model
  const groupedByPrinter = useMemo(() => {
    const map = new Map<string, InventoryItem[]>();
    for (const c of cartridges) {
      const key = c.printerModel || 'General / Unassigned Printer';
      const arr = map.get(key) || [];
      arr.push(c);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [cartridges]);

  const openAdd = () => {
    setItemCode(`ITM-${Math.floor(1100 + Math.random() * 8800)}`);
    setItemName('');
    setPrinterBrand('HP');
    setPrinterModel('');
    setCartridgeBrand('HP');
    setCartridgeModel('');
    setQuantity(20);
    setMinStock(15);
    setAddOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditItem(item);
    setItemName(item.itemName);
    setPrinterBrand(item.printerBrand);
    setPrinterModel(item.printerModel);
    setCartridgeBrand(item.brand);
    setCartridgeModel(item.cartridgeModel);
    setMinStock(item.minStock);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await createInventoryItem({
        itemCode,
        category: 'Cartridge',
        itemName: itemName || `${cartridgeBrand} ${cartridgeModel} Cartridge`,
        brand: cartridgeBrand,
        printerBrand,
        printerModel,
        cartridgeModel,
        model: cartridgeModel,
        openingStock: Number(quantity),
        minStock: Number(minStock),
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
      });
      addToast({ type: 'success', title: 'Cartridge Model Added' });
      setAddOpen(false);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Unable to Add Cartridge',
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
        brand: cartridgeBrand,
        printerBrand,
        printerModel,
        cartridgeModel,
        model: cartridgeModel,
        minStock: Number(minStock),
        status: editItem.status,
      });
      addToast({ type: 'success', title: 'Cartridge Updated' });
      setEditItem(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Error updating cartridge.',
      });
    } finally {
      setSaving(false);
    }
  };

  const branchStockList = useMemo(() => {
    if (!branchMatrixItem) return [];
    return locations.map((loc) => {
      const bal = stockBalances.find(
        (b) => b.locationId === loc.id && b.itemId === branchMatrixItem.id,
      );
      return {
        id: loc.id,
        code: loc.code,
        name: loc.name,
        type: loc.type,
        quantity: bal?.quantity ?? 0,
      };
    });
  }, [branchMatrixItem, locations, stockBalances]);

  return (
    <div className="space-y-5 animate-page-in">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={printerSearch}
              onChange={(e) => setPrinterSearch(e.target.value)}
              placeholder="Search by Printer Model..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={partSearch}
              onChange={(e) => setPartSearch(e.target.value)}
              placeholder="Search by Cartridge Part Number..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Cartridge Model
        </button>
      </div>

      {/* Grouped by Printer Model */}
      {groupedByPrinter.length === 0 ? (
        <EmptyState
          icon={<Printer className="w-5 h-5" />}
          title="No Cartridge Models Found"
          description="Try clearing your search filters or add a new printer cartridge model."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              Add Cartridge Model
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {groupedByPrinter.map(([printerModelName, list]) => (
            <div
              key={printerModelName}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Printer className="w-4 h-4 text-[#14243A]" />
                  <h3 className="text-sm font-semibold text-[#1E293B]">{printerModelName}</h3>
                  <span className="text-xs text-[#64748B]">
                    · {list[0]?.printerBrand || 'OEM'} · {list.length}{' '}
                    {list.length === 1 ? 'cartridge' : 'cartridges'}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-[#64748B]">
                      <th className="py-2.5 px-4">Item ID</th>
                      <th className="py-2.5 px-4">Cartridge Brand</th>
                      <th className="py-2.5 px-4">Part Number / Model</th>
                      <th className="py-2.5 px-4">Item Description</th>
                      <th className="py-2.5 px-4 text-right">Central Qty</th>
                      <th className="py-2.5 px-4 text-right">Branch Qty</th>
                      <th className="py-2.5 px-4 text-right">Min Level</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {list.map((c) => {
                      const isOut = c.centralStock === 0;
                      const isLow = c.centralStock > 0 && c.centralStock <= c.minStock;
                      return (
                        <tr key={c.id} className="hover:bg-[#F5F7FB]">
                          <td className="py-2.5 px-4 font-mono font-semibold text-[#14243A]">
                            {c.itemCode}
                          </td>
                          <td className="py-2.5 px-4">{c.brand}</td>
                          <td className="py-2.5 px-4 font-mono font-medium text-[#1E293B]">
                            {c.cartridgeModel}
                          </td>
                          <td className="py-2.5 px-4 text-[#64748B]">{c.itemName}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                            {c.centralStock}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#2563EB] font-semibold tabular-nums">
                            {c.totalBranchStock}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#64748B] tabular-nums">
                            {c.minStock}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusBadge
                              variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                              label={isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setBranchMatrixItem(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#2563EB] bg-[#2563EB]/8 hover:bg-[#2563EB]/15 rounded-md"
                              >
                                <Building2 className="w-3.5 h-3.5" />
                                Branch Stock
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                className="p-1.5 rounded-md text-[#64748B] hover:text-[#1E293B] hover:bg-slate-200/70"
                                title="Edit Cartridge"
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
            </div>
          ))}
        </div>
      )}

      {/* Add Cartridge Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Cartridge Model"
        subtitle="Register a printer toner or ink cartridge with Central Office opening stock"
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
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Printer Brand
              </label>
              <input
                type="text"
                required
                value={printerBrand}
                onChange={(e) => setPrinterBrand(e.target.value)}
                placeholder="HP / Canon / Brother"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Printer Model
              </label>
              <input
                type="text"
                required
                value={printerModel}
                onChange={(e) => setPrinterModel(e.target.value)}
                placeholder="e.g., HP LaserJet Pro M404dn"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Cartridge Brand
              </label>
              <input
                type="text"
                required
                value={cartridgeBrand}
                onChange={(e) => setCartridgeBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Cartridge Model / Part Number
              </label>
              <input
                type="text"
                required
                value={cartridgeModel}
                onChange={(e) => setCartridgeModel(e.target.value)}
                placeholder="e.g., CF259A (59A)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Item Name / Description
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., HP 59A Black Original Toner"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Initial Central Office Quantity
              </label>
              <input
                type="number"
                min={0}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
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
              {saving ? 'Saving...' : 'Save Cartridge'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Cartridge Modal */}
      <Modal
        open={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title="Edit Cartridge Details"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Printer Brand
              </label>
              <input
                type="text"
                required
                value={printerBrand}
                onChange={(e) => setPrinterBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Printer Model
              </label>
              <input
                type="text"
                required
                value={printerModel}
                onChange={(e) => setPrinterModel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Cartridge Brand
              </label>
              <input
                type="text"
                required
                value={cartridgeBrand}
                onChange={(e) => setCartridgeBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Cartridge Part Number
              </label>
              <input
                type="text"
                required
                value={cartridgeModel}
                onChange={(e) => setCartridgeModel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              {saving ? 'Saving...' : 'Update Cartridge'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Branch-wise Cartridge Stock Modal */}
      <Modal
        open={Boolean(branchMatrixItem)}
        onClose={() => setBranchMatrixItem(null)}
        title={`Branch-wise Cartridge Stock`}
        subtitle={
          branchMatrixItem
            ? `${branchMatrixItem.cartridgeModel} · ${branchMatrixItem.printerModel}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto">
          {branchStockList.map((loc) => (
            <div
              key={loc.id}
              className="flex items-center justify-between px-3.5 py-2.5 bg-[#F5F7FB] border border-slate-200 rounded-lg text-xs"
            >
              <div>
                <span className="font-mono text-[#64748B] mr-2">{loc.code}</span>
                <span className="font-medium text-[#1E293B]">{loc.name}</span>
              </div>
              <span
                className={`font-mono font-bold tabular-nums ${
                  loc.quantity === 0 ? 'text-[#DC2626]' : 'text-[#1E293B]'
                }`}
              >
                {loc.quantity}
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
