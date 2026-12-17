import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import {
  ensureUserProfile,
  initializeEnterpriseDataset,
} from '../services/inventoryService';
import type {
  AppUser,
  InventoryItem,
  LocationRecord,
  OrganizationSettings,
  StockBalance,
  StockMovement,
  ToastMessage,
} from '../types/inventory';

interface InventoryContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: AppUser | null;
  dataLoading: boolean;
  locations: LocationRecord[];
  items: InventoryItem[];
  stockBalances: StockBalance[];
  movements: StockMovement[];
  users: AppUser[];
  settings: OrganizationSettings | null;
  isSeeded: boolean;
  seeding: boolean;
  triggerInitializeData: () => Promise<void>;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  getBalance: (locationId: string, itemId: string) => number;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [locations, setLocations] = useState<LocationRecord[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [stockBalances, setStockBalances] = useState<StockBalance[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [settings, setSettings] = useState<OrganizationSettings | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const reportListenerError = useCallback(
    (err: unknown, operation: OperationType, path: string) => {
      try {
        handleFirestoreError(err, operation, path);
      } catch (wrapped) {
        setDataLoading(false);
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast],
  );

  // Startup connection validation & Auth state gate
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(user);
          setCurrentUser(profile);
          setFatalError(null);
        } catch (err) {
          console.error('Failed to sync user profile:', err);
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setCurrentUser(null);
        setFatalError(null);
        setLocations([]);
        setItems([]);
        setStockBalances([]);
        setMovements([]);
        setUsers([]);
        setSettings(null);
        setDataLoading(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid || null;
  const currentRole = currentUser?.role || null;

  // Real-time Firestore listeners (strictly gated on authReady && uid)
  useEffect(() => {
    if (!authReady || !uid) return;

    setDataLoading(true);
    const loadedFlags = {
      locations: false,
      items: false,
      balances: false,
      movements: false,
      settings: false,
    };

    const checkLoaded = () => {
      if (
        loadedFlags.locations &&
        loadedFlags.items &&
        loadedFlags.balances &&
        loadedFlags.movements &&
        loadedFlags.settings
      ) {
        setDataLoading(false);
      }
    };

    const locQuery = query(
      collection(db, 'locations'),
      where('type', 'in', ['central', 'branch']),
      limit(30),
    );
    const unsubLocations = onSnapshot(
      locQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as LocationRecord), id: d.id }))
          .sort((a, b) => a.branchNumber - b.branchNumber);
        setLocations(list);
        loadedFlags.locations = true;
        checkLoaded();
      },
      (err) => reportListenerError(err, OperationType.LIST, 'locations'),
    );

    const itemsQuery = query(
      collection(db, 'items'),
      where('category', 'in', ['Cartridge', 'Keyboard', 'Mouse']),
      limit(200),
    );
    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as InventoryItem), id: d.id }))
          .sort((a, b) => a.itemCode.localeCompare(b.itemCode));
        setItems(list);
        loadedFlags.items = true;
        checkLoaded();
      },
      (err) => reportListenerError(err, OperationType.LIST, 'items'),
    );

    const balQuery = query(
      collection(db, 'stockBalances'),
      where('quantity', '>=', 0),
      limit(600),
    );
    const unsubBalances = onSnapshot(
      balQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as StockBalance), id: d.id }));
        setStockBalances(list);
        loadedFlags.balances = true;
        checkLoaded();
      },
      (err) => reportListenerError(err, OperationType.LIST, 'stockBalances'),
    );

    const movQuery = query(
      collection(db, 'movements'),
      where('transactionType', 'in', ['IN', 'OUT', 'TRANSFER']),
      limit(300),
    );
    const unsubMovements = onSnapshot(
      movQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as StockMovement), id: d.id }))
          .sort((a, b) => {
            const dtA = `${a.transactionDate} ${a.transactionTime}`;
            const dtB = `${b.transactionDate} ${b.transactionTime}`;
            if (dtA !== dtB) return dtB.localeCompare(dtA);
            const tsA = a.createdAt?.toMillis?.() ?? 0;
            const tsB = b.createdAt?.toMillis?.() ?? 0;
            return tsB - tsA;
          });
        setMovements(list);
        loadedFlags.movements = true;
        checkLoaded();
      },
      (err) => reportListenerError(err, OperationType.LIST, 'movements'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'organization'),
      (snap) => {
        setSettings(snap.exists() ? (snap.data() as OrganizationSettings) : null);
        loadedFlags.settings = true;
        checkLoaded();
      },
      (err) => reportListenerError(err, OperationType.GET, 'settings/organization'),
    );

    return () => {
      unsubLocations();
      unsubItems();
      unsubBalances();
      unsubMovements();
      unsubSettings();
    };
  }, [authReady, uid, reportListenerError]);

  // Users listener (Admin/Manager list all; Operator/Viewer get own profile)
  useEffect(() => {
    if (!authReady || !uid || !currentRole) return;

    if (currentRole === 'admin' || currentRole === 'manager') {
      const usersQuery = query(collection(db, 'users'), limit(100));
      const unsub = onSnapshot(
        usersQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as AppUser)
            .sort((a, b) => a.displayName.localeCompare(b.displayName));
          setUsers(list);
          const me = list.find((u) => u.uid === uid);
          if (me) setCurrentUser(me);
        },
        (err) => reportListenerError(err, OperationType.LIST, 'users'),
      );
      return unsub;
    }

    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const me = snap.data() as AppUser;
          setCurrentUser(me);
          setUsers([me]);
        }
      },
      (err) => reportListenerError(err, OperationType.GET, `users/${uid}`),
    );
    return unsub;
  }, [authReady, uid, currentRole, reportListenerError]);

  const balanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of stockBalances) {
      map.set(`${b.locationId}__${b.itemId}`, b.quantity);
    }
    return map;
  }, [stockBalances]);

  const getBalance = useCallback(
    (locationId: string, itemId: string) => balanceMap.get(`${locationId}__${itemId}`) ?? 0,
    [balanceMap],
  );

  const isSeeded = Boolean(settings?.seeded) || locations.length >= 23;

  const triggerInitializeData = useCallback(async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await initializeEnterpriseDataset(
        firebaseUser.uid,
        firebaseUser.email || 'admin@premier-it.local',
      );
      addToast({
        type: 'success',
        title: 'Enterprise Inventory Initialized',
        description: 'Central Office, 22 company branches, IT catalog, and initial balances are live.',
      });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Initialization Failed',
        description: error instanceof Error ? error.message : 'Unable to initialize database.',
      });
    } finally {
      setSeeding(false);
    }
  }, [firebaseUser, addToast]);

  const value: InventoryContextValue = {
    authReady,
    firebaseUser,
    currentUser,
    dataLoading,
    locations,
    items,
    stockBalances,
    movements,
    users,
    settings,
    isSeeded,
    seeding,
    triggerInitializeData,
    toasts,
    addToast,
    dismissToast,
    getBalance,
  };

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used within InventoryProvider');
  return ctx;
}
