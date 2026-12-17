import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Edit3,
  Keyboard,
  Mouse,
  Phone,
  Printer,
  Search,
  User,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { updateLocationRecord } from '../../services/inventoryService';
import type { LocationRecord } from '../../types/inventory';
import { EmptyState, Modal, StatusBadge } from '../ui/Primitives';

export function BranchManagementPage({
  selectedBranchId,
  onSelectBranchId,
  onStartTransferToBranch,
}: {
  selectedBranchId: string | null;
  onSelectBranchId: (branchId: string | null) => void;
  onStartTransferToBranch: (branchId: string) => void;
}) {
  const { locations, stockBalances, movements, currentUser, addToast } = useInventory();
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [editBranch, setEditBranch] = useState<LocationRecord | null>(null);
  const [managerName, setManagerName] = useState('');
  const [region, setRegion] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const branches = useMemo(() => {
    return locations.filter((l) => l.type === 'branch').sort((a, b) => a.branchNumber - b.branchNumber);
  }, [locations]);

  const branchCards = useMemo(() => {
    return branches.map((b) => {
      const bBalances = stockBalances.filter((sb) => sb.locationId === b.id);
      const cartridge = bBalances
        .filter((sb) => sb.category === 'Cartridge')
        .reduce((s, sb) => s + sb.quantity, 0);
      const keyboard = bBalances
        .filter((sb) => sb.category === 'Keyboard')
        .reduce((s, sb) => s + sb.quantity, 0);
      const mouse = bBalances
        .filter((sb) => sb.category === 'Mouse')
        .reduce((s, sb) => s + sb.quantity, 0);
      const total = cartridge + keyboard + mouse;
      const lowStockCount = bBalances.filter((sb) => sb.quantity <= sb.minStock).length;
      return {
        branch: b,
        cartridge,
        keyboard,
        mouse,
        total,
        lowStockCount,
      };
    });
  }, [branches, stockBalances]);

  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const b of branches) set.add(b.region);
    return Array.from(set).sort();
  }, [branches]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branchCards.filter((c) => {
      if (regionFilter !== 'ALL' && c.branch.region !== regionFilter) return false;
      if (!q) return true;
      return (
        c.branch.name.toLowerCase().includes(q) ||
        c.branch.code.toLowerCase().includes(q) ||
        c.branch.region.toLowerCase().includes(q) ||
        c.branch.managerName.toLowerCase().includes(q)
      );
    });
  }, [branchCards, search, regionFilter]);

  const selectedCard = useMemo(
    () => branchCards.find((c) => c.branch.id === selectedBranchId) || null,
    [branchCards, selectedBranchId],
  );

  const selectedBalances = useMemo(() => {
    if (!selectedBranchId) return [];
    return stockBalances
      .filter((b) => b.locationId === selectedBranchId)
      .sort((a, b) => a.itemCode.localeCompare(b.itemCode));
  }, [stockBalances, selectedBranchId]);

  const selectedMovements = useMemo(() => {
    if (!selectedBranchId) return [];
    return movements
      .filter((m) => m.fromLocationId === selectedBranchId || m.toLocationId === selectedBranchId)
      .slice(0, 25);
  }, [movements, selectedBranchId]);

  const canEditBranch = currentUser?.role === 'admin' || currentUser?.role === 'manager';

  const openEditBranch = (loc: LocationRecord) => {
    setEditBranch(loc);
    setManagerName(loc.managerName);
    setRegion(loc.region);
    setContactPhone(loc.contactPhone);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBranch) return;
    setSaving(true);
    try {
      await updateLocationRecord(editBranch.id, {
        name: editBranch.name,
        region,
        managerName,
        contactPhone,
      });
      addToast({ type: 'success', title: `${editBranch.name} Updated` });
      setEditBranch(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Unable to save branch changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Detailed Branch Dashboard View
  if (selectedCard) {
    const { branch, cartridge, keyboard, mouse, total, lowStockCount } = selectedCard;
    return (
      <div className="space-y-6 animate-page-in">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={() => onSelectBranchId(null)}
              className="p-2 rounded-lg border border-slate-200 text-[#1E293B] hover:bg-slate-50 transition-colors"
              aria-label="Back to all branches"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <span className="font-mono font-semibold text-[#2563EB]">{branch.code}</span>
                <span>·</span>
                <span>{branch.region}</span>
              </div>
              <h2 className="text-xl font-bold text-[#1E293B] mt-0.5">{branch.name} Dashboard</h2>
              <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Manager: {branch.managerName}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5" /> {branch.contactPhone}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canEditBranch && (
              <button
                type="button"
                onClick={() => openEditBranch(branch)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E293B] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Branch
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartTransferToBranch(branch.id)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Transfer Stock to {branch.name}
            </button>
          </div>
        </div>

        {/* Branch KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Total Branch Items</div>
            <div className="text-2xl font-bold font-mono text-[#1E293B] tabular-nums mt-1">
              {total}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Cartridge Stock</div>
            <div className="text-2xl font-bold font-mono text-[#14243A] tabular-nums mt-1">
              {cartridge}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Keyboard Stock</div>
            <div className="text-2xl font-bold font-mono text-[#2563EB] tabular-nums mt-1">
              {keyboard}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Mouse Stock</div>
            <div className="text-2xl font-bold font-mono text-[#16A34A] tabular-nums mt-1">
              {mouse}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-[#64748B]">Low / Zero Stock SKUs</div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                lowStockCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
              }`}
            >
              {lowStockCount}
            </div>
          </div>
        </div>

        {/* Branch Inventory Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-[#1E293B]">
              {branch.name} Current Inventory Balances
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-2.5 px-4">Item ID</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Item Name</th>
                  <th className="py-2.5 px-4">Model / Cartridge</th>
                  <th className="py-2.5 px-4 text-right">Available Qty</th>
                  <th className="py-2.5 px-4 text-right">Branch Min</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {selectedBalances.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#64748B]">
                      No stock allocated to this branch yet.
                    </td>
                  </tr>
                ) : (
                  selectedBalances.map((bal) => {
                    const isOut = bal.quantity === 0;
                    const isLow = bal.quantity > 0 && bal.quantity <= bal.minStock;
                    return (
                      <tr key={bal.id} className="hover:bg-[#F5F7FB]">
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#14243A]">
                          {bal.itemCode}
                        </td>
                        <td className="py-2.5 px-4">{bal.category}</td>
                        <td className="py-2.5 px-4 font-medium text-[#1E293B]">{bal.itemName}</td>
                        <td className="py-2.5 px-4 font-mono text-[#64748B]">
                          {bal.cartridgeModel || bal.model || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                          {bal.quantity}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[#64748B] tabular-nums">
                          {bal.minStock}
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusBadge
                            variant={isOut ? 'danger' : isLow ? 'warning' : 'success'}
                            label={isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Branch Movement History */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-[#1E293B]">
              {branch.name} Movement Ledger
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                  <th className="py-2.5 px-4">TXN ID</th>
                  <th className="py-2.5 px-4">Date &amp; Time</th>
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-4">From → To</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {selectedMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#64748B]">
                      No movements recorded for {branch.name}.
                    </td>
                  </tr>
                ) : (
                  selectedMovements.map((mv) => (
                    <tr key={mv.id} className="hover:bg-[#F5F7FB]">
                      <td className="py-2.5 px-4 font-mono">{mv.transactionId}</td>
                      <td className="py-2.5 px-4 font-mono text-[#64748B]">
                        {mv.transactionDate} {mv.transactionTime}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#1E293B]">{mv.itemName}</td>
                      <td className="py-2.5 px-4 text-[#64748B]">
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
                          label={mv.status === 'pending' ? 'Pending' : mv.transactionType}
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {mv.quantity}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Edit Branch Modal */}
        <Modal
          open={Boolean(editBranch)}
          onClose={() => setEditBranch(null)}
          title={`Edit ${editBranch?.name || ''}`}
        >
          <form onSubmit={handleSaveBranch} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Region</label>
              <input
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Branch IT Coordinator
              </label>
              <input
                type="text"
                required
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Contact Phone</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditBranch(null)}
                className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
              >
                {saving ? 'Saving...' : 'Save Branch'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-page-in">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search branches by number, code, region, or manager..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F5F7FB] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#2563EB]"
            />
          </div>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F5F7FB] border border-slate-200 rounded-lg text-[#1E293B]"
          >
            <option value="ALL">All Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-[#64748B] font-mono tabular-nums">
          {filteredCards.length} of {branches.length} Branches
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-5 h-5" />}
          title="No Branches Found"
          description="Initialize the enterprise dataset from the Dashboard or adjust your search filter."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCards.map(({ branch, cartridge, keyboard, mouse, total, lowStockCount }) => (
            <div
              key={branch.id}
              onClick={() => onSelectBranchId(branch.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectBranchId(branch.id);
              }}
              className="group bg-white border border-slate-200 rounded-xl p-5 hover:border-[#2563EB]/50 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[#64748B]">
                      {branch.code} · {branch.region}
                    </div>
                    <h3 className="text-base font-bold text-[#1E293B] mt-0.5 group-hover:text-[#2563EB] transition-colors">
                      Branch {branch.branchNumber}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#64748B]">Total Items</div>
                    <div className="text-lg font-bold font-mono text-[#14243A] tabular-nums">
                      {total}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-slate-100 text-xs">
                  <div>
                    <div className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Printer className="w-3 h-3" /> Cartridge
                    </div>
                    <div className="font-mono font-semibold text-[#1E293B] tabular-nums mt-0.5">
                      {cartridge}
                    </div>
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Keyboard className="w-3 h-3" /> Keyboard
                    </div>
                    <div className="font-mono font-semibold text-[#1E293B] tabular-nums mt-0.5">
                      {keyboard}
                    </div>
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Mouse className="w-3 h-3" /> Mouse
                    </div>
                    <div className="font-mono font-semibold text-[#1E293B] tabular-nums mt-0.5">
                      {mouse}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                {lowStockCount > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[#D97706] font-medium tabular-nums">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {lowStockCount} Low Stock
                  </span>
                ) : (
                  <span className="text-[#16A34A] font-medium">Stock Nominal</span>
                )}
                <span className="text-[#2563EB] font-medium group-hover:underline">
                  View Branch Details
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
