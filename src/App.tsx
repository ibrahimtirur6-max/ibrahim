import React, { useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryProvider, useInventory } from './context/InventoryContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { CentralStockPage } from './components/inventory/CentralStockPage';
import { BranchManagementPage } from './components/branches/BranchManagementPage';
import { StockInOutPage } from './components/operations/StockInOutPage';
import { StockTransferPage } from './components/operations/StockTransferPage';
import { CartridgeManagementPage } from './components/inventory/CartridgeManagementPage';
import { KeyboardMousePage } from './components/inventory/KeyboardMousePage';
import { MovementHistoryPage } from './components/operations/MovementHistoryPage';
import { ReportsPage } from './components/reports/ReportsPage';
import { LowStockAlertsPage } from './components/alerts/LowStockAlertsPage';
import { UserManagementPage } from './components/admin/UserManagementPage';
import { SettingsPage } from './components/admin/SettingsPage';
import { TableSkeleton, ToastContainer } from './components/ui/Primitives';
import type { NavSection } from './types/inventory';

function WorkspaceShell() {
  const {
    authReady,
    firebaseUser,
    dataLoading,
    items,
    movements,
    toasts,
    dismissToast,
  } = useInventory();

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [preselectedItemId, setPreselectedItemId] = useState<string | null>(null);
  const [preselectedToLocationId, setPreselectedToLocationId] = useState<string | null>(null);

  const lowStockCount = useMemo(
    () => items.filter((i) => i.centralStock <= i.minStock).length,
    [items],
  );

  const pendingTransferCount = useMemo(
    () =>
      movements.filter((m) => m.transactionType === 'TRANSFER' && m.status === 'pending').length,
    [movements],
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="text-sm font-medium text-[#1E293B]">
            Loading PREMIER IT STOCK MOVEMENT TRACKER...
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginScreen />;
  }

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    if (section !== 'branches') {
      setSelectedBranchId(null);
    }
  };

  const handleOpenBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    setActiveSection('branches');
  };

  const handleQuickRestock = (itemId: string) => {
    setPreselectedItemId(itemId);
    setActiveSection('stock-in');
  };

  const handleQuickTransferToBranch = (branchId: string, itemId?: string) => {
    setPreselectedToLocationId(branchId);
    if (itemId) setPreselectedItemId(itemId);
    setActiveSection('stock-transfer');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#1E293B]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        lowStockCount={lowStockCount}
        pendingTransferCount={pendingTransferCount}
      />

      <div
        className={`flex flex-col min-h-screen transition-[padding-left] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        <Topbar
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectBranchId={handleOpenBranch}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <TableSkeleton rows={6} />
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardPage
                  onNavigate={handleSelectSection}
                  onOpenBranch={handleOpenBranch}
                  onQuickRestock={handleQuickRestock}
                />
              )}
              {activeSection === 'central-stock' && (
                <CentralStockPage
                  mode="central"
                  onQuickAction={(type, itemId) => {
                    setPreselectedItemId(itemId);
                    if (type === 'IN') setActiveSection('stock-in');
                    if (type === 'OUT') setActiveSection('stock-out');
                    if (type === 'TRANSFER') setActiveSection('stock-transfer');
                  }}
                />
              )}
              {activeSection === 'inventory-items' && (
                <CentralStockPage
                  mode="catalog"
                  onQuickAction={(type, itemId) => {
                    setPreselectedItemId(itemId);
                    if (type === 'IN') setActiveSection('stock-in');
                    if (type === 'OUT') setActiveSection('stock-out');
                    if (type === 'TRANSFER') setActiveSection('stock-transfer');
                  }}
                />
              )}
              {activeSection === 'branches' && (
                <BranchManagementPage
                  selectedBranchId={selectedBranchId}
                  onSelectBranchId={setSelectedBranchId}
                  onStartTransferToBranch={(bId) => handleQuickTransferToBranch(bId)}
                />
              )}
              {activeSection === 'stock-in' && (
                <StockInOutPage mode="IN" preselectedItemId={preselectedItemId} />
              )}
              {activeSection === 'stock-out' && (
                <StockInOutPage mode="OUT" preselectedItemId={preselectedItemId} />
              )}
              {activeSection === 'stock-transfer' && (
                <StockTransferPage
                  preselectedToLocationId={preselectedToLocationId}
                  preselectedItemId={preselectedItemId}
                />
              )}
              {activeSection === 'cartridge-management' && <CartridgeManagementPage />}
              {activeSection === 'keyboard-mouse' && <KeyboardMousePage />}
              {activeSection === 'movement-history' && <MovementHistoryPage />}
              {activeSection === 'reports' && <ReportsPage />}
              {activeSection === 'low-stock-alerts' && (
                <LowStockAlertsPage
                  onRestockCentral={handleQuickRestock}
                  onTransferToBranch={handleQuickTransferToBranch}
                />
              )}
              {activeSection === 'user-management' && <UserManagementPage />}
              {activeSection === 'settings' && <SettingsPage />}
            </>
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <InventoryProvider>
        <WorkspaceShell />
      </InventoryProvider>
    </ErrorBoundary>
  );
}
