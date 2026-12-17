import type { Timestamp } from 'firebase/firestore';

export type ItemCategory = 'Cartridge' | 'Keyboard' | 'Mouse';
export type UserRole = 'admin' | 'manager' | 'operator' | 'viewer';
export type UserStatus = 'active' | 'inactive';
export type LocationType = 'central' | 'branch';
export type MovementType = 'IN' | 'OUT' | 'TRANSFER';
export type MovementStatus = 'completed' | 'pending' | 'cancelled';

export const ITEM_CATEGORIES: ItemCategory[] = ['Cartridge', 'Keyboard', 'Mouse'];

// Blueprint-synchronized validation constants
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  LOCATION_ID_PATTERN: /^(central|branch-([1-9]|1[0-9]|2[0-2]))$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
  DISPLAY_NAME_MAX: 100,
  DEPARTMENT_MAX: 80,
  ITEM_CODE_MAX: 32,
  ITEM_NAME_MAX: 120,
  BRAND_MAX: 60,
  MODEL_MAX: 80,
  PERSON_NAME_MAX: 100,
  REMARKS_MAX: 300,
} as const;

export type NavSection =
  | 'dashboard'
  | 'central-stock'
  | 'branches'
  | 'stock-in'
  | 'stock-out'
  | 'stock-transfer'
  | 'inventory-items'
  | 'cartridge-management'
  | 'keyboard-mouse'
  | 'movement-history'
  | 'reports'
  | 'low-stock-alerts'
  | 'user-management'
  | 'settings';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  assignedBranchId: string;
  status: UserStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LocationRecord {
  id: string;
  code: string;
  name: string;
  type: LocationType;
  branchNumber: number;
  region: string;
  managerName: string;
  contactPhone: string;
  updatedAt: Timestamp | null;
}

export interface InventoryItem {
  id: string;
  itemCode: string;
  category: ItemCategory;
  itemName: string;
  brand: string;
  printerBrand: string;
  printerModel: string;
  cartridgeModel: string;
  model: string;
  openingStock: number;
  minStock: number;
  centralStock: number;
  totalBranchStock: number;
  unit: string;
  status: 'active' | 'archived';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockBalance {
  id: string; // `${locationId}__${itemId}`
  locationId: string;
  locationName: string;
  locationType: LocationType;
  branchNumber: number;
  itemId: string;
  itemCode: string;
  itemName: string;
  category: ItemCategory;
  printerModel: string;
  cartridgeModel: string;
  model: string;
  quantity: number;
  minStock: number;
  updatedAt: Timestamp | null;
}

export interface StockMovement {
  id: string;
  transactionId: string;
  transactionType: MovementType;
  status: MovementStatus;
  transactionDate: string; // YYYY-MM-DD
  transactionTime: string; // HH:mm:ss
  monthKey: string; // YYYY-MM
  itemId: string;
  itemCode: string;
  itemName: string;
  category: ItemCategory;
  printerModel: string;
  cartridgeModel: string;
  model: string;
  fromLocationId: string;
  fromLocationName: string;
  toLocationId: string;
  toLocationName: string;
  quantity: number;
  issuedBy: string;
  receivedBy: string;
  remarks: string;
  createdByUid: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
}

export interface OrganizationSettings {
  companyName: string;
  defaultMinStockCartridge: number;
  defaultMinStockPeripheral: number;
  requireTransferConfirmation: boolean;
  lowStockAlertsEnabled: boolean;
  seeded: boolean;
  updatedByUid: string;
  updatedAt: Timestamp | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
