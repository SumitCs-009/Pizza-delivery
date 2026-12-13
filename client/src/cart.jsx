import { createContext, useContext, useEffect, useState } from 'react';

const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

const load = () => {
  try {
    return JSON.parse(localStorage.getItem('cart')) || [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  useEffect(() => localStorage.setItem('cart', JSON.stringify(items)), [items]);

  // Identical pizzas are merged into one line with a higher quantity
  const add = (item) =>
    setItems((cur) => {
      const key = item.type === 'preset' ? `p:${item.pizzaId}` : `c:${JSON.stringify(item.config)}`;
      const found = cur.find((i) => i.key === key);
      if (found) return cur.map((i) => (i.key === key ? { ...i, qty: Math.min(10, i.qty + 1) } : i));
      return [...cur, { ...item, key, qty: 1 }];
    });
  const setQty = (key, qty) =>
    setItems((cur) => cur.map((i) => (i.key === key ? { ...i, qty: Math.max(1, Math.min(10, qty)) } : i)));
  const remove = (key) => setItems((cur) => cur.filter((i) => i.key !== key));
  const clear = () => setItems([]);

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  return <CartCtx.Provider value={{ items, add, setQty, remove, clear, count, total }}>{children}</CartCtx.Provider>;
}
