import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getShopById, type LocalProduct, type LocalShop } from '../data/shops';

export const CART_STORAGE_KEY = 'mohalla_local_marketplace_cart_v1';
export const FLAT_DELIVERY_FEE = 20;
export const FREE_DELIVERY_THRESHOLD = 300;

export interface LocalCartEntry {
  product: LocalProduct;
  shop: LocalShop;
  quantity: number;
}

export interface CartShopGroup {
  shop: LocalShop;
  items: LocalCartEntry[];
  shopSubtotal: number;
  itemCount: number;
}

export interface DummyOrderReceipt {
  orderId: string;
  placedAt: string;
  shopGroups: CartShopGroup[];
  totalItems: number;
  subtotal: number;
  deliveryFee: number;
  grandTotal: number;
  estimatedDelivery: string;
}

interface StoredCartRecord {
  productId: string;
  shopId: string;
  quantity: number;
  product?: LocalProduct;
  shop?: LocalShop;
}

interface CartContextValue {
  items: LocalCartEntry[];
  shopGroups: CartShopGroup[];
  totalItems: number;
  subtotal: number;
  deliveryFee: number;
  grandTotal: number;
  amountForFreeDelivery: number;
  isCartOpen: boolean;
  lastOrder: DummyOrderReceipt | null;
  getQuantity: (productId: string) => number;
  addItem: (product: LocalProduct, shop: LocalShop) => void;
  increaseQty: (productId: string) => void;
  decreaseQty: (productId: string) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  placeOrder: () => DummyOrderReceipt | null;
  clearLastOrder: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function loadInitialCart(): LocalCartEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredCartRecord[];
    if (!Array.isArray(parsed)) return [];

    const hydrated: LocalCartEntry[] = [];
    for (const rec of parsed) {
      if (
        !rec ||
        typeof rec.quantity !== 'number' ||
        rec.quantity <= 0 ||
        !rec.product ||
        !rec.product.inStock
      ) {
        continue;
      }
      const shop = getShopById(rec.shopId) ?? rec.shop;
      if (!shop) continue;
      hydrated.push({
        product: rec.product,
        shop,
        quantity: Math.floor(rec.quantity),
      });
    }
    return hydrated;
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [items, setItems] = useState<LocalCartEntry[]>(() => loadInitialCart());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<DummyOrderReceipt | null>(null);

  useEffect(() => {
    try {
      const serializable: StoredCartRecord[] = items.map((entry) => ({
        productId: entry.product.id,
        shopId: entry.shop.id,
        quantity: entry.quantity,
        product: entry.product,
        shop: entry.shop,
      }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [items]);

  const getQuantity = useCallback(
    (productId: string) => {
      const found = items.find((entry) => entry.product.id === productId);
      return found ? found.quantity : 0;
    },
    [items]
  );

  const addItem = useCallback((product: LocalProduct, shop: LocalShop) => {
    if (!product.inStock) return;
    setLastOrder(null);
    setItems((prev) => {
      const existing = prev.find((entry) => entry.product.id === product.id);
      if (existing) {
        return prev.map((entry) =>
          entry.product.id === product.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }
      return [...prev, { product, shop, quantity: 1 }];
    });
  }, []);

  const increaseQty = useCallback((productId: string) => {
    setItems((prev) =>
      prev.map((entry) =>
        entry.product.id === productId && entry.product.inStock
          ? { ...entry, quantity: entry.quantity + 1 }
          : entry
      )
    );
  }, []);

  const decreaseQty = useCallback((productId: string) => {
    setItems((prev) =>
      prev
        .map((entry) =>
          entry.product.id === productId
            ? { ...entry, quantity: entry.quantity - 1 }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((entry) => entry.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const openCart = useCallback(() => {
    setIsCartOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsCartOpen(false);
  }, []);

  const clearLastOrder = useCallback(() => {
    setLastOrder(null);
  }, []);

  const shopGroups = useMemo<CartShopGroup[]>(() => {
    const grouped = new Map<string, CartShopGroup>();
    for (const entry of items) {
      const existing = grouped.get(entry.shop.id);
      const lineTotal = entry.product.price * entry.quantity;
      if (existing) {
        existing.items.push(entry);
        existing.shopSubtotal += lineTotal;
        existing.itemCount += entry.quantity;
      } else {
        grouped.set(entry.shop.id, {
          shop: entry.shop,
          items: [entry],
          shopSubtotal: lineTotal,
          itemCount: entry.quantity,
        });
      }
    }
    return Array.from(grouped.values());
  }, [items]);

  const totalItems = useMemo(
    () => items.reduce((sum, entry) => sum + entry.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, entry) => sum + entry.product.price * entry.quantity,
        0
      ),
    [items]
  );

  const deliveryFee = useMemo(() => {
    if (totalItems === 0) return 0;
    return subtotal > FREE_DELIVERY_THRESHOLD ? 0 : FLAT_DELIVERY_FEE;
  }, [subtotal, totalItems]);

  const grandTotal = useMemo(
    () => subtotal + deliveryFee,
    [subtotal, deliveryFee]
  );

  const amountForFreeDelivery = useMemo(() => {
    if (totalItems === 0 || subtotal > FREE_DELIVERY_THRESHOLD) return 0;
    return FREE_DELIVERY_THRESHOLD + 1 - subtotal;
  }, [subtotal, totalItems]);

  const placeOrder = useCallback((): DummyOrderReceipt | null => {
    if (items.length === 0) return null;

    const receipt: DummyOrderReceipt = {
      orderId: `MM-${Math.floor(100000 + Math.random() * 900000)}`,
      placedAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      shopGroups: shopGroups.map((g) => ({
        ...g,
        items: [...g.items],
      })),
      totalItems,
      subtotal,
      deliveryFee,
      grandTotal,
      estimatedDelivery:
        shopGroups.length === 1
          ? shopGroups[0].shop.deliveryTime
          : '20-35 min',
    };

    setLastOrder(receipt);
    setItems([]);
    return receipt;
  }, [items.length, shopGroups, totalItems, subtotal, deliveryFee, grandTotal]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      shopGroups,
      totalItems,
      subtotal,
      deliveryFee,
      grandTotal,
      amountForFreeDelivery,
      isCartOpen,
      lastOrder,
      getQuantity,
      addItem,
      increaseQty,
      decreaseQty,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      placeOrder,
      clearLastOrder,
    }),
    [
      items,
      shopGroups,
      totalItems,
      subtotal,
      deliveryFee,
      grandTotal,
      amountForFreeDelivery,
      isCartOpen,
      lastOrder,
      getQuantity,
      addItem,
      increaseQty,
      decreaseQty,
      removeItem,
      clearCart,
      openCart,
      closeCart,
      placeOrder,
      clearLastOrder,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
