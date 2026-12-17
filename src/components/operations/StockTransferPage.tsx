import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Send,
  X,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import {
  cancelPendingTransfer,
  confirmPendingTransfer,
  executeStockTransfer,
  formatDateYYYYMMDD,
} from '../../services/inventoryService';
import type { ItemCategory, StockMovement } from '../../types/inventory';
import { ConfirmDialog, SearchableSelect, StatusBadge } from '../ui/Primitives';

export function StockTransferPage({
  preselectedToLocationId,
  preselectedItemId,
}: {
  preselectedToLocationId?: string | null;
  preselectedItemId?: string | null;
}) {
  const {
    items,
    locations,
    movements,
    settings,
    currentUser,
    firebaseUser,
    getBalance,
    addToast,
  } = useInventory();

  const [fromLocationId, setFromLocationId] = useState('central');
  const [toLocationId, setToLocationId] = useState(preselectedToLocationId || 'branch-1');
  const [category, setCategory] = useState<'ALL' | ItemCategory>('ALL');
  const [itemId, setItemId] = useState(preselectedItemId || '');
  const [quantity, setQuantity] = useState(2);
  const [transactionDate, setTransactionDate] = useState(() => formatDateYYYYMMDD());
  const [issuedBy, setIssuedBy] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [remarks, setRemarks] = useState('');
  const [requireConfirmation, setRequireConfirmation] = useState<boolean>(
    settings?.requireTransferConfirmation ?? true,
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StockMovement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedToLocationId) setToLocationId(preselectedToLocationId);
  }, [preselectedToLocationId]);

  useEffect(() => {
    if (preselectedItemId) setItemId(preselectedItemId);
  }, [preselectedItemId]);

  useEffect(() => {
    setIssuedBy(currentUser?.displayName || firebaseUser?.displayName || 'Central IT Desk');
  }, [currentUser, firebaseUser]);

  useEffect(() => {
    const dest = locations.find((l) => l.id === toLocationId);
    if (dest) setReceivedBy(dest.managerName);
  }, [toLocationId, locations]);

  const fromLocation = useMemo(
    () => locations.find((l) => l.id === fromLocationId) || null,
    [locations, fromLocationId],
  );
  const toLocation = useMemo(
    () => locations.find((l) => l.id === toLocationId) || null,
    [locations, toLocationId],
  );

  const filteredItems = useMemo(
    () =>
      items.filter(
        (i) => i.status === 'active' && (category === 'ALL' || i.category === category),
      ),
    [items, category],
  );

  const selectedItem = useMemo(
    () => items.find((i) => i.id === itemId) || null,
    [items, itemId],
  );

  const sourceAvailable = useMemo(
    () => (itemId && fromLocationId ? getBalance(fromLocationId, itemId) : 0),
    [itemId, fromLocationId, getBalance],
  );

  const destAvailable = useMemo(
    () => (itemId && toLocationId ? getBalance(toLocationId, itemId) : 0),
    [itemId, toLocationId, getBalance],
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

  const itemOptions = useMemo(
    () =>
      filteredItems.map((i) => ({
        value: i.id,
        label: `${i.itemCode} — ${i.itemName}`,
        sublabel:
          i.category === 'Cartridge'
            ? `${i.printerModel} · ${i.cartridgeModel}`
            : `${i.category} · ${i.model}`,
        badgeText: `${getBalance(fromLocationId, i.id)} avail`,
      })),
    [filteredItems, fromLocationId, getBalance],
  );

  const pendingTransfers = useMemo(
    () =>
      movements.filter((m) => m.transactionType === 'TRANSFER' && m.status === 'pending'),
    [movements],
  );

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!itemId) {
      setErrorMsg('Please select an item to transfer.');
      return;
    }
    if (fromLocationId === toLocationId) {
      setErrorMsg('Source location and destination location must be different.');
      return;
    }
    if (!quantity || quantity <= 0) {
      setErrorMsg('Transfer quantity must be greater than zero.');
      return;
    }
    if (quantity > sourceAvailable) {
      setErrorMsg(
        `Insufficient stock at ${fromLocation?.name || 'source'}. Available: ${sourceAvailable}, Requested: ${quantity}.`,
      );
      return;
    }
    if (!issuedBy.trim() || !receivedBy.trim()) {
      setErrorMsg('Issued By and Received By fields are required.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmTransfer = async () => {
    if (!firebaseUser || submitting) return;
    setSubmitting(true);
    try {
      const txnId = await executeStockTransfer({
        fromLocationId,
        toLocationId,
        itemId,
        quantity: Math.floor(quantity),
        transactionDate,
        issuedBy: issuedBy.trim(),
        receivedBy: receivedBy.trim(),
        remarks: remarks.trim() || `Stock transfer to ${toLocation?.name}`,
        requireConfirmation,
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
      });
      setConfirmOpen(false);
      addToast({
        type: 'success',
        title: requireConfirmation ? 'Transfer Dispatched (Pending)' : 'Transfer Completed',
        description: `${txnId}: ${quantity} × ${selectedItem?.itemName} (${fromLocation?.name} → ${toLocation?.name})`,
      });
      setQuantity(1);
      setRemarks('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Stock transfer failed.';
      setErrorMsg(msg);
      setConfirmOpen(false);
      addToast({ type: 'error', title: 'Transfer Failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptPending = async (mv: StockMovement) => {
    if (actionBusyId) return;
    setActionBusyId(mv.id);
    try {
      await confirmPendingTransfer(
        mv.id,
        currentUser?.displayName || mv.receivedBy,
        `${mv.remarks} · Confirmed receipt`,
      );
      addToast({
        type: 'success',
        title: 'Transfer Receipt Confirmed',
        description: `${mv.quantity} × ${mv.itemName} credited to ${mv.toLocationName}.`,
      });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Confirmation Failed',
        description: error instanceof Error ? error.message : 'Could not confirm transfer.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelPending = async () => {
    if (!cancelTarget || actionBusyId) return;
    setActionBusyId(cancelTarget.id);
    try {
      await cancelPendingTransfer(cancelTarget.id);
      addToast({
        type: 'info',
        title: 'Transfer Cancelled',
        description: `${cancelTarget.quantity} × ${cancelTarget.itemName} restored to ${cancelTarget.fromLocationName}.`,
      });
      setCancelTarget(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Cancellation Failed',
        description: error instanceof Error ? error.message : 'Could not cancel transfer.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Visual Source -> Destination Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-11 items-center gap-4">
          <div className="md:col-span-5 p-4 rounded-xl bg-[#F5F7FB] border border-slate-200">
            <div className="text-[11px] font-medium text-[#64748B]">SOURCE LOCATION</div>
            <div className="flex items-center justify-between gap-2 mt-1">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#14243A] shrink-0" />
                <span className="text-sm font-bold text-[#1E293B] truncate">
                  {fromLocation?.name || 'Select Source'}
                </span>
              </div>
              {selectedItem && (
                <span className="text-xs font-mono font-semibold text-[#14243A] tabular-nums shrink-0">
                  {sourceAvailable} avail
                </span>
              )}
            </div>
          </div>

          <div className="md:col-span-1 flex justify-center">
            <div className="w-9 h-9 rounded-full bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>

          <div className="md:col-span-5 p-4 rounded-xl bg-[#F5F7FB] border border-slate-200">
            <div className="text-[11px] font-medium text-[#64748B]">DESTINATION LOCATION</div>
            <div className="flex items-center justify-between gap-2 mt-1">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="text-sm font-bold text-[#1E293B] truncate">
                  {toLocation?.name || 'Select Destination'}
                </span>
              </div>
              {selectedItem && (
                <span className="text-xs font-mono font-semibold text-[#2563EB] tabular-nums shrink-0">
                  {destAvailable} current
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Transfer Form + Pending Transfers */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-[#1E293B]">Create Stock Transfer</h2>
          <p className="text-xs text-[#64748B] mt-0.5 mb-5">
            Move inventory atomically between Central Office and any of the 22 company branches
          </p>

          <form onSubmit={handleOpenConfirm} className="space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/25 text-xs text-[#B91C1C]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  From Location
                </label>
                <SearchableSelect
                  options={locationOptions}
                  value={fromLocationId}
                  onChange={setFromLocationId}
                  searchPlaceholder="Search source location..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  To Location
                </label>
                <SearchableSelect
                  options={locationOptions}
                  value={toLocationId}
                  onChange={setToLocationId}
                  searchPlaceholder="Search destination location..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  Category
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
                  Transfer Date
                </label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">Item</label>
              <SearchableSelect
                options={itemOptions}
                value={itemId}
                onChange={setItemId}
                placeholder="Select item to transfer..."
                searchPlaceholder="Search item ID, name, printer or cartridge..."
              />
            </div>

            {selectedItem && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-[#F5F7FB] border border-slate-200 text-xs">
                <div>
                  <div className="text-[11px] text-[#64748B]">Printer Model</div>
                  <div className="font-medium text-[#1E293B] mt-0.5 truncate">
                    {selectedItem.printerModel || 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Cartridge / Model</div>
                  <div className="font-mono font-medium text-[#1E293B] mt-0.5 truncate">
                    {selectedItem.cartridgeModel || selectedItem.model}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Available at Source</div>
                  <div className="font-mono font-bold text-[#14243A] tabular-nums mt-0.5">
                    {sourceAvailable}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Current at Dest</div>
                  <div className="font-mono font-bold text-[#2563EB] tabular-nums mt-0.5">
                    {destAvailable}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                  Transfer Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, sourceAvailable)}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono font-semibold"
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
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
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
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">Remarks</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Courier tracking number or dispatch remarks..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#1E293B] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requireConfirmation}
                onChange={(e) => setRequireConfirmation(e.target.checked)}
                className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span>
                Require branch receipt confirmation (marks transfer as Pending until received)
              </span>
            </label>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting || !itemId}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Review &amp; Dispatch Transfer
              </button>
            </div>
          </form>
        </div>

        {/* Pending Transfers Queue */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#1E293B]">Pending Transfers Queue</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Confirm receipt to credit branch stock, or cancel to restore source
              </p>
            </div>
            <StatusBadge variant="warning" label={`${pendingTransfers.length} Pending`} />
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[560px]">
            {pendingTransfers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                <Clock className="w-5 h-5 mx-auto mb-2 text-slate-400" />
                No pending transfers in transit.
              </div>
            ) : (
              pendingTransfers.map((mv) => (
                <div key={mv.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#1E293B]">{mv.itemName}</div>
                      <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                        {mv.transactionId} · {mv.transactionDate}
                      </div>
                    </div>
                    <span className="text-sm font-mono font-bold text-[#2563EB] tabular-nums">
                      {mv.quantity} units
                    </span>
                  </div>
                  <div className="text-xs text-[#1E293B] bg-[#F5F7FB] rounded-lg px-3 py-2 flex items-center justify-between">
                    <span>{mv.fromLocationName}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span className="font-semibold">{mv.toLocationName}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Issued by {mv.issuedBy} · For {mv.receivedBy}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={actionBusyId === mv.id}
                      onClick={() => handleAcceptPending(mv)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-lg disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {actionBusyId === mv.id ? 'Updating...' : 'Confirm Receipt'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === mv.id}
                      onClick={() => setCancelTarget(mv)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-[#DC2626] bg-[#DC2626]/8 hover:bg-[#DC2626]/15 rounded-lg disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Transfer Confirmation Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmTransfer}
        loading={submitting}
        title="Confirm Stock Transfer"
        description="Review the source, destination, and quantity details below before executing this stock movement."
        confirmLabel={requireConfirmation ? 'Dispatch Pending Transfer' : 'Execute Transfer Now'}
        variant="primary"
        details={[
          { label: 'From Location', value: fromLocation?.name || fromLocationId },
          { label: 'To Location', value: toLocation?.name || toLocationId },
          { label: 'Item', value: selectedItem?.itemName || itemId },
          { label: 'Available Source Qty', value: String(sourceAvailable) },
          { label: 'Transfer Quantity', value: String(quantity) },
          { label: 'Issued By', value: issuedBy },
          { label: 'Received By', value: receivedBy },
          {
            label: 'Completion Mode',
            value: requireConfirmation ? 'Pending Receipt Sign-Off' : 'Immediate Completion',
          },
        ]}
      />

      {/* Cancel Pending Transfer Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelPending}
        loading={Boolean(actionBusyId)}
        title="Cancel Pending Transfer?"
        description="Cancelling this transfer will restore the reserved units back to the source location balance."
        confirmLabel="Cancel & Restore Stock"
        variant="danger"
        details={
          cancelTarget
            ? [
                { label: 'Transaction ID', value: cancelTarget.transactionId },
                { label: 'Item', value: cancelTarget.itemName },
                { label: 'Restore To', value: cancelTarget.fromLocationName },
                { label: 'Quantity', value: String(cancelTarget.quantity) },
              ]
            : undefined
        }
      />
    </div>
  );
}
