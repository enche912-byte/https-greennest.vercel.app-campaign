import { useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { CartDrawer } from './components/CartDrawer';
import { ContactWidget } from './components/ContactWidget';
import { Navbar } from './components/Navbar';
import {
  AdminAccountRecord,
  AdminRequestRecord,
  BlogPost,
  CartItem,
  CustomerOrderRecord,
  CustomerProfile,
  DEFAULT_SUPPORT_SETTINGS,
  INITIAL_BLOG_POSTS,
  Language,
  OrderB2BSpec,
  OrderItemSnapshot,
  PRODUCTS,
  PageId,
  Product,
  StoreOrder,
  SubscriptionCycle,
  SupportMessageRecord,
  SupportSettings,
  decodeReorderSpec,
  encodeReorderSpec,
} from './data/greennestData';
import {
  OperationType,
  auth,
  db,
  getUserEmail,
  googleProvider,
  handleFirestoreError,
  isOwnerAdminEmail,
} from './firebase';
import { formatFirebaseAuthError } from './utils/adminPortal';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { BusinessPage } from './pages/BusinessPage';
import { CampaignPage } from './pages/CampaignPage';
import { HomePage } from './pages/HomePage';
import { JournalPage } from './pages/JournalPage';
import { OrdersPage } from './pages/OrdersPage';
import { ShopPage } from './pages/ShopPage';

const VALID_PAGES: PageId[] = [
  'home',
  'campaign',
  'shop',
  'business',
  'journal',
  'about',
  'orders',
  'admin',
];

function parsePageFromLocation(): PageId {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  const queryPage = params.get('page');
  if (queryPage && VALID_PAGES.includes(queryPage as PageId)) {
    return queryPage as PageId;
  }
  const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (slug && VALID_PAGES.includes(slug as PageId)) {
    return slug as PageId;
  }
  return 'home';
}

function formatCreatedAt(raw: unknown): string {
  if (raw instanceof Timestamp) {
    return raw.toDate().toISOString().slice(0, 16).replace('T', ' ');
  }
  if (typeof raw === 'string') return raw;
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

function generateCancelToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  const partA = Math.random().toString(36).slice(2).padEnd(10, '0');
  const partB = Math.random().toString(36).slice(2).padEnd(10, '0');
  return `${partA}${partB}${Date.now().toString(36)}`.slice(0, 32);
}

const MY_ORDERS_STORAGE_KEY = 'greennest_my_orders';
const CUSTOMER_PROFILE_STORAGE_KEY = 'greennest_customer_profile';

function readStoredOrders(): CustomerOrderRecord[] {
  try {
    const raw = localStorage.getItem(MY_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomerOrderRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStoredOrders(list: CustomerOrderRecord[]) {
  try {
    localStorage.setItem(MY_ORDERS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function readStoredProfile(): CustomerProfile | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerProfile>;
    if (
      typeof parsed.customerName === 'string' &&
      typeof parsed.phoneOrEmail === 'string' &&
      typeof parsed.address === 'string'
    ) {
      return {
        customerName: parsed.customerName,
        phoneOrEmail: parsed.phoneOrEmail,
        address: parsed.address,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredProfile(profile: CustomerProfile) {
  try {
    localStorage.setItem(CUSTOMER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('vi');
  const [activePage, setActivePage] = useState<PageId>(parsePageFromLocation);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [greenPoints, setGreenPoints] = useState<number>(100);
  const [posts, setPosts] = useState<BlogPost[]>(() => {
    let likedMap: Record<string, boolean> = {};
    try {
      const saved = localStorage.getItem('greennest_liked_posts');
      if (saved) likedMap = JSON.parse(saved) as Record<string, boolean>;
    } catch {
      likedMap = {};
    }
    return INITIAL_BLOG_POSTS.map((post) => ({
      ...post,
      likedByMe: Boolean(likedMap[post.id]),
    }));
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [authError, setAuthError] = useState('');
  const [myAdminRequest, setMyAdminRequest] = useState<AdminRequestRecord | null>(null);

  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [adminRequests, setAdminRequests] = useState<AdminRequestRecord[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRecord[]>([]);

  const [myOrders, setMyOrders] = useState<CustomerOrderRecord[]>(readStoredOrders);
  const [myOrdersRefreshing, setMyOrdersRefreshing] = useState(false);
  const [savedProfile, setSavedProfile] = useState<CustomerProfile | null>(readStoredProfile);
  const [b2bPrefill, setB2bPrefill] = useState<(OrderB2BSpec & { nonce: number }) | null>(
    null,
  );

  const [supportSettings, setSupportSettings] = useState<SupportSettings>(
    DEFAULT_SUPPORT_SETTINGS,
  );
  const [supportMessages, setSupportMessages] = useState<SupportMessageRecord[]>([]);

  const [stockState, setStockState] = useState<Record<string, boolean>>({
    'smile-box': true,
    'cotton-swabs': true,
    'shampoo-bar': true,
    'adult-brush': true,
    'kids-brush': true,
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const onPopState = () => {
      setActivePage(parsePageFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdminUser(false);
        setMyAdminRequest(null);
        setOrders([]);
        setSupportMessages([]);
        setAdminRequests([]);
        setAdminAccounts([]);
        setAuthReady(true);
        return;
      }

      const email = getUserEmail(nextUser);
      if (isOwnerAdminEmail(email)) {
        setIsAdminUser(true);
        setAuthReady(true);
      } else {
        setIsAdminUser(false);
        setAuthReady(false);
      }
    });
    return unsubscribe;
  }, []);

  // Live listener on current user's admin authorization & access request (auto-unlocks on approval)
  useEffect(() => {
    if (!user || !user.emailVerified) return;

    const unsubReq = onSnapshot(
      doc(db, 'adminRequests', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setMyAdminRequest(null);
          return;
        }
        const d = snap.data();
        setMyAdminRequest({
          uid: snap.id,
          email: String(d.email ?? ''),
          displayName: String(d.displayName ?? ''),
          note: typeof d.note === 'string' ? d.note : undefined,
          status: (d.status as AdminRequestRecord['status']) ?? 'pending',
          createdAt: formatCreatedAt(d.createdAt),
          updatedAt: formatCreatedAt(d.updatedAt),
        });
      },
      () => {
        setMyAdminRequest(null);
      },
    );

    if (isOwnerAdminEmail(getUserEmail(user))) {
      setIsAdminUser(true);
      setAuthReady(true);
      return unsubReq;
    }

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        setIsAdminUser(snap.exists());
        setAuthReady(true);
      },
      () => {
        setIsAdminUser(false);
        setAuthReady(true);
      },
    );

    return () => {
      unsubReq();
      unsubAdmin();
    };
  }, [user]);

  // One-time public product stock read on mount
  useEffect(() => {
    let cancelled = false;
    async function loadProductStock() {
      try {
        const snap = await getDocs(query(collection(db, 'products'), limit(20)));
        if (cancelled) return;
        const updates: Record<string, boolean> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (typeof data.inStock === 'boolean') {
            updates[docSnap.id] = data.inStock;
          }
        });
        if (Object.keys(updates).length > 0) {
          setStockState((prev) => ({ ...prev, ...updates }));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    }
    void loadProductStock();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load official Zalo / Messenger account settings on mount
  useEffect(() => {
    let cancelled = false;
    async function loadSupportSettings() {
      try {
        const snap = await getDoc(doc(db, 'settings', 'support'));
        if (cancelled || !snap.exists()) return;
        const d = snap.data();
        setSupportSettings({
          zaloName: String(d.zaloName ?? DEFAULT_SUPPORT_SETTINGS.zaloName),
          zaloPhone: String(d.zaloPhone ?? DEFAULT_SUPPORT_SETTINGS.zaloPhone),
          zaloUrl: String(d.zaloUrl ?? DEFAULT_SUPPORT_SETTINGS.zaloUrl),
          messengerName: String(d.messengerName ?? DEFAULT_SUPPORT_SETTINGS.messengerName),
          messengerHandle: String(d.messengerHandle ?? DEFAULT_SUPPORT_SETTINGS.messengerHandle),
          messengerUrl: String(d.messengerUrl ?? DEFAULT_SUPPORT_SETTINGS.messengerUrl),
        });
      } catch {
        // Fallback to default official GreenNest Zalo/Messenger accounts
      }
    }
    void loadSupportSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time persisted blog post likes
  useEffect(() => {
    const blogQuery = query(collection(db, 'blogPosts'), limit(20));
    const unsubscribe = onSnapshot(
      blogQuery,
      (snapshot) => {
        const likesMap: Record<string, number> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (typeof data.likes === 'number') {
            likesMap[docSnap.id] = Math.max(0, data.likes);
          }
        });
        setPosts((prev) =>
          prev.map((post) => ({
            ...post,
            likes: likesMap[post.id] ?? 0,
          })),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'blogPosts');
      },
    );
    return unsubscribe;
  }, []);

  // Live incoming orders feed (only attached when verified admin is authenticated)
  useEffect(() => {
    if (!authReady || !user || !isAdminUser) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    const ordersQuery = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const loaded: StoreOrder[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawType = String(d.type ?? '');
          const orderType: StoreOrder['type'] =
            rawType === 'B2C Retail' ||
            rawType === 'B2C Subscription' ||
            rawType === 'B2B Hotel Kit' ||
            rawType === 'B2B Custom'
              ? (rawType as StoreOrder['type'])
              : 'B2C Retail';
          const parsedTotal = Number(d.totalVnd ?? 0);
          const parsedEarned = Number(d.pointsEarned ?? 0);
          return {
            id: docSnap.id,
            orderCode: String(d.orderCode ?? docSnap.id),
            type: orderType,
            customerName: String(d.customerName ?? ''),
            contact: String(d.contact ?? ''),
            address: typeof d.address === 'string' ? d.address : undefined,
            notes: typeof d.notes === 'string' ? d.notes : undefined,
            summary: String(d.summary ?? ''),
            brandText: typeof d.brandText === 'string' ? d.brandText : undefined,
            logoFileName: typeof d.logoFileName === 'string' ? d.logoFileName : undefined,
            quantity: typeof d.quantity === 'number' ? d.quantity : undefined,
            isHotelKit: typeof d.isHotelKit === 'boolean' ? d.isHotelKit : undefined,
            totalVnd: Number.isFinite(parsedTotal) ? parsedTotal : 0,
            pointsEarned: Number.isFinite(parsedEarned) ? parsedEarned : 0,
            pointsRedeemed: typeof d.pointsRedeemed === 'number' ? d.pointsRedeemed : undefined,
            status: (d.status as StoreOrder['status']) ?? 'Confirmed',
            cancelReason: typeof d.cancelReason === 'string' ? d.cancelReason : undefined,
            adminNote: typeof d.adminNote === 'string' ? d.adminNote : undefined,
            createdAt: formatCreatedAt(d.createdAt),
          };
        });
        setOrders(loaded);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      },
    );

    return unsubscribe;
  }, [authReady, user, isAdminUser]);

  // Live incoming Zalo / Messenger Q&A messages (admin only)
  useEffect(() => {
    if (!authReady || !user || !isAdminUser) {
      setSupportMessages([]);
      return;
    }

    const msgQuery = query(
      collection(db, 'supportMessages'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsubscribe = onSnapshot(
      msgQuery,
      (snapshot) => {
        const loaded: SupportMessageRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const channel: SupportMessageRecord['channel'] =
            d.channel === 'Phone'
              ? 'Phone'
              : d.channel === 'Messenger'
                ? 'Messenger'
                : 'Zalo';
          return {
            id: docSnap.id,
            channel,
            customerName: String(d.customerName ?? ''),
            customerContact: String(d.customerContact ?? ''),
            question: String(d.question ?? ''),
            status: (d.status === 'Replied' ? 'Replied' : 'Open') as 'Open' | 'Replied',
            adminReply: typeof d.adminReply === 'string' ? d.adminReply : undefined,
            createdAt: formatCreatedAt(d.createdAt),
          };
        });
        setSupportMessages(loaded);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'supportMessages');
      },
    );

    return unsubscribe;
  }, [authReady, user, isAdminUser]);

  // Live incoming manager access requests & approved managers (admin only)
  useEffect(() => {
    if (!authReady || !user || !isAdminUser) {
      setAdminRequests([]);
      setAdminAccounts([]);
      return;
    }

    const reqQuery = query(
      collection(db, 'adminRequests'),
      orderBy('updatedAt', 'desc'),
      limit(50),
    );
    const unsubRequests = onSnapshot(
      reqQuery,
      (snapshot) => {
        const list: AdminRequestRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: docSnap.id,
            email: String(d.email ?? ''),
            displayName: String(d.displayName ?? ''),
            note: typeof d.note === 'string' ? d.note : undefined,
            status: (d.status as AdminRequestRecord['status']) ?? 'pending',
            createdAt: formatCreatedAt(d.createdAt),
            updatedAt: formatCreatedAt(d.updatedAt),
          };
        });
        setAdminRequests(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'adminRequests');
      },
    );

    const adminsQuery = query(collection(db, 'admins'), limit(50));
    const unsubAdmins = onSnapshot(
      adminsQuery,
      (snapshot) => {
        const list: AdminAccountRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: docSnap.id,
            email: String(d.email ?? ''),
            role: 'admin',
            createdAt: formatCreatedAt(d.createdAt),
          };
        });
        setAdminAccounts(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'admins');
      },
    );

    return () => {
      unsubRequests();
      unsubAdmins();
    };
  }, [authReady, user, isAdminUser]);

  const refreshMyOrders = async (sourceList?: CustomerOrderRecord[]) => {
    const targetList = sourceList ?? myOrders;
    if (targetList.length === 0) return;
    setMyOrdersRefreshing(true);
    try {
      const refreshed = await Promise.all(
        targetList.map(async (item) => {
          try {
            const snap = await getDoc(doc(db, 'orderReceipts', item.orderCode));
            if (!snap.exists()) return item;
            const d = snap.data();
            if (d.cancelToken && d.cancelToken !== item.cancelToken) {
              return item;
            }
            const decoded = decodeReorderSpec(d.reorderSpec);
            return {
              ...item,
              status: (d.status as StoreOrder['status']) ?? item.status,
              cancelReason:
                typeof d.cancelReason === 'string' ? d.cancelReason : item.cancelReason,
              items: item.items ?? decoded.items,
              b2bSpec: item.b2bSpec ?? decoded.b2bSpec,
            };
          } catch {
            return item;
          }
        }),
      );
      setMyOrders(refreshed);
      writeStoredOrders(refreshed);
    } finally {
      setMyOrdersRefreshing(false);
    }
  };

  useEffect(() => {
    if (myOrders.length > 0) {
      void refreshMyOrders(myOrders);
    }
    // Sync once on mount for saved local orders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    const targetPath = page === 'home' ? '/' : `/${page}`;
    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState(null, '', targetPath);
    }
    if (page === 'orders') {
      void refreshMyOrders();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error, lang));
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    await signOut(auth);
  };

  const handleAddToCart = (
    product: Product,
    cycle: SubscriptionCycle,
    variant?: string,
  ) => {
    const unitPrice =
      cycle === 'once' || !product.subPrices
        ? product.retailPrice
        : product.subPrices[cycle];
    const key = `${product.id}__${cycle}__${variant ?? 'default'}`;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          variant,
          cycle,
          unitPrice,
          quantity: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleQuickAddById = (
    productId: string,
    cycle: SubscriptionCycle,
    variant?: string,
  ) => {
    const product = PRODUCTS.find((p) => p.id === productId);
    if (product) {
      handleAddToCart(product, cycle, variant);
    }
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleUpdateCycle = (key: string, nextCycle: SubscriptionCycle) => {
    setCartItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (!target) return prev;
      const product = PRODUCTS.find((p) => p.id === target.productId);
      if (!product) return prev;
      const nextUnitPrice =
        nextCycle === 'once' || !product.subPrices
          ? product.retailPrice
          : product.subPrices[nextCycle];
      const nextKey = `${target.productId}__${nextCycle}__${target.variant ?? 'default'}`;
      if (nextKey === key) return prev;

      const withoutTarget = prev.filter((item) => item.key !== key);
      const existingSameKey = withoutTarget.find((item) => item.key === nextKey);
      if (existingSameKey) {
        return withoutTarget.map((item) =>
          item.key === nextKey
            ? { ...item, quantity: item.quantity + target.quantity }
            : item,
        );
      }
      return [
        ...withoutTarget,
        {
          ...target,
          key: nextKey,
          cycle: nextCycle,
          unitPrice: nextUnitPrice,
        },
      ];
    });
  };

  const handleReorderB2C = (snapshotItems: OrderItemSnapshot[]) => {
    if (snapshotItems.length === 0) return;
    setCartItems((prev) => {
      const nextList = [...prev];
      for (const snap of snapshotItems) {
        const product = PRODUCTS.find((p) => p.id === snap.productId);
        if (!product) continue;
        const resolvedCycle: SubscriptionCycle =
          snap.cycle !== 'once' && product.subPrices ? snap.cycle : 'once';
        const unitPrice =
          resolvedCycle === 'once' || !product.subPrices
            ? product.retailPrice
            : product.subPrices[resolvedCycle];
        const key = `${product.id}__${resolvedCycle}__${snap.variant ?? 'default'}`;
        const existingIdx = nextList.findIndex((c) => c.key === key);
        if (existingIdx >= 0) {
          nextList[existingIdx] = {
            ...nextList[existingIdx],
            quantity: nextList[existingIdx].quantity + Math.max(1, snap.quantity),
          };
        } else {
          nextList.push({
            key,
            productId: product.id,
            variant: snap.variant,
            cycle: resolvedCycle,
            unitPrice,
            quantity: Math.max(1, snap.quantity),
          });
        }
      }
      return nextList;
    });
    setCartOpen(true);
  };

  const handleReorderB2B = (spec: OrderB2BSpec) => {
    setB2bPrefill({ ...spec, nonce: Date.now() });
    handleNavigate('business');
  };

  const handleCheckout = async (payload: {
    customerName: string;
    phoneOrEmail: string;
    address: string;
    pointsRedeemed: number;
    pointsEarned: number;
    finalTotal: number;
    hasSubscription: boolean;
  }): Promise<{ orderId: string; cancelToken: string }> => {
    const orderId = `GN-${Math.floor(100000 + Math.random() * 900000)}`;
    const cancelToken = generateCancelToken();
    const orderType: StoreOrder['type'] = payload.hasSubscription
      ? 'B2C Subscription'
      : 'B2C Retail';
    const itemSnapshots: OrderItemSnapshot[] = cartItems.map((item) => ({
      productId: item.productId,
      variant: item.variant,
      cycle: item.cycle,
      quantity: item.quantity,
    }));
    const reorderSpec = encodeReorderSpec({ items: itemSnapshots });

    const summaryText =
      cartItems
        .map((item) => {
          const prod = PRODUCTS.find((p) => p.id === item.productId);
          return `${prod?.nameEn ?? item.productId} ×${item.quantity} (${item.cycle})`;
        })
        .join(', ')
        .slice(0, 500) || 'GreenNest Order';
    const totalVnd = Math.max(0, Math.min(1000000000, Math.round(payload.finalTotal)));
    const pointsEarned = Math.max(0, Math.min(1000000, Math.floor(payload.pointsEarned)));
    const pointsRedeemed = Math.max(0, Math.min(1000000, Math.floor(payload.pointsRedeemed)));

    const orderDoc = {
      orderCode: orderId,
      type: orderType,
      customerName: payload.customerName.trim().slice(0, 140),
      contact: payload.phoneOrEmail.trim().slice(0, 160),
      address: payload.address.trim().slice(0, 300),
      summary: summaryText,
      totalVnd,
      pointsEarned,
      pointsRedeemed,
      status: 'Confirmed',
      cancelToken,
      reorderSpec,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const receiptDoc = {
      orderCode: orderId,
      type: orderType,
      summary: summaryText,
      totalVnd,
      pointsEarned,
      status: 'Confirmed',
      cancelToken,
      reorderSpec,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await setDoc(doc(db, 'orderReceipts', orderId), receiptDoc);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }

    const nextProfile: CustomerProfile = {
      customerName: payload.customerName.trim(),
      phoneOrEmail: payload.phoneOrEmail.trim(),
      address: payload.address.trim(),
    };
    setSavedProfile(nextProfile);
    writeStoredProfile(nextProfile);

    const newCustomerRecord: CustomerOrderRecord = {
      orderCode: orderId,
      type: orderType,
      summary: summaryText,
      totalVnd,
      pointsEarned,
      status: 'Confirmed',
      cancelToken,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      items: itemSnapshots,
    };
    setMyOrders((prev) => {
      const next = [newCustomerRecord, ...prev.filter((o) => o.orderCode !== orderId)];
      writeStoredOrders(next);
      return next;
    });

    setGreenPoints((prev) => Math.max(0, prev - pointsRedeemed + pointsEarned));
    setCartItems([]);
    return { orderId, cancelToken };
  };

  const handleSubmitB2BQuote = async (payload: {
    company: string;
    contact: string;
    notes: string;
    quantity: number;
    isHotelKit: boolean;
    unitPrice: number;
    totalVnd: number;
    brandText: string;
    logoFileName?: string;
  }): Promise<{ orderId: string; cancelToken: string }> => {
    const code = `B2B-${Math.floor(10000 + Math.random() * 90000)}`;
    const cancelToken = generateCancelToken();
    const orderType: StoreOrder['type'] = payload.isHotelKit
      ? 'B2B Hotel Kit'
      : 'B2B Custom';
    const summaryText = `${payload.quantity} pcs · Laser: "${payload.brandText}"${
      payload.logoFileName ? ` [${payload.logoFileName}]` : ''
    } · ${payload.unitPrice.toLocaleString('vi-VN')}đ/pc`.slice(0, 500);
    const totalVnd = Math.max(0, Math.min(1000000000, Math.round(payload.totalVnd)));

    const b2bSpec: OrderB2BSpec = {
      quantity: Math.max(100, Math.min(100000, Math.floor(payload.quantity))),
      isHotelKit: Boolean(payload.isHotelKit),
      brandText: payload.brandText.trim().slice(0, 40),
      logoFileName: payload.logoFileName?.trim().slice(0, 160) || undefined,
    };
    const reorderSpec = encodeReorderSpec({ b2bSpec });

    const orderDoc: Record<string, unknown> = {
      orderCode: code,
      type: orderType,
      customerName: payload.company.trim().slice(0, 140),
      contact: payload.contact.trim().slice(0, 160),
      summary: summaryText,
      brandText: b2bSpec.brandText,
      quantity: Math.max(1, Math.min(100000, Math.floor(payload.quantity))),
      isHotelKit: b2bSpec.isHotelKit,
      totalVnd,
      pointsEarned: 0,
      status: 'Confirmed',
      cancelToken,
      reorderSpec,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (payload.notes.trim()) {
      orderDoc.notes = payload.notes.trim().slice(0, 600);
    }
    if (b2bSpec.logoFileName) {
      orderDoc.logoFileName = b2bSpec.logoFileName;
    }

    const receiptDoc = {
      orderCode: code,
      type: orderType,
      summary: summaryText,
      totalVnd,
      pointsEarned: 0,
      status: 'Confirmed',
      cancelToken,
      reorderSpec,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', code), orderDoc);
      await setDoc(doc(db, 'orderReceipts', code), receiptDoc);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${code}`);
    }

    const newCustomerRecord: CustomerOrderRecord = {
      orderCode: code,
      type: orderType,
      summary: summaryText,
      totalVnd,
      pointsEarned: 0,
      status: 'Confirmed',
      cancelToken,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      b2bSpec,
    };
    setMyOrders((prev) => {
      const next = [newCustomerRecord, ...prev.filter((o) => o.orderCode !== code)];
      writeStoredOrders(next);
      return next;
    });

    return { orderId: code, cancelToken };
  };

  const handleToggleLike = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const nextLiked = !target.likedByMe;
    const delta = nextLiked ? 1 : -1;

    setPosts((prev) => {
      const updated = prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          likedByMe: nextLiked,
          likes: Math.max(0, post.likes + delta),
        };
      });
      try {
        const likedMap: Record<string, boolean> = {};
        updated.forEach((p) => {
          if (p.likedByMe) likedMap[p.id] = true;
        });
        localStorage.setItem('greennest_liked_posts', JSON.stringify(likedMap));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });

    const postRef = doc(db, 'blogPosts', postId);
    void runTransaction(db, async (tx) => {
      const snap = await tx.get(postRef);
      if (!snap.exists()) {
        if (delta > 0) {
          tx.set(postRef, {
            likes: 1,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }
      const current = typeof snap.data().likes === 'number' ? snap.data().likes : 0;
      const nextCount = Math.max(0, current + delta);
      if (nextCount !== current) {
        tx.update(postRef, {
          likes: nextCount,
          updatedAt: serverTimestamp(),
        });
      }
    }).catch((error) => {
      handleFirestoreError(error, OperationType.WRITE, `blogPosts/${postId}`);
    });
  };

  const handleToggleStock = async (productId: string) => {
    const nextValue = !(stockState[productId] ?? true);
    setStockState((prev) => ({
      ...prev,
      [productId]: nextValue,
    }));
    try {
      await setDoc(doc(db, 'products', productId), {
        inStock: nextValue,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${productId}`);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: StoreOrder['status'],
  ) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'orderReceipts', orderId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Legacy order before receipt mirror was added
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleLookupOrder = async (
    orderCode: string,
    cancelToken: string,
  ): Promise<boolean> => {
    const cleanCode = orderCode.trim();
    const cleanToken = cancelToken.trim();
    if (!cleanCode || !cleanToken) return false;
    try {
      const snap = await getDoc(doc(db, 'orderReceipts', cleanCode));
      if (!snap.exists()) return false;
      const d = snap.data();
      if (String(d.cancelToken ?? '') !== cleanToken) return false;
      const decoded = decodeReorderSpec(d.reorderSpec);
      const foundRecord: CustomerOrderRecord = {
        orderCode: String(d.orderCode ?? cleanCode),
        type: (d.type as StoreOrder['type']) ?? 'B2C Retail',
        summary: String(d.summary ?? ''),
        totalVnd: Number(d.totalVnd ?? 0),
        pointsEarned: Number(d.pointsEarned ?? 0),
        status: (d.status as StoreOrder['status']) ?? 'Confirmed',
        cancelToken: cleanToken,
        cancelReason: typeof d.cancelReason === 'string' ? d.cancelReason : undefined,
        createdAt: formatCreatedAt(d.createdAt),
        items: decoded.items,
        b2bSpec: decoded.b2bSpec,
      };
      setMyOrders((prev) => {
        const next = [
          foundRecord,
          ...prev.filter((o) => o.orderCode !== foundRecord.orderCode),
        ];
        writeStoredOrders(next);
        return next;
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleCancelOrder = async (
    orderCode: string,
    cancelToken: string,
    reason: string,
  ) => {
    const cleanReason =
      reason.trim().slice(0, 300) ||
      (lang === 'en' ? 'Customer requested cancellation' : 'Khách hàng yêu cầu hủy đơn');

    const receiptSnap = await getDoc(doc(db, 'orderReceipts', orderCode));
    if (!receiptSnap.exists() || receiptSnap.data().cancelToken !== cancelToken) {
      throw new Error('Invalid order or security token');
    }

    await updateDoc(doc(db, 'orders', orderCode), {
      status: 'Cancelled',
      cancelReason: cleanReason,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'orderReceipts', orderCode), {
      status: 'Cancelled',
      cancelReason: cleanReason,
      updatedAt: serverTimestamp(),
    });

    setMyOrders((prev) => {
      const next = prev.map((o) =>
        o.orderCode === orderCode
          ? { ...o, status: 'Cancelled' as const, cancelReason: cleanReason }
          : o,
      );
      writeStoredOrders(next);
      return next;
    });
  };

  const handleSubmitSupportMessage = async (payload: {
    channel: 'Phone' | 'Zalo' | 'Messenger';
    customerName: string;
    customerContact: string;
    question: string;
  }) => {
    const msgId = `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    try {
      await setDoc(doc(db, 'supportMessages', msgId), {
        channel: payload.channel,
        customerName: payload.customerName.trim().slice(0, 140),
        customerContact: payload.customerContact.trim().slice(0, 160),
        question: payload.question.trim().slice(0, 600),
        status: 'Open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `supportMessages/${msgId}`);
    }
  };

  const handleReplySupportMessage = async (
    msgId: string,
    reply: string,
    status: 'Open' | 'Replied',
  ) => {
    try {
      await updateDoc(doc(db, 'supportMessages', msgId), {
        status,
        adminReply: reply.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `supportMessages/${msgId}`);
    }
  };

  const handleSaveSupportSettings = async (next: SupportSettings) => {
    const sanitized: SupportSettings = {
      zaloName: next.zaloName.trim().slice(0, 100) || DEFAULT_SUPPORT_SETTINGS.zaloName,
      zaloPhone: next.zaloPhone.trim().slice(0, 40) || DEFAULT_SUPPORT_SETTINGS.zaloPhone,
      zaloUrl: next.zaloUrl.trim().slice(0, 200) || DEFAULT_SUPPORT_SETTINGS.zaloUrl,
      messengerName:
        next.messengerName.trim().slice(0, 100) || DEFAULT_SUPPORT_SETTINGS.messengerName,
      messengerHandle:
        next.messengerHandle.trim().slice(0, 80) || DEFAULT_SUPPORT_SETTINGS.messengerHandle,
      messengerUrl:
        next.messengerUrl.trim().slice(0, 200) || DEFAULT_SUPPORT_SETTINGS.messengerUrl,
    };
    try {
      await setDoc(doc(db, 'settings', 'support'), {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
      setSupportSettings(sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/support');
    }
  };

  const handleSaveAdminNote = async (orderId: string, adminNote: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        adminNote: adminNote.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleSubmitAdminRequest = async (payload: {
    displayName: string;
    note: string;
  }) => {
    const userEmail = (user?.email ?? getUserEmail(user)).trim();
    if (!user || !user.emailVerified || !userEmail) return;
    const reqRef = doc(db, 'adminRequests', user.uid);
    const cleanName = payload.displayName.trim().slice(0, 140) || user.displayName || userEmail;
    const cleanNote = payload.note.trim().slice(0, 300);

    try {
      if (myAdminRequest) {
        const updatePayload: Record<string, unknown> = {
          displayName: cleanName,
          status: 'pending',
          updatedAt: serverTimestamp(),
        };
        if (cleanNote) {
          updatePayload.note = cleanNote;
        }
        await updateDoc(reqRef, updatePayload);
      } else {
        const createPayload: Record<string, unknown> = {
          uid: user.uid,
          email: userEmail,
          displayName: cleanName,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanNote) {
          createPayload.note = cleanNote;
        }
        await setDoc(reqRef, createPayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `adminRequests/${user.uid}`);
    }
  };

  const handleApproveAdminRequest = async (req: AdminRequestRecord) => {
    try {
      const adminRef = doc(db, 'admins', req.uid);
      const existingAdmin = await getDoc(adminRef);
      if (!existingAdmin.exists()) {
        await setDoc(adminRef, {
          email: req.email,
          role: 'admin',
          createdAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'adminRequests', req.uid), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${req.uid}`);
    }
  };

  const handleRejectOrRevokeAdmin = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
      if (adminRequests.some((r) => r.uid === uid)) {
        await updateDoc(doc(db, 'adminRequests', uid), {
          status: 'rejected',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  };

  const handleDeleteAdminAccount = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
      await deleteDoc(doc(db, 'adminRequests', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  };

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const recentRepeatableB2COrder =
    myOrders.find(
      (o) => o.type === 'B2C Retail' || o.type === 'B2C Subscription',
    ) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F2EB] text-[#1F2622]">
      {activePage === 'admin' ? (
        <header className="sticky top-0 z-40 bg-[#2D4739] text-[#F5F2EB] border-b border-white/10">
          <div className="max-w-[1180px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-2 sm:gap-4">
            <div className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="w-[30px] h-[30px] sm:w-[32px] sm:h-[32px] rounded-[9px] overflow-hidden bg-white/10 shrink-0">
                <img
                  src="/assets/greennest-logo.png"
                  alt="GreenNest"
                  className="w-full h-full object-cover"
                />
              </span>
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                GreenNest
              </span>
              <span className="text-xs text-[#C8A97E] font-semibold hidden sm:inline">
                · {lang === 'en' ? 'Private Business Portal' : 'Cổng Quản Lý Nội Bộ'}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="inline-flex items-center gap-0.5 sm:gap-1 p-0.5 rounded-full bg-white/10 border border-white/15">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-white text-[#2D4739]' : 'text-[#F5F2EB]/80 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('vi')}
                  className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    lang === 'vi' ? 'bg-white text-[#2D4739]' : 'text-[#F5F2EB]/80 hover:text-white'
                  }`}
                >
                  VI
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                className="px-2.5 sm:px-4 py-1.5 rounded-full border border-white/25 text-[11px] sm:text-xs font-semibold text-white hover:bg-white hover:text-[#2D4739] transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'en' ? 'Storefront' : 'Trang bán hàng'}
              </button>
            </div>
          </div>
        </header>
      ) : (
        <Navbar
          lang={lang}
          activePage={activePage}
          cartCount={totalCartCount}
          ordersCount={myOrders.length}
          greenPoints={greenPoints}
          onNavigate={handleNavigate}
          onChangeLang={setLang}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            lang={lang}
            onNavigate={handleNavigate}
            onQuickAdd={handleQuickAddById}
          />
        )}
        {activePage === 'campaign' && (
          <CampaignPage lang={lang} onQuickAdd={handleQuickAddById} />
        )}
        {activePage === 'shop' && (
          <ShopPage
            lang={lang}
            stockState={stockState}
            recentRepeatOrder={recentRepeatableB2COrder}
            onReorderB2C={handleReorderB2C}
            onAddToCart={handleAddToCart}
          />
        )}
        {activePage === 'business' && (
          <BusinessPage
            lang={lang}
            b2bPrefill={b2bPrefill}
            onSubmitB2BQuote={handleSubmitB2BQuote}
          />
        )}
        {activePage === 'journal' && (
          <JournalPage
            lang={lang}
            posts={posts}
            onToggleLike={handleToggleLike}
          />
        )}
        {activePage === 'about' && <AboutPage lang={lang} />}
        {activePage === 'orders' && (
          <OrdersPage
            lang={lang}
            myOrders={myOrders}
            refreshing={myOrdersRefreshing}
            onRefreshOrders={() => refreshMyOrders()}
            onLookupOrder={handleLookupOrder}
            onCancelOrder={handleCancelOrder}
            onReorderB2C={handleReorderB2C}
            onReorderB2B={handleReorderB2B}
            onNavigateToShop={() => handleNavigate('shop')}
          />
        )}
        {activePage === 'admin' && (
          <AdminPage
            lang={lang}
            authReady={authReady}
            user={user}
            isAdminUser={isAdminUser}
            authError={authError}
            myAdminRequest={myAdminRequest}
            adminRequests={adminRequests}
            adminAccounts={adminAccounts}
            orders={orders}
            ordersLoading={ordersLoading}
            supportMessages={supportMessages}
            supportSettings={supportSettings}
            posts={posts}
            stockState={stockState}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSubmitAdminRequest={handleSubmitAdminRequest}
            onApproveAdminRequest={handleApproveAdminRequest}
            onRejectOrRevokeAdmin={handleRejectOrRevokeAdmin}
            onDeleteAdminAccount={handleDeleteAdminAccount}
            onToggleStock={handleToggleStock}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSaveAdminNote={handleSaveAdminNote}
            onReplySupportMessage={handleReplySupportMessage}
            onSaveSupportSettings={handleSaveSupportSettings}
          />
        )}
      </main>

      <footer className="py-12 border-t border-[#2D4739]/14 bg-[#F5F2EB]">
        <div className="max-w-[1180px] mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6 text-sm text-[#58635D]">
          <div className="flex items-center justify-center md:justify-start gap-2.5 text-center md:text-left">
            <img
              src="/assets/greennest-logo.png"
              alt="GreenNest"
              className="w-6 h-6 rounded-md object-cover shrink-0"
            />
            <div>
              <span className="font-display text-lg font-bold text-[#2D4739]">
                GreenNest
              </span>
              <span className="mx-2 text-[#9C7A4C]" aria-hidden="true">·</span>
              <span>Small greener choices, every day</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'Home' : 'Trang chủ'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('campaign')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              Small Green Steps
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('shop')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'Shop' : 'Sản phẩm'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('business')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'For Business' : 'Doanh nghiệp'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('journal')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'Journal' : 'Blog'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('about')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'About' : 'Giới thiệu'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('orders')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'Order History' : 'Lịch sử đặt hàng'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#2D4739] cursor-pointer"
            >
              {lang === 'en' ? 'Sales Portal' : 'Quản lý bán hàng'}
            </button>
          </div>
        </div>
      </footer>

      {activePage !== 'admin' && (
        <>
          <CartDrawer
            open={cartOpen}
            lang={lang}
            items={cartItems}
            greenPoints={greenPoints}
            savedProfile={savedProfile}
            onClose={() => setCartOpen(false)}
            onUpdateQty={handleUpdateQty}
            onUpdateCycle={handleUpdateCycle}
            onRemoveItem={handleRemoveItem}
            onCheckout={handleCheckout}
            onRepeatItems={handleReorderB2C}
            onViewOrders={() => handleNavigate('orders')}
          />

          <ContactWidget
            lang={lang}
            supportSettings={supportSettings}
            onSubmitSupportMessage={handleSubmitSupportMessage}
            onNavigateToBusiness={() => handleNavigate('business')}
          />
        </>
      )}
    </div>
  );
}
