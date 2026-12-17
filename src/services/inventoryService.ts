import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type AppUser,
  type InventoryItem,
  type ItemCategory,
  type LocationRecord,
  type OrganizationSettings,
  type StockBalance,
  type StockMovement,
  type UserRole,
  type UserStatus,
  VALIDATION_LIMITS,
} from '../types/inventory';

const ADMIN_BOOTSTRAP_EMAIL = 'ibrahimtirur6@gmail.com';

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function makeTxnId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `TXN-${y}${m}${d}-${rand}`;
}

export function formatDateYYYYMMDD(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeHHMMSS(date: Date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

export async function ensureUserProfile(firebaseUser: FirebaseUser): Promise<AppUser> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
  }

  if (snap.exists()) {
    return snap.data() as AppUser;
  }

  const email = sanitizeString(firebaseUser.email || 'operator@premier-it.local', 120);
  const displayName = sanitizeString(
    firebaseUser.displayName || email.split('@')[0] || 'IT Operator',
    VALIDATION_LIMITS.DISPLAY_NAME_MAX,
  );
  const isAdminEmail =
    email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL && firebaseUser.emailVerified;

  const payload = {
    uid: firebaseUser.uid,
    email,
    displayName,
    role: (isAdminEmail ? 'admin' : 'operator') as UserRole,
    department: isAdminEmail ? 'IT Infrastructure & Asset Control' : 'IT Operations',
    assignedBranchId: 'central',
    status: 'active' as UserStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, payload);
    const created = await getDoc(userRef);
    return (created.data() as AppUser) || ({
      ...payload,
      createdAt: null,
      updatedAt: null,
    } as AppUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
  }
}

export async function initializeEnterpriseDataset(uid: string, email: string): Promise<void> {
  const settingsRef = doc(db, 'settings', 'organization');
  try {
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists() && settingsSnap.data()?.seeded === true) {
      return;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/organization');
  }

  const regions = ['North Zone', 'South Zone', 'East Zone', 'West Zone', 'Metro Hub'];
  const managers = [
    'Aarav Mehta', 'Priya Nair', 'Rohan Kulkarni', 'Sneha Kapoor', 'Vikram Rao',
    'Ananya Iyer', 'Karthik Subramanian', 'Divya Sharma', 'Nikhil Verma', 'Meera Joshi',
    'Sanjay Gupta', 'Pooja Deshmukh', 'Arjun Menon', 'Kavita Krishnan', 'Rahul Bansal',
    'Neha Agarwal', 'Siddharth Jain', 'Ritu Malhotra', 'Deepak Choudhary', 'Swati Saxena',
    'Manish Tiwari', 'Shreya Chatterjee',
  ];

  const locations: Omit<LocationRecord, 'updatedAt'>[] = [
    {
      id: 'central',
      code: 'CO-HQ',
      name: 'Central Office',
      type: 'central',
      branchNumber: 0,
      region: 'Headquarters',
      managerName: 'Central IT Logistics',
      contactPhone: '+1 (800) 555-0100',
    },
    ...Array.from({ length: 22 }, (_, i) => {
      const num = i + 1;
      return {
        id: `branch-${num}`,
        code: `BR-${String(num).padStart(2, '0')}`,
        name: `Branch ${num}`,
        type: 'branch' as const,
        branchNumber: num,
        region: regions[i % regions.length],
        managerName: managers[i],
        contactPhone: `+1 (800) 555-${String(101 + num).padStart(4, '0')}`,
      };
    }),
  ];

  interface SeedItemDef {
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
    branchDist: number[]; // 22 entries for Branch 1..22
  }

  const seedItems: SeedItemDef[] = [
    {
      id: 'ITM-1001',
      itemCode: 'ITM-1001',
      category: 'Cartridge',
      itemName: 'HP 59A Black Original LaserJet Toner',
      brand: 'HP',
      printerBrand: 'HP',
      printerModel: 'HP LaserJet Pro M404dn',
      cartridgeModel: 'CF259A (59A)',
      model: 'CF259A',
      openingStock: 120,
      minStock: 25,
      centralStock: 68,
      branchDist: [4, 3, 2, 5, 3, 2, 4, 1, 3, 2, 4, 3, 2, 3, 2, 1, 4, 3, 2, 3, 2, 3],
    },
    {
      id: 'ITM-1002',
      itemCode: 'ITM-1002',
      category: 'Cartridge',
      itemName: 'HP 58A Black LaserJet Toner Cartridge',
      brand: 'HP',
      printerBrand: 'HP',
      printerModel: 'HP LaserJet Pro M428fdw',
      cartridgeModel: 'CF258A (58A)',
      model: 'CF258A',
      openingStock: 95,
      minStock: 20,
      centralStock: 14, // Low stock at Central
      branchDist: [3, 2, 4, 2, 1, 3, 2, 2, 3, 1, 2, 4, 2, 1, 3, 2, 2, 1, 3, 2, 2, 1],
    },
    {
      id: 'ITM-1003',
      itemCode: 'ITM-1003',
      category: 'Cartridge',
      itemName: 'Canon GPR-53 Black Toner Cartridge',
      brand: 'Canon',
      printerBrand: 'Canon',
      printerModel: 'Canon imageRUNNER ADVANCE C3530i',
      cartridgeModel: 'GPR-53 BK',
      model: 'GPR-53',
      openingStock: 75,
      minStock: 15,
      centralStock: 34,
      branchDist: [2, 1, 2, 1, 2, 1, 0, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2],
    },
    {
      id: 'ITM-1004',
      itemCode: 'ITM-1004',
      category: 'Cartridge',
      itemName: 'Brother TN-760 High Yield Black Toner',
      brand: 'Brother',
      printerBrand: 'Brother',
      printerModel: 'Brother HL-L2350DW',
      cartridgeModel: 'TN-760',
      model: 'TN-760',
      openingStock: 80,
      minStock: 18,
      centralStock: 0, // Out of stock at Central
      branchDist: [2, 3, 1, 2, 2, 1, 3, 2, 1, 2, 2, 1, 3, 2, 1, 2, 1, 2, 2, 1, 2, 2],
    },
    {
      id: 'ITM-1005',
      itemCode: 'ITM-1005',
      category: 'Cartridge',
      itemName: 'HP 414A Cyan LaserJet Toner Cartridge',
      brand: 'HP',
      printerBrand: 'HP',
      printerModel: 'HP Color LaserJet Pro M454dw',
      cartridgeModel: 'W2021A (414A)',
      model: 'W2021A',
      openingStock: 60,
      minStock: 12,
      centralStock: 26,
      branchDist: [1, 2, 1, 1, 2, 1, 1, 0, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
    },
    {
      id: 'ITM-1006',
      itemCode: 'ITM-1006',
      category: 'Cartridge',
      itemName: 'Canon 057 High Capacity Toner Cartridge',
      brand: 'Canon',
      printerBrand: 'Canon',
      printerModel: 'Canon imageCLASS MF445dw',
      cartridgeModel: 'CRG-057H',
      model: 'CRG-057H',
      openingStock: 65,
      minStock: 15,
      centralStock: 11, // Low stock
      branchDist: [2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 1],
    },
    {
      id: 'ITM-2001',
      itemCode: 'ITM-2001',
      category: 'Keyboard',
      itemName: 'Logitech K120 Wired Business Keyboard',
      brand: 'Logitech',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'K120 USB',
      openingStock: 180,
      minStock: 30,
      centralStock: 86,
      branchDist: [4, 3, 5, 4, 3, 4, 3, 2, 4, 3, 5, 3, 4, 3, 4, 2, 3, 4, 3, 4, 3, 4],
    },
    {
      id: 'ITM-2002',
      itemCode: 'ITM-2002',
      category: 'Keyboard',
      itemName: 'Dell KB216 Wired Multimedia Keyboard',
      brand: 'Dell',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'KB216-BK',
      openingStock: 140,
      minStock: 25,
      centralStock: 52,
      branchDist: [3, 2, 3, 4, 2, 3, 2, 3, 2, 3, 2, 3, 4, 2, 3, 2, 3, 2, 3, 2, 3, 3],
    },
    {
      id: 'ITM-2003',
      itemCode: 'ITM-2003',
      category: 'Keyboard',
      itemName: 'HP 125 Wired Ergonomic Keyboard',
      brand: 'HP',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'HP-125-KB',
      openingStock: 90,
      minStock: 20,
      centralStock: 15, // Low stock
      branchDist: [2, 2, 1, 2, 3, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 2],
    },
    {
      id: 'ITM-3001',
      itemCode: 'ITM-3001',
      category: 'Mouse',
      itemName: 'Logitech B100 Optical USB Mouse',
      brand: 'Logitech',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'B100-OPT',
      openingStock: 220,
      minStock: 35,
      centralStock: 104,
      branchDist: [5, 4, 6, 5, 4, 5, 4, 3, 5, 4, 5, 4, 5, 4, 5, 3, 4, 5, 4, 5, 4, 5],
    },
    {
      id: 'ITM-3002',
      itemCode: 'ITM-3002',
      category: 'Mouse',
      itemName: 'Dell MS116 Wired Optical Mouse',
      brand: 'Dell',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'MS116-BK',
      openingStock: 160,
      minStock: 30,
      centralStock: 64,
      branchDist: [3, 4, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 3, 4, 3, 3, 4, 3, 3],
    },
    {
      id: 'ITM-3003',
      itemCode: 'ITM-3003',
      category: 'Mouse',
      itemName: 'HP 125 Wired Business Mouse',
      brand: 'HP',
      printerBrand: '',
      printerModel: '',
      cartridgeModel: '',
      model: 'HP-125-MS',
      openingStock: 110,
      minStock: 20,
      centralStock: 0, // Out of stock at Central
      branchDist: [2, 3, 2, 2, 3, 2, 2, 1, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 3],
    },
  ];

  // Collect all operations and split across batches (<= 400 per batch)
  type BatchOp = { type: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> };
  const ops: BatchOp[] = [];

  for (const loc of locations) {
    ops.push({
      type: 'set',
      ref: doc(db, 'locations', loc.id),
      data: { ...loc, updatedAt: serverTimestamp() },
    });
  }

  for (const item of seedItems) {
    const totalBranchStock = item.branchDist.reduce((acc, q) => acc + q, 0);
    ops.push({
      type: 'set',
      ref: doc(db, 'items', item.id),
      data: {
        id: item.id,
        itemCode: item.itemCode,
        category: item.category,
        itemName: item.itemName,
        brand: item.brand,
        printerBrand: item.printerBrand,
        printerModel: item.printerModel,
        cartridgeModel: item.cartridgeModel,
        model: item.model,
        openingStock: item.openingStock,
        minStock: item.minStock,
        centralStock: item.centralStock,
        totalBranchStock,
        unit: item.category === 'Cartridge' ? 'Cartridges' : 'Units',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    // Central balance
    ops.push({
      type: 'set',
      ref: doc(db, 'stockBalances', `central__${item.id}`),
      data: {
        locationId: 'central',
        locationName: 'Central Office',
        locationType: 'central',
        branchNumber: 0,
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        printerModel: item.printerModel,
        cartridgeModel: item.cartridgeModel,
        model: item.model,
        quantity: item.centralStock,
        minStock: item.minStock,
        updatedAt: serverTimestamp(),
      },
    });

    // Branch 1..22 balances
    item.branchDist.forEach((qty, idx) => {
      const branchNum = idx + 1;
      const locId = `branch-${branchNum}`;
      ops.push({
        type: 'set',
        ref: doc(db, 'stockBalances', `${locId}__${item.id}`),
        data: {
          locationId: locId,
          locationName: `Branch ${branchNum}`,
          locationType: 'branch',
          branchNumber: branchNum,
          itemId: item.id,
          itemCode: item.itemCode,
          itemName: item.itemName,
          category: item.category,
          printerModel: item.printerModel,
          cartridgeModel: item.cartridgeModel,
          model: item.model,
          quantity: qty,
          minStock: Math.max(2, Math.floor(item.minStock / 10)),
          updatedAt: serverTimestamp(),
        },
      });
    });
  }

  // Generate realistic movement history across the last 5 months + today
  const now = new Date();
  const todayStr = formatDateYYYYMMDD(now);
  const currentMonth = todayStr.slice(0, 7);

  const monthOffsets = [4, 3, 2, 1, 0];
  const movementSeeds: Array<{
    id: string;
    type: 'IN' | 'OUT' | 'TRANSFER';
    status: 'completed' | 'pending';
    date: string;
    time: string;
    item: SeedItemDef;
    fromId: string;
    fromName: string;
    toId: string;
    toName: string;
    qty: number;
    issuedBy: string;
    receivedBy: string;
    remarks: string;
  }> = [];

  monthOffsets.forEach((offset, mIdx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 12);
    const dStr = offset === 0 ? todayStr : formatDateYYYYMMDD(d);
    const itemA = seedItems[mIdx % seedItems.length];
    const itemB = seedItems[(mIdx + 3) % seedItems.length];
    const itemC = seedItems[(mIdx + 6) % seedItems.length];

    movementSeeds.push({
      id: `MOV-SEED-${mIdx}-IN`,
      type: 'IN',
      status: 'completed',
      date: dStr,
      time: '09:15:00',
      item: itemA,
      fromId: 'supplier',
      fromName: 'Authorized OEM Vendor',
      toId: 'central',
      toName: 'Central Office',
      qty: 20 + mIdx * 4,
      issuedBy: 'Vendor Logistics',
      receivedBy: 'Central IT Store',
      remarks: 'Quarterly replenishment PO verified',
    });

    movementSeeds.push({
      id: `MOV-SEED-${mIdx}-TR`,
      type: 'TRANSFER',
      status: offset === 0 && mIdx === 4 ? 'pending' : 'completed',
      date: dStr,
      time: '11:30:00',
      item: itemB,
      fromId: 'central',
      fromName: 'Central Office',
      toId: `branch-${(mIdx * 3 + 2) % 22 + 1}`,
      toName: `Branch ${(mIdx * 3 + 2) % 22 + 1}`,
      qty: 6 + mIdx,
      issuedBy: 'Central IT Desk',
      receivedBy: managers[(mIdx * 3 + 1) % 22],
      remarks: offset === 0 ? 'Dispatched via corporate courier' : 'Branch stock replenishment',
    });

    movementSeeds.push({
      id: `MOV-SEED-${mIdx}-OUT`,
      type: 'OUT',
      status: 'completed',
      date: dStr,
      time: '15:45:00',
      item: itemC,
      fromId: `branch-${(mIdx * 2 + 1) % 22 + 1}`,
      fromName: `Branch ${(mIdx * 2 + 1) % 22 + 1}`,
      toId: 'consumed',
      toName: 'Branch Workstation Issue',
      qty: 3 + (mIdx % 3),
      issuedBy: managers[(mIdx * 2) % 22],
      receivedBy: 'Branch Operations Staff',
      remarks: 'Issued for workstation hardware replacement',
    });
  });

  // Add one extra pending transfer today + one today Stock IN
  movementSeeds.push({
    id: 'MOV-SEED-TODAY-IN',
    type: 'IN',
    status: 'completed',
    date: todayStr,
    time: '08:40:00',
    item: seedItems[6],
    fromId: 'supplier',
    fromName: 'Logitech Enterprise Direct',
    toId: 'central',
    toName: 'Central Office',
    qty: 25,
    issuedBy: 'Supplier Dispatch',
    receivedBy: 'Central IT Store',
    remarks: 'Morning peripheral restock batch',
  });

  movementSeeds.push({
    id: 'MOV-SEED-TODAY-PEND',
    type: 'TRANSFER',
    status: 'pending',
    date: todayStr,
    time: '10:20:00',
    item: seedItems[0],
    fromId: 'central',
    fromName: 'Central Office',
    toId: 'branch-7',
    toName: 'Branch 7',
    qty: 4,
    issuedBy: 'Central IT Logistics',
    receivedBy: managers[6],
    remarks: 'Urgent toner dispatch awaiting Branch 7 sign-off',
  });

  for (const mv of movementSeeds) {
    ops.push({
      type: 'set',
      ref: doc(db, 'movements', mv.id),
      data: {
        transactionId: `TXN-${mv.date.replace(/-/g, '')}-${mv.id.slice(-4)}`,
        transactionType: mv.type,
        status: mv.status,
        transactionDate: mv.date,
        transactionTime: mv.time,
        monthKey: mv.date.slice(0, 7) || currentMonth,
        itemId: mv.item.id,
        itemCode: mv.item.itemCode,
        itemName: mv.item.itemName,
        category: mv.item.category,
        printerModel: mv.item.printerModel,
        cartridgeModel: mv.item.cartridgeModel,
        model: mv.item.model,
        fromLocationId: mv.fromId,
        fromLocationName: mv.fromName,
        toLocationId: mv.toId,
        toLocationName: mv.toName,
        quantity: mv.qty,
        issuedBy: mv.issuedBy,
        receivedBy: mv.receivedBy,
        remarks: mv.remarks,
        createdByUid: uid,
        createdByEmail: email,
        createdAt: serverTimestamp(),
      },
    });
  }

  ops.push({
    type: 'set',
    ref: settingsRef,
    data: {
      companyName: 'PREMIER IT STOCK MOVEMENT TRACKER',
      defaultMinStockCartridge: 15,
      defaultMinStockPeripheral: 25,
      requireTransferConfirmation: true,
      lowStockAlertsEnabled: true,
      seeded: true,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    },
  });

  try {
    const CHUNK = 380;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      const slice = ops.slice(i, i + CHUNK);
      for (const op of slice) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-init');
  }
}

export interface CreateItemInput {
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
  uid: string;
  email: string;
}

export async function createInventoryItem(input: CreateItemInput): Promise<string> {
  const cleanCode = sanitizeString(input.itemCode.toUpperCase(), VALIDATION_LIMITS.ITEM_CODE_MAX);
  const id = cleanCode.replace(/[^a-zA-Z0-9_-]/g, '-');
  if (!id || !VALIDATION_LIMITS.ID_PATTERN.test(id)) {
    throw new Error('Item ID must contain only letters, numbers, hyphens, or underscores.');
  }
  const opening = Math.max(0, Math.floor(input.openingStock));
  const minStk = Math.max(0, Math.floor(input.minStock));

  const itemRef = doc(db, 'items', id);
  const balanceRef = doc(db, 'stockBalances', `central__${id}`);
  const now = new Date();
  const dateStr = formatDateYYYYMMDD(now);
  const timeStr = formatTimeHHMMSS(now);
  const movId = `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const movRef = doc(db, 'movements', movId);

  try {
    const existing = await getDoc(itemRef);
    if (existing.exists()) {
      throw new Error(`Item ID "${id}" already exists in the catalog.`);
    }

    const batch = writeBatch(db);
    batch.set(itemRef, {
      id,
      itemCode: cleanCode,
      category: input.category,
      itemName: sanitizeString(input.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
      brand: sanitizeString(input.brand, VALIDATION_LIMITS.BRAND_MAX),
      printerBrand: sanitizeString(input.printerBrand, VALIDATION_LIMITS.BRAND_MAX),
      printerModel: sanitizeString(input.printerModel, VALIDATION_LIMITS.MODEL_MAX),
      cartridgeModel: sanitizeString(input.cartridgeModel, VALIDATION_LIMITS.MODEL_MAX),
      model: sanitizeString(input.model, VALIDATION_LIMITS.MODEL_MAX),
      openingStock: opening,
      minStock: minStk,
      centralStock: opening,
      totalBranchStock: 0,
      unit: input.category === 'Cartridge' ? 'Cartridges' : 'Units',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(balanceRef, {
      locationId: 'central',
      locationName: 'Central Office',
      locationType: 'central',
      branchNumber: 0,
      itemId: id,
      itemCode: cleanCode,
      itemName: sanitizeString(input.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
      category: input.category,
      printerModel: sanitizeString(input.printerModel, VALIDATION_LIMITS.MODEL_MAX),
      cartridgeModel: sanitizeString(input.cartridgeModel, VALIDATION_LIMITS.MODEL_MAX),
      model: sanitizeString(input.model, VALIDATION_LIMITS.MODEL_MAX),
      quantity: opening,
      minStock: minStk,
      updatedAt: serverTimestamp(),
    });

    if (opening > 0) {
      batch.set(movRef, {
        transactionId: makeTxnId(),
        transactionType: 'IN',
        status: 'completed',
        transactionDate: dateStr,
        transactionTime: timeStr,
        monthKey: dateStr.slice(0, 7),
        itemId: id,
        itemCode: cleanCode,
        itemName: sanitizeString(input.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
        category: input.category,
        printerModel: sanitizeString(input.printerModel, VALIDATION_LIMITS.MODEL_MAX),
        cartridgeModel: sanitizeString(input.cartridgeModel, VALIDATION_LIMITS.MODEL_MAX),
        model: sanitizeString(input.model, VALIDATION_LIMITS.MODEL_MAX),
        fromLocationId: 'supplier',
        fromLocationName: 'Opening Stock Entry',
        toLocationId: 'central',
        toLocationName: 'Central Office',
        quantity: opening,
        issuedBy: 'Inventory Onboarding',
        receivedBy: 'Central Office Store',
        remarks: 'Initial opening stock balance',
        createdByUid: input.uid,
        createdByEmail: sanitizeString(input.email, 120),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return id;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `items/${id}`);
  }
}

export async function updateInventoryItem(
  itemId: string,
  updates: {
    itemName: string;
    brand: string;
    printerBrand: string;
    printerModel: string;
    cartridgeModel: string;
    model: string;
    minStock: number;
    status: 'active' | 'archived';
  },
): Promise<void> {
  const itemRef = doc(db, 'items', itemId);
  const centralBalRef = doc(db, 'stockBalances', `central__${itemId}`);
  const minStk = Math.max(0, Math.floor(updates.minStock));

  try {
    await runTransaction(db, async (tx) => {
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) {
        throw new Error('Inventory item not found.');
      }
      const balSnap = await tx.get(centralBalRef);

      tx.update(itemRef, {
        itemName: sanitizeString(updates.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
        brand: sanitizeString(updates.brand, VALIDATION_LIMITS.BRAND_MAX),
        printerBrand: sanitizeString(updates.printerBrand, VALIDATION_LIMITS.BRAND_MAX),
        printerModel: sanitizeString(updates.printerModel, VALIDATION_LIMITS.MODEL_MAX),
        cartridgeModel: sanitizeString(updates.cartridgeModel, VALIDATION_LIMITS.MODEL_MAX),
        model: sanitizeString(updates.model, VALIDATION_LIMITS.MODEL_MAX),
        minStock: minStk,
        status: updates.status,
        updatedAt: serverTimestamp(),
      });

      if (balSnap.exists()) {
        tx.update(centralBalRef, {
          itemName: sanitizeString(updates.itemName, VALIDATION_LIMITS.ITEM_NAME_MAX),
          printerModel: sanitizeString(updates.printerModel, VALIDATION_LIMITS.MODEL_MAX),
          cartridgeModel: sanitizeString(updates.cartridgeModel, VALIDATION_LIMITS.MODEL_MAX),
          model: sanitizeString(updates.model, VALIDATION_LIMITS.MODEL_MAX),
          minStock: minStk,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Inventory item not found.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `items/${itemId}`);
  }
}

export interface StockTransactionInput {
  itemId: string;
  locationId: string;
  quantity: number;
  transactionDate: string;
  issuedBy: string;
  receivedBy: string;
  remarks: string;
  uid: string;
  email: string;
}

export async function executeStockIn(input: StockTransactionInput): Promise<string> {
  const qty = Math.floor(input.quantity);
  if (qty <= 0) throw new Error('Quantity must be greater than zero.');
  if (!VALIDATION_LIMITS.LOCATION_ID_PATTERN.test(input.locationId)) {
    throw new Error('Invalid destination location.');
  }

  const itemRef = doc(db, 'items', input.itemId);
  const locRef = doc(db, 'locations', input.locationId);
  const balRef = doc(db, 'stockBalances', `${input.locationId}__${input.itemId}`);
  const txnId = makeTxnId();
  const movRef = doc(db, 'movements', `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  try {
    await runTransaction(db, async (tx) => {
      const [itemSnap, locSnap, balSnap] = await Promise.all([
        tx.get(itemRef),
        tx.get(locRef),
        tx.get(balRef),
      ]);

      if (!itemSnap.exists()) throw new Error('Selected item does not exist.');
      if (!locSnap.exists()) throw new Error('Selected location does not exist.');

      const item = itemSnap.data() as InventoryItem;
      const loc = locSnap.data() as LocationRecord;
      const currentQty = balSnap.exists() ? (balSnap.data() as StockBalance).quantity : 0;
      const newQty = currentQty + qty;

      if (balSnap.exists()) {
        tx.update(balRef, {
          quantity: newQty,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(balRef, {
          locationId: loc.id,
          locationName: loc.name,
          locationType: loc.type,
          branchNumber: loc.branchNumber,
          itemId: item.id,
          itemCode: item.itemCode,
          itemName: item.itemName,
          category: item.category,
          printerModel: item.printerModel,
          cartridgeModel: item.cartridgeModel,
          model: item.model,
          quantity: newQty,
          minStock: loc.type === 'central' ? item.minStock : Math.max(2, Math.floor(item.minStock / 10)),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(itemRef, {
        centralStock: loc.type === 'central' ? item.centralStock + qty : item.centralStock,
        totalBranchStock: loc.type === 'branch' ? item.totalBranchStock + qty : item.totalBranchStock,
        updatedAt: serverTimestamp(),
      });

      const dateStr = VALIDATION_LIMITS.DATE_PATTERN.test(input.transactionDate)
        ? input.transactionDate
        : formatDateYYYYMMDD();

      tx.set(movRef, {
        transactionId: txnId,
        transactionType: 'IN',
        status: 'completed',
        transactionDate: dateStr,
        transactionTime: formatTimeHHMMSS(),
        monthKey: dateStr.slice(0, 7),
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        printerModel: item.printerModel,
        cartridgeModel: item.cartridgeModel,
        model: item.model,
        fromLocationId: 'supplier',
        fromLocationName: sanitizeString(input.issuedBy || 'Vendor / Supplier', 64),
        toLocationId: loc.id,
        toLocationName: loc.name,
        quantity: qty,
        issuedBy: sanitizeString(input.issuedBy || 'Vendor', VALIDATION_LIMITS.PERSON_NAME_MAX),
        receivedBy: sanitizeString(input.receivedBy || 'IT Store', VALIDATION_LIMITS.PERSON_NAME_MAX),
        remarks: sanitizeString(input.remarks || 'Stock IN recorded', VALIDATION_LIMITS.REMARKS_MAX),
        createdByUid: input.uid,
        createdByEmail: sanitizeString(input.email, 120),
        createdAt: serverTimestamp(),
      });
    });

    return txnId;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'movements');
  }
}

export async function executeStockOut(input: StockTransactionInput): Promise<string> {
  const qty = Math.floor(input.quantity);
  if (qty <= 0) throw new Error('Quantity must be greater than zero.');
  if (!VALIDATION_LIMITS.LOCATION_ID_PATTERN.test(input.locationId)) {
    throw new Error('Invalid source location.');
  }

  const itemRef = doc(db, 'items', input.itemId);
  const locRef = doc(db, 'locations', input.locationId);
  const balRef = doc(db, 'stockBalances', `${input.locationId}__${input.itemId}`);
  const txnId = makeTxnId();
  const movRef = doc(db, 'movements', `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  try {
    await runTransaction(db, async (tx) => {
      const [itemSnap, locSnap, balSnap] = await Promise.all([
        tx.get(itemRef),
        tx.get(locRef),
        tx.get(balRef),
      ]);

      if (!itemSnap.exists()) throw new Error('Selected item does not exist.');
      if (!locSnap.exists()) throw new Error('Selected location does not exist.');

      const item = itemSnap.data() as InventoryItem;
      const loc = locSnap.data() as LocationRecord;
      const currentQty = balSnap.exists() ? (balSnap.data() as StockBalance).quantity : 0;

      if (currentQty < qty) {
        throw new Error(`Insufficient stock at ${loc.name}. Available: ${currentQty}, Requested: ${qty}.`);
      }

      tx.update(balRef, {
        quantity: currentQty - qty,
        updatedAt: serverTimestamp(),
      });

      tx.update(itemRef, {
        centralStock:
          loc.type === 'central' ? Math.max(0, item.centralStock - qty) : item.centralStock,
        totalBranchStock:
          loc.type === 'branch' ? Math.max(0, item.totalBranchStock - qty) : item.totalBranchStock,
        updatedAt: serverTimestamp(),
      });

      const dateStr = VALIDATION_LIMITS.DATE_PATTERN.test(input.transactionDate)
        ? input.transactionDate
        : formatDateYYYYMMDD();

      tx.set(movRef, {
        transactionId: txnId,
        transactionType: 'OUT',
        status: 'completed',
        transactionDate: dateStr,
        transactionTime: formatTimeHHMMSS(),
        monthKey: dateStr.slice(0, 7),
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        printerModel: item.printerModel,
        cartridgeModel: item.cartridgeModel,
        model: item.model,
        fromLocationId: loc.id,
        fromLocationName: loc.name,
        toLocationId: 'consumed',
        toLocationName: sanitizeString(input.receivedBy || 'Department Issuance', 64),
        quantity: qty,
        issuedBy: sanitizeString(input.issuedBy || 'IT Desk', VALIDATION_LIMITS.PERSON_NAME_MAX),
        receivedBy: sanitizeString(input.receivedBy || 'End User', VALIDATION_LIMITS.PERSON_NAME_MAX),
        remarks: sanitizeString(input.remarks || 'Stock OUT recorded', VALIDATION_LIMITS.REMARKS_MAX),
        createdByUid: input.uid,
        createdByEmail: sanitizeString(input.email, 120),
        createdAt: serverTimestamp(),
      });
    });

    return txnId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'movements');
  }
}

export interface StockTransferInput {
  fromLocationId: string;
  toLocationId: string;
  itemId: string;
  quantity: number;
  transactionDate: string;
  issuedBy: string;
  receivedBy: string;
  remarks: string;
  requireConfirmation: boolean;
  uid: string;
  email: string;
}

export async function executeStockTransfer(input: StockTransferInput): Promise<string> {
  const qty = Math.floor(input.quantity);
  if (qty <= 0) throw new Error('Transfer quantity must be greater than zero.');
  if (input.fromLocationId === input.toLocationId) {
    throw new Error('Source and destination locations must be different.');
  }

  const itemRef = doc(db, 'items', input.itemId);
  const fromLocRef = doc(db, 'locations', input.fromLocationId);
  const toLocRef = doc(db, 'locations', input.toLocationId);
  const fromBalRef = doc(db, 'stockBalances', `${input.fromLocationId}__${input.itemId}`);
  const toBalRef = doc(db, 'stockBalances', `${input.toLocationId}__${input.itemId}`);
  const txnId = makeTxnId();
  const movRef = doc(db, 'movements', `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  try {
    await runTransaction(db, async (tx) => {
      const [itemSnap, fromLocSnap, toLocSnap, fromBalSnap, toBalSnap] = await Promise.all([
        tx.get(itemRef),
        tx.get(fromLocRef),
        tx.get(toLocRef),
        tx.get(fromBalRef),
        tx.get(toBalRef),
      ]);

      if (!itemSnap.exists()) throw new Error('Selected item not found.');
      if (!fromLocSnap.exists() || !toLocSnap.exists()) {
        throw new Error('Source or destination location not found.');
      }

      const item = itemSnap.data() as InventoryItem;
      const fromLoc = fromLocSnap.data() as LocationRecord;
      const toLoc = toLocSnap.data() as LocationRecord;

      const sourceQty = fromBalSnap.exists() ? (fromBalSnap.data() as StockBalance).quantity : 0;
      if (sourceQty < qty) {
        throw new Error(
          `Insufficient stock at ${fromLoc.name}. Available: ${sourceQty}, Requested: ${qty}.`,
        );
      }

      // Deduct from source immediately
      tx.update(fromBalRef, {
        quantity: sourceQty - qty,
        updatedAt: serverTimestamp(),
      });

      let newCentral = item.centralStock;
      let newBranch = item.totalBranchStock;
      if (fromLoc.type === 'central') newCentral = Math.max(0, newCentral - qty);
      if (fromLoc.type === 'branch') newBranch = Math.max(0, newBranch - qty);

      if (!input.requireConfirmation) {
        // Immediate completion: credit destination in same atomic transaction
        const destQty = toBalSnap.exists() ? (toBalSnap.data() as StockBalance).quantity : 0;
        if (toBalSnap.exists()) {
          tx.update(toBalRef, {
            quantity: destQty + qty,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(toBalRef, {
            locationId: toLoc.id,
            locationName: toLoc.name,
            locationType: toLoc.type,
            branchNumber: toLoc.branchNumber,
            itemId: item.id,
            itemCode: item.itemCode,
            itemName: item.itemName,
            category: item.category,
            printerModel: item.printerModel,
            cartridgeModel: item.cartridgeModel,
            model: item.model,
            quantity: qty,
            minStock:
              toLoc.type === 'central' ? item.minStock : Math.max(2, Math.floor(item.minStock / 10)),
            updatedAt: serverTimestamp(),
          });
        }
        if (toLoc.type === 'central') newCentral += qty;
        if (toLoc.type === 'branch') newBranch += qty;
      }

      tx.update(itemRef, {
        centralStock: newCentral,
        totalBranchStock: newBranch,
        updatedAt: serverTimestamp(),
      });

      const dateStr = VALIDATION_LIMITS.DATE_PATTERN.test(input.transactionDate)
        ? input.transactionDate
        : formatDateYYYYMMDD();

      tx.set(movRef, {
        transactionId: txnId,
        transactionType: 'TRANSFER',
        status: input.requireConfirmation ? 'pending' : 'completed',
        transactionDate: dateStr,
        transactionTime: formatTimeHHMMSS(),
        monthKey: dateStr.slice(0, 7),
        itemId: item.id,
        itemCode: item.itemCode,
        itemName: item.itemName,
        category: item.category,
        printerModel: item.printerModel,
        cartridgeModel: item.cartridgeModel,
        model: item.model,
        fromLocationId: fromLoc.id,
        fromLocationName: fromLoc.name,
        toLocationId: toLoc.id,
        toLocationName: toLoc.name,
        quantity: qty,
        issuedBy: sanitizeString(input.issuedBy, VALIDATION_LIMITS.PERSON_NAME_MAX),
        receivedBy: sanitizeString(input.receivedBy, VALIDATION_LIMITS.PERSON_NAME_MAX),
        remarks: sanitizeString(
          input.remarks || `Transfer ${fromLoc.name} to ${toLoc.name}`,
          VALIDATION_LIMITS.REMARKS_MAX,
        ),
        createdByUid: input.uid,
        createdByEmail: sanitizeString(input.email, 120),
        createdAt: serverTimestamp(),
      });
    });

    return txnId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'movements');
  }
}

export async function confirmPendingTransfer(
  movementId: string,
  receivedBy: string,
  remarks?: string,
): Promise<void> {
  const movRef = doc(db, 'movements', movementId);

  try {
    await runTransaction(db, async (tx) => {
      const movSnap = await tx.get(movRef);
      if (!movSnap.exists()) throw new Error('Transfer record not found.');
      const mov = movSnap.data() as StockMovement;
      if (mov.status !== 'pending') {
        throw new Error('This transfer has already been processed.');
      }

      const itemRef = doc(db, 'items', mov.itemId);
      const toLocRef = doc(db, 'locations', mov.toLocationId);
      const toBalRef = doc(db, 'stockBalances', `${mov.toLocationId}__${mov.itemId}`);

      const [itemSnap, toLocSnap, toBalSnap] = await Promise.all([
        tx.get(itemRef),
        tx.get(toLocRef),
        tx.get(toBalRef),
      ]);

      if (!itemSnap.exists() || !toLocSnap.exists()) {
        throw new Error('Associated item or destination location not found.');
      }

      const item = itemSnap.data() as InventoryItem;
      const toLoc = toLocSnap.data() as LocationRecord;
      const destQty = toBalSnap.exists() ? (toBalSnap.data() as StockBalance).quantity : 0;

      if (toBalSnap.exists()) {
        tx.update(toBalRef, {
          quantity: destQty + mov.quantity,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(toBalRef, {
          locationId: toLoc.id,
          locationName: toLoc.name,
          locationType: toLoc.type,
          branchNumber: toLoc.branchNumber,
          itemId: item.id,
          itemCode: item.itemCode,
          itemName: item.itemName,
          category: item.category,
          printerModel: item.printerModel,
          cartridgeModel: item.cartridgeModel,
          model: item.model,
          quantity: mov.quantity,
          minStock:
            toLoc.type === 'central' ? item.minStock : Math.max(2, Math.floor(item.minStock / 10)),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(itemRef, {
        centralStock:
          toLoc.type === 'central' ? item.centralStock + mov.quantity : item.centralStock,
        totalBranchStock:
          toLoc.type === 'branch' ? item.totalBranchStock + mov.quantity : item.totalBranchStock,
        updatedAt: serverTimestamp(),
      });

      tx.update(movRef, {
        status: 'completed',
        receivedBy: sanitizeString(receivedBy || mov.receivedBy, VALIDATION_LIMITS.PERSON_NAME_MAX),
        remarks: sanitizeString(remarks || mov.remarks, VALIDATION_LIMITS.REMARKS_MAX),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already been processed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `movements/${movementId}`);
  }
}

export async function cancelPendingTransfer(movementId: string, remarks?: string): Promise<void> {
  const movRef = doc(db, 'movements', movementId);

  try {
    await runTransaction(db, async (tx) => {
      const movSnap = await tx.get(movRef);
      if (!movSnap.exists()) throw new Error('Transfer record not found.');
      const mov = movSnap.data() as StockMovement;
      if (mov.status !== 'pending') {
        throw new Error('Only pending transfers can be cancelled.');
      }

      const itemRef = doc(db, 'items', mov.itemId);
      const fromLocRef = doc(db, 'locations', mov.fromLocationId);
      const fromBalRef = doc(db, 'stockBalances', `${mov.fromLocationId}__${mov.itemId}`);

      const [itemSnap, fromLocSnap, fromBalSnap] = await Promise.all([
        tx.get(itemRef),
        tx.get(fromLocRef),
        tx.get(fromBalRef),
      ]);

      if (!itemSnap.exists() || !fromLocSnap.exists() || !fromBalSnap.exists()) {
        throw new Error('Source balance record missing.');
      }

      const item = itemSnap.data() as InventoryItem;
      const fromLoc = fromLocSnap.data() as LocationRecord;
      const fromBal = fromBalSnap.data() as StockBalance;

      tx.update(fromBalRef, {
        quantity: fromBal.quantity + mov.quantity,
        updatedAt: serverTimestamp(),
      });

      tx.update(itemRef, {
        centralStock:
          fromLoc.type === 'central' ? item.centralStock + mov.quantity : item.centralStock,
        totalBranchStock:
          fromLoc.type === 'branch' ? item.totalBranchStock + mov.quantity : item.totalBranchStock,
        updatedAt: serverTimestamp(),
      });

      tx.update(movRef, {
        status: 'cancelled',
        remarks: sanitizeString(
          remarks || `${mov.remarks} (Cancelled & stock restored)`,
          VALIDATION_LIMITS.REMARKS_MAX,
        ),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `movements/${movementId}`);
  }
}

export async function updateUserAccess(
  targetUid: string,
  updates: {
    displayName: string;
    role: UserRole;
    department: string;
    assignedBranchId: string;
    status: UserStatus;
  },
): Promise<void> {
  const ref = doc(db, 'users', targetUid);
  try {
    await updateDoc(ref, {
      displayName: sanitizeString(updates.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      role: updates.role,
      department: sanitizeString(updates.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      assignedBranchId: updates.assignedBranchId,
      status: updates.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function updateOrganizationSettings(
  settings: Omit<OrganizationSettings, 'updatedAt' | 'updatedByUid'>,
  uid: string,
): Promise<void> {
  const ref = doc(db, 'settings', 'organization');
  try {
    await setDoc(
      ref,
      {
        companyName: sanitizeString(settings.companyName, 120),
        defaultMinStockCartridge: Math.max(0, Math.floor(settings.defaultMinStockCartridge)),
        defaultMinStockPeripheral: Math.max(0, Math.floor(settings.defaultMinStockPeripheral)),
        requireTransferConfirmation: Boolean(settings.requireTransferConfirmation),
        lowStockAlertsEnabled: Boolean(settings.lowStockAlertsEnabled),
        seeded: Boolean(settings.seeded),
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/organization');
  }
}

export async function updateLocationRecord(
  locationId: string,
  updates: {
    name: string;
    region: string;
    managerName: string;
    contactPhone: string;
  },
): Promise<void> {
  const ref = doc(db, 'locations', locationId);
  try {
    await updateDoc(ref, {
      name: sanitizeString(updates.name, 64),
      region: sanitizeString(updates.region, 64),
      managerName: sanitizeString(updates.managerName, 80),
      contactPhone: sanitizeString(updates.contactPhone, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `locations/${locationId}`);
  }
}

export function formatFirestoreTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
