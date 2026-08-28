import { atom } from "nanostores";
import { createShopifyCheckout, getFirstVariant } from "@/lib/shopify";

const STORAGE_KEY = "vav-cart-items";

function loadInitialItems() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const isCartOpen = atom(false);
export const cartItems = atom(loadInitialItems());

function persist(items) {
  cartItems.set(items);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}

export function openCart() {
  if (typeof document !== "undefined") document.body.style.overflow = "hidden";
  isCartOpen.set(true);
}

export function closeCart() {
  if (typeof document !== "undefined") document.body.style.overflow = "auto";
  isCartOpen.set(false);
}

export async function addToCart(product, quantity = 1) {
  try {
    let variant = product?.variants?.edges?.[0]?.node;

    if (!variant) {
      variant = await getFirstVariant(product.id);
    }

    if (!variant || !variant.availableForSale) {
      throw new Error("Product variant not available");
    }

    const items = cartItems.get();
    const existing = items.find((item) => item.variantId === variant.id);

    const cartItem = {
      variantId: variant.id,
      productId: product.id,
      title: product.title,
      price: parseFloat(variant.price?.amount ?? product.priceRange?.minVariantPrice?.amount),
      quantity,
      image: product.images?.edges?.[0]?.node?.url || null,
      variant: variant.title && variant.title !== "Default Title" ? variant.title : null,
    };

    if (existing) {
      persist(items.map((item) => (item.variantId === variant.id ? { ...item, quantity: item.quantity + quantity } : item)));
    } else {
      persist([...items, cartItem]);
    }
  } catch (error) {
    console.error("Error adding to cart:", error);
    alert("Sorry, there was an error adding this product to your cart. Please try again.");
  }
}

export function updateQuantity(variantId, quantity) {
  if (quantity <= 0) {
    removeFromCart(variantId);
    return;
  }
  persist(cartItems.get().map((item) => (item.variantId === variantId ? { ...item, quantity } : item)));
}

export function removeFromCart(variantId) {
  persist(cartItems.get().filter((item) => item.variantId !== variantId));
}

export function getCartTotal(items = cartItems.get()) {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}

export function getCartCount(items = cartItems.get()) {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export async function createCheckout() {
  const items = cartItems.get();
  if (items.length === 0) return;

  try {
    const lineItems = items.map((item) => ({ merchandiseId: item.variantId, quantity: item.quantity }));
    const checkoutUrl = await createShopifyCheckout(lineItems);
    window.location.href = checkoutUrl;
  } catch (error) {
    console.error("Error creating checkout:", error);
    alert(`Sorry, there was an error creating your checkout: ${error.message}`);
  }
}
