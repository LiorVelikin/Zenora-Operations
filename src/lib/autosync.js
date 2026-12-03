// Keeps the system in step with Shopify: orders fulfilled, refunded, cancelled or edited there.
// Runs by itself (every few minutes while the app is open) and from the "Update from Shopify" button.
import { getState, applyShopifyOrders } from './store.js';
import { pullShopifyOrders } from './platform.js';

export function openOrderNames(s = getState()) {
  const active = new Set(Object.values(s.lines).filter((l) => l.status !== 'done' && l.status !== 'cancelled').map((l) => l.orderId));
  return Object.values(s.orders).filter((o) => !o.isStock && active.has(o.id)).map((o) => o.name);
}

export async function syncFromShopify() {
  const names = openOrderNames();
  if (!names.length) return null;
  const out = { fulfilled: 0, cancelled: 0, changes: [] };
  // Shopify search takes a limited number of names per call
  for (let i = 0; i < names.length; i += 25) {
    const { orders, source } = await pullShopifyOrders({ names: names.slice(i, i + 25) });
    const r = applyShopifyOrders(orders, source, { syncOnly: true });
    out.fulfilled += r.fulfilled; out.cancelled += r.cancelled; out.changes.push(...r.changes);
  }
  return out;
}

let timer = null;
export function startAutoSync(minutes = 10) {
  clearInterval(timer);
  const run = () => { if (document.visibilityState === 'visible') syncFromShopify().catch(() => {}); };
  setTimeout(run, 4000);
  timer = setInterval(run, minutes * 60 * 1000);
}
