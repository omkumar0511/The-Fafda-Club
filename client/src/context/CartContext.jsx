import { createContext, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "fafda_club_cart_v1";
const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.key === "string" &&
        typeof item.name === "string" &&
        Number.isInteger(item.qty) &&
        item.qty > 0
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }, [items]);

  const addItem = (newItem) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.key === newItem.key);
      if (existing) {
        return prev.map((item) =>
          item.key === newItem.key
            ? {
                ...item,
                ...newItem,
                qty: Math.min(50, item.qty + 1),
              }
            : item
        );
      }
      return [...prev, { ...newItem, qty: 1 }];
    });
  };

  const updateQty = (key, delta) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.key === key
            ? { ...item, qty: Math.min(50, item.qty + delta) }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const setQty = (key, qty) => {
    const numeric = Math.floor(Number(qty));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    const clamped = Math.min(50, numeric);
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, qty: clamped } : item))
    );
  };

  const removeItem = (key) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  };

  const clearCart = () => setItems([]);

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );

  const estimatedTotalPaise = useMemo(() => {
    if (items.length === 0) return 0;
    let sum = 0;
    for (const item of items) {
      if (
        item.pricePaise === null ||
        item.pricePaise === undefined ||
        !Number.isFinite(Number(item.pricePaise))
      ) {
        return null;
      }
      sum += Number(item.pricePaise) * item.qty;
    }
    return sum;
  }, [items]);

  const value = useMemo(
    () => ({
      items,
      totalCount,
      estimatedTotalPaise,
      addItem,
      updateQty,
      setQty,
      removeItem,
      clearCart,
    }),
    [items, totalCount, estimatedTotalPaise]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
