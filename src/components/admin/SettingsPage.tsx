import React, { useEffect, useState } from 'react';
import { Save, Settings as SettingsIcon } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { updateOrganizationSettings } from '../../services/inventoryService';

export function SettingsPage() {
  const { settings, currentUser, firebaseUser, addToast } = useInventory();

  const [companyName, setCompanyName] = useState('PREMIER IT STOCK MOVEMENT TRACKER');
  const [defaultMinCartridge, setDefaultMinCartridge] = useState(15);
  const [defaultMinPeripheral, setDefaultMinPeripheral] = useState(25);
  const [requireTransferConfirmation, setRequireTransferConfirmation] = useState(true);
  const [lowStockAlertsEnabled, setLowStockAlertsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setCompanyName(settings.companyName);
      setDefaultMinCartridge(settings.defaultMinStockCartridge);
      setDefaultMinPeripheral(settings.defaultMinStockPeripheral);
      setRequireTransferConfirmation(settings.requireTransferConfirmation);
      setLowStockAlertsEnabled(settings.lowStockAlertsEnabled);
    }
  }, [settings]);

  const isAdmin = currentUser?.role === 'admin';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isAdmin) return;
    setSaving(true);
    try {
      await updateOrganizationSettings(
        {
          companyName,
          defaultMinStockCartridge: Number(defaultMinCartridge),
          defaultMinStockPeripheral: Number(defaultMinPeripheral),
          requireTransferConfirmation,
          lowStockAlertsEnabled,
          seeded: settings?.seeded ?? true,
        },
        firebaseUser.uid,
      );
      addToast({ type: 'success', title: 'ERP Settings Saved' });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        description: error instanceof Error ? error.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5 animate-page-in">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start gap-3 pb-5 border-b border-slate-200">
          <div className="w-10 h-10 rounded-lg bg-[#14243A]/8 text-[#14243A] flex items-center justify-center shrink-0">
            <SettingsIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">Organization ERP Configuration</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Configure default minimum stock thresholds and stock transfer approval workflows
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="pt-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
              Application &amp; Organization Title
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Default Min Stock (Cartridges)
              </label>
              <input
                type="number"
                min={0}
                required
                disabled={!isAdmin}
                value={defaultMinCartridge}
                onChange={(e) => setDefaultMinCartridge(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1.5">
                Default Min Stock (Keyboards &amp; Mice)
              </label>
              <input
                type="number"
                min={0}
                required
                disabled={!isAdmin}
                value={defaultMinPeripheral}
                onChange={(e) => setDefaultMinPeripheral(Number(e.target.value))}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg font-mono disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={requireTransferConfirmation}
                onChange={(e) => setRequireTransferConfirmation(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#2563EB]"
              />
              <div>
                <div className="text-xs font-semibold text-[#1E293B]">
                  Require Branch Receipt Confirmation for Stock Transfers
                </div>
                <div className="text-[11px] text-[#64748B]">
                  When enabled, stock transfers default to Pending until the receiving branch signs
                  off.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={lowStockAlertsEnabled}
                onChange={(e) => setLowStockAlertsEnabled(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#2563EB]"
              />
              <div>
                <div className="text-xs font-semibold text-[#1E293B]">
                  Enable Real-Time Low Stock Alerts
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Surface low-stock and out-of-stock notifications in the top navigation bar and
                  executive dashboard.
                </div>
              </div>
            </label>
          </div>

          {!isAdmin && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-[#64748B]">
              Only Administrator accounts can modify global ERP settings.
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={!isAdmin || saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
