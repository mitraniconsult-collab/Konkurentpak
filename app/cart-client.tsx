"use client";
// The visitor's cart lives in the browser as kp_cart = {productId: quantity}; the cookie policy lists it as necessary storage.
import { useEffect, useState } from "react";
import { maxQuantity } from "../lib/orders";

export type Cart = Record<string, number>;
export function readCart(): Cart {
  try {
    const raw = JSON.parse(localStorage.getItem("kp_cart") || "{}");
    return Object.fromEntries(Object.entries(raw && typeof raw === "object" ? raw : {}).filter(([id, q]) => /^[a-z0-9]{1,60}$/i.test(id) && Number.isSafeInteger(q) && (q as number) > 0)) as Cart;
  } catch { return {}; }
}
export function writeCart(cart: Cart) {
  try { localStorage.setItem("kp_cart", JSON.stringify(cart)); } catch { /* private mode: the cart lasts until the tab closes */ }
  dispatchEvent(new Event("kp-cart"));
}
export function useCart() {
  const [cart, setCart] = useState<Cart | null>(null);
  useEffect(() => {
    const sync = () => setCart(readCart());
    sync(); addEventListener("kp-cart", sync); addEventListener("storage", sync);
    return () => { removeEventListener("kp-cart", sync); removeEventListener("storage", sync); };
  }, []);
  return cart;
}

export function CartLink({ locale }: { locale: "bg" | "en" }) {
  const cart = useCart(), n = cart ? Object.values(cart).reduce((s, q) => s + q, 0) : 0;
  return <a href={`/${locale}/cart`} aria-label={locale === "en" ? `Cart, ${n} items` : `Количка, ${n} бр.`}>{locale === "en" ? "Cart" : "Количка"}{n > 0 && <span className="cart-count">{n > 9999 ? "9999+" : n}</span>}</a>;
}

export function AddToCart({ productId, stock, locale }: { productId: string; stock: number; locale: "bg" | "en" }) {
  const en = locale === "en", cart = useCart(), inCart = cart?.[productId] ?? 0, room = Math.min(stock, maxQuantity) - inCart;
  const [quantity, setQuantity] = useState(1), [added, setAdded] = useState(false);
  function add(e: React.FormEvent) {
    e.preventDefault();
    const q = Math.max(1, Math.min(room, Math.floor(quantity) || 1));
    writeCart({ ...readCart(), [productId]: (readCart()[productId] ?? 0) + q }); setAdded(true);
  }
  if (room < 1) return <p className="buy-note">{en ? `All ${stock} available are in your cart.` : `Всички ${stock} бр. в наличност са в количката.`} <a href={`/${locale}/cart`}>{en ? "Go to cart" : "Към количката"}</a></p>;
  return <form className="buy" onSubmit={add}>
    <label>{en ? "Quantity" : "Количество"}<input type="number" min={1} max={room} step={1} required value={quantity} onChange={e => { setQuantity(+e.target.value); setAdded(false); }} /></label>
    <button className="button" type="submit">{en ? "Add to cart" : "Добави в количката"}</button>
    <p className="buy-note" role="status">{added ? <>{en ? "Added." : "Добавено."} <a href={`/${locale}/cart`}>{en ? "Go to cart" : "Към количката"}</a>{inCart ? ` · ${en ? "in cart" : "в количката"}: ${inCart}` : ""}</> : inCart ? <>{en ? "In cart" : "В количката"}: {inCart} · <a href={`/${locale}/cart`}>{en ? "Go to cart" : "Към количката"}</a></> : ""}</p>
  </form>;
}
