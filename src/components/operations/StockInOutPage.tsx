import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import {
  executeStockIn,
  executeStockOut,
  formatDateYYYYMMDD,
} from '../../services/inventoryService';
import type { ItemCategory } from '../../types/inventory';
import { SearchableSelect, StatusBadge } from '../ui/Primitives';

export function StockInOutPage({
  mode,
  preselectedItemId,
}: {
  mode: 'IN' | 'OUT';
  preselectedItemId?: string | null;
}) {
  const { items, locations, movements, currentUser, firebaseUser, getBalance, addToast } =
    useInventory();

  const isIn = mode === 'IN';

  const [category, setCategory] = useState<'ALL' | ItemCategory>('ALL');
  const [itemId, setItemId] = useState<string>(preselectedItemId || '');
  const [locationId, setLocationId] = useState<string>('central');
  const [transactionDate, setTransactionDate] = useState<string>(() => formatDateYYYYMMDD());
  const [quantity, setQuantity] = useState<number>(10);
  const [issuedBy, setIssuedBy] = useState<string>('');
  const [receivedBy, setReceivedBy] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedItemId) {
      setItemId(preselectedItemId);
    }
  }, [preselectedItemId]);

  useEffect(() => {
    const userLabel = currentUser?.displayName || firebaseUser?.displayName || 'IT Store Desk';
    if (isIn) {
      setIssuedBy('Authorized OEM Supplier');
      setReceivedBy(userLabel);
    } else {
      setIssuedBy(userLabel);
      setReceivedBy('');
    }
    setValidationError(null);
  }, [isIn, currentUser, firebaseUser]);

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      if (i.status !== 'active') return false;
      if (category !== 'ALL' && i.category !== category) return false;
      return true;
    });
  }, [items, category]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === itemId) || null,
    [items, itemId],
  );

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === locationId) || null,
    [locations, locationId],
  );

  const availableQty = useMemo(() => {
    if (!itemId || !locationId) return 0;
    return getBalance(locationId, itemId);
  }, [itemId, locationId, getBalance]);

  const itemOptions = useMemo(
    () =>
      filteredItems.map((i) => ({
        value: i.id,
        label: `${i.itemCode} — ${i.itemName}`,
        sublabel:
          i.category === 'Cartridge'
            ? `${i.printerModel} · Cartridge: ${i.cartridgeModel}`
            : `${i.category} · Model: ${i.model}`,
        badgeText: `${getBalance(locationId, i.id)} avail`,
      })),
    [filteredItems, locationId, getBalance],
  );

  const locationOptions = useMemo(
    () =>
      locations.map((l) => ({
        value: l.id,
        label: `${l.code} — ${l.name}`,
        sublabel: `${l.region} · ${l.managerName}`,
        badgeText: itemId ? `${getBalance(l.id, itemId)} qty` : undefined,
      })),
    [locations, itemId, getBalance],
  );

  const recentTypeMovements = useMemo(
    () => movements.filter((m) => m.transactionType === mode).slice(0, 8),
    [movements, mode],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!firebaseUser) return;

    if (!itemId) {
      setValidationError('Please select an inventory item.');
      return;
    }
    if (!locationId) {
      setValidationError('Please select a location.');
      return;
    }
    if (!quantity || quantity <= 0) {
      setValidationError('Quantity must be a positive whole number.');
      return;
    }
    if (!isIn && quantity > availableQty) {
      setValidationError(
        `Insufficient stock at ${selectedLocation?.name || locationId}. Available: ${availableQty}, Requested: ${quantity}.`,
      );
      return;
    }
    if (!issuedBy.trim() || !receivedBy.trim()) {
      setValidationError('Both Issued By and Received By are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        itemId,
        locationId,
        quantity: Math.floor(quantity),
        transactionDate,
        issuedBy: issuedBy.trim(),
        receivedBy: receivedBy.trim(),
        remarks: remarks.trim() || (isIn ? 'Stock IN recorded' : 'Stock OUT recorded'),
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
      };

      const txnId = isIn ? await executeStockIn(payload) : await executeStockOut(payload);
      addToast({
        type: 'success',
        title: isIn ? 'Stock IN Recorded' : 'Stock OUT Recorded',
        description: `${txnId}: ${quantity} × ${selectedItem?.itemName} (${selectedLocation?.name})`,
      });
      setQuantity(1);
      setRemarks('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Transaction failed.';
      setValidationError(msg);
      addToast({ type: 'error', title: 'Transaction Error', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-page-in">
      {/* Main Form */}
      <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div
          className={`px-6 py-4 border-b border-slate-200 flex items-center justify-between ${
            isIn ? 'bg-[#16A34A]/6' : 'bg-[#DC2626]/6'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                isIn
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#DC2626] text-white'
              }`}
            >
              {isIn ? (
                <ArrowDownToLine className="w-5 h-5" />
              ) : (
                <ArrowUpFromLine className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">
                {isIn ? 'Stock IN — Receive Inventory' : 'Stock OUT — Issue Inventory'}
              </h2>
              <p className="text-xs text-[#64748B]">
                {isIn
                  ? 'Log incoming supplier deliveries or restocks into Central Office or any branch'
                  : 'Record IT hardware or toner issuance from Central Office or branch stock'}
              </p>
            </div>
          </div>
          <StatusBadge variant={isIn ? 'in' : 'out'} label={isIn ? 'INBOUND' : 'OUTBOUND'} />
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {validationError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/25 text-xs text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Category + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Item Category
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-lg">
                {(['ALL', 'Cartridge', 'Keyboard', 'Mouse'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setItemId('');
                    }}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      category === cat
                        ? 'bg-white text-[#14243A] shadow-sm'
                        : 'text-[#64748B] hover:text-[#1E293B]'
                    }`}
                  >
                    {cat === 'ALL' ? 'All' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Transaction Date
              </label>
              <input
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Location Selector */}
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
              {isIn ? 'Destination Location' : 'Source Location'}
            </label>
            <SearchableSelect
              options={locationOptions}
              value={locationId}
              onChange={setLocationId}
              placeholder="Select Central Office or Branch 1–22..."
              searchPlaceholder="Filter locations..."
            />
          </div>

          {/* Item / Model Selector */}
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
              Item &amp; Model Selection
            </label>
            <SearchableSelect
              options={itemOptions}
              value={itemId}
              onChange={setItemId}
              placeholder="Select item by ID, name, printer model, or cartridge..."
              searchPlaceholder="Search item name, model, or part number..."
            />
          </div>

          {/* Live Available Stock Display */}
          {selectedItem && (
            <div className="p-4 rounded-xl bg-[#F5F7FB] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Package className="w-5 h-5 text-[#14243A] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#1E293B]">
                    {selectedItem.itemName}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    {selectedItem.category === 'Cartridge'
                      ? `Printer: ${selectedItem.printerModel} · Cartridge: ${selectedItem.cartridgeModel}`
                      : `Brand: ${selectedItem.brand} · Model: ${selectedItem.model}`}
                  </div>
                </div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <div className="text-[11px] text-[#64748B]">
                  Available at {selectedLocation?.name || 'Location'}
                </div>
                <div
                  className={`text-xl font-bold font-mono tabular-nums ${
                    availableQty === 0
                      ? 'text-[#DC2626]'
                      : availableQty <= selectedItem.minStock
                      ? 'text-[#D97706]'
                      : 'text-[#16A34A]'
                  }`}
                >
                  {availableQty} {selectedItem.unit}
                </div>
              </div>
            </div>
          )}

          {/* Quantity + Issued By + Received By */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                max={!isIn && selectedItem ? Math.max(1, availableQty) : undefined}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono font-semibold focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Issued By
              </label>
              <input
                type="text"
                required
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                placeholder={isIn ? 'Vendor / Supplier Name' : 'IT Staff Name'}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Received By
              </label>
              <input
                type="text"
                required
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                placeholder={isIn ? 'Store Receiver Name' : 'Department / Recipient'}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1.5">Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Purchase Order #, invoice reference, ticket ID, or department notes..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || !itemId}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${
                isIn
                  ? 'bg-[#16A34A] hover:bg-[#15803D]'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting
                ? 'Recording Transaction...'
                : isIn
                ? 'Confirm Stock IN'
                : 'Confirm Stock OUT'}
            </button>
          </div>
        </form>
      </div>

      {/* Recent Stock IN / OUT Ledger Side Panel */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#1E293B]">
              Recent Stock {mode} Transactions
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">Live ledger updates after submission</p>
          </div>
          <StatusBadge variant={isIn ? 'in' : 'out'} label={`${recentTypeMovements.length} shown`} />
        </div>

        <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[560px]">
          {recentTypeMovements.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              No Stock {mode} entries recorded yet.
            </div>
          ) : (
            recentTypeMovements.map((mv) => (
              <div key={mv.id} className="p-4 hover:bg-[#F5F7FB] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#1E293B]">{mv.itemName}</div>
                    <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                      {mv.transactionId} · {mv.transactionDate} {mv.transactionTime}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-bold font-mono tabular-nums ${
                      isIn ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isIn ? '+' : '-'}
                    {mv.quantity}
                  </div>
                </div>
                <div className="mt-2 text-[11px] text-[#64748B] flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    {mv.fromLocationName} → {mv.toLocationName}
                  </span>
                  <span>·</span>
                  <span>Issued: {mv.issuedBy}</span>
                  <span>·</span>
                  <span>Rec: {mv.receivedBy}</span>
                </div>
                {mv.remarks && (
                  <p className="mt-1 text-[11px] text-slate-500 italic">{mv.remarks}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
