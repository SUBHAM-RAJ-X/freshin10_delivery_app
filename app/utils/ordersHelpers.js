// File: app/utils/ordersHelpers.js

// 1. ✅ Define and Export safeLower directly here (removes dependency on dashboardHelpers)
export const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

export const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

export const getOrderAddress = (order) => {
  if (!order) return null;
  const normalized = normalizeAddress(order.addresses);
  if (normalized) return normalized;
  if (order.delivery_address) return order.delivery_address;
  if (order.address) return order.address;
  return null;
};

export const getFlatNumber = (address) => {
  if (!address) return null;
  const v = address?.house_no ?? address?.room_number ?? null;
  if (v == null) return null;
  const s = String(v).trim();
  return s ? s : null;
};

export const isPreOrderedStatus = (status) => {
  const s = safeLower(status);
  return s === 'pre-ordered' || s === 'preordered' || s === 'pre_ordered';
};

export const isPrepaidOrder = (order) => {
  return Boolean(order?.is_prepaid) || isPreOrderedStatus(order?.status);
};

export const getOrderRank = (order) => {
  if (isPrepaidOrder(order)) return 0;
  const s = safeLower(order?.status);
  if (s === 'delivered') return 2;
  return 1;
};

// --- SORTING ---
export const sortTower = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

export const sortFloorDesc = (a, b) => {
  if (a === 'na' && b === 'na') return 0;
  if (a === 'na') return 1;
  if (b === 'na') return -1;
  return Number(b) - Number(a);
};

export const toNumberOrNull = (v) => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const getOrderAmount = (order) => {
  const total = Number(order?.total_amount);
  if (Number.isFinite(total) && total > 0) return total;
  const subtotal = Number(order?.subtotal);
  if (Number.isFinite(subtotal) && subtotal > 0) return subtotal;
  return 0;
};