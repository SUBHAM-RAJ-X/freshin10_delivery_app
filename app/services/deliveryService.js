// app/services/deliveryService.js
// Business logic for ordering, loading, and delivery completion.

import { supabase, warnIfNoActiveSession } from './supabase';

// HARDCODED ID (Kept for reference, but currently ignored in fetchOrders for "God Mode")
export const PARTNER_ID = 'f9e9fea1-c160-4cee-85ac-e495261dd7d1';

const getMissingColumnFromPostgrestError = (error) => {
  const message = String(error?.message || '');
  const match = message.match(/column\s+\w+\.([a-zA-Z0-9_]+)\s+does not exist/i);
  return match?.[1] || null;
};

/**
 * HELPER: Time Slot Matcher
 * Maps the frontend's specific 2-hour slots to the Database's 4-hour slots.
 * * Logic:
 * If user selects "8-10 AM" OR "10-12 PM", we show orders from DB slot "Morning 8-12".
 */
const isTimeSlotMatch = (orderSlotInDB, selectedSlotInUI) => {
  // If no filter selected in UI, show everything
  if (!selectedSlotInUI) return true; 
  // If order has no slot, hide it (or return true if you want to show untimed orders)
  if (!orderSlotInDB) return false;   

  const dbValue = String(orderSlotInDB).trim(); 
  const uiValue = String(selectedSlotInUI).trim();

  // --- MAPPING LOGIC BASED ON YOUR DEBUG LOGS ---
  
  // 1. DB: "Morning 8-12" matches UI: "08:00 AM - 10:00 AM" OR "10:00 AM - 12:00 PM"
  if (dbValue === 'Morning 8-12') {
    return uiValue === '08:00 AM - 10:00 AM' || uiValue === '10:00 AM - 12:00 PM';
  }

  // 2. DB: "Afternoon 12-4" matches UI: "12:00 PM - 02:00 PM" OR "02:00 PM - 04:00 PM"
  if (dbValue === 'Afternoon 12-4') {
    return uiValue === '12:00 PM - 02:00 PM' || uiValue === '02:00 PM - 04:00 PM';
  }

  // 3. DB: "Evening 4-8" matches UI: "04:00 PM - 06:00 PM" OR "06:00 PM - 08:00 PM"
  if (dbValue === 'Evening 4-8') {
    return uiValue === '04:00 PM - 06:00 PM' || uiValue === '06:00 PM - 08:00 PM';
  }

  // Fallback: Exact string match (e.g. if you add new slots later)
  return dbValue === uiValue;
};

/**
 * Fetch ALL deliveries (God Mode).
 * Fetches latest 200 orders and filters them using JavaScript.
 */
export const fetchOrders = async ({ deliverySlot = null, apartmentComplexId = null, deliveryDate = null } = {}) => {
  await warnIfNoActiveSession();

  console.log(`🔄 fetchOrders: Fetching orders...`);

  // 1. Prepare Query (Fetch EVERYTHING first)
  const selectStr = `
    *,
    addresses (*, apartment_complexes(*)),
    order_items (*, products(*))
  `;

  // Fetch the latest 200 orders (Descending order of creation)
  let query = supabase
    .from('orders')
    .select(selectStr)
    .order('created_at', { ascending: false }) 
    .limit(200);

  // Apartment Filter (Safe to keep on DB side)
  const shouldFilterApartment =
    apartmentComplexId != null && 
    String(apartmentComplexId).toLowerCase() !== 'all' && 
    String(apartmentComplexId).trim() !== '';

  if (shouldFilterApartment) {
    query = query.eq('addresses.complex_id', apartmentComplexId);
  }

  // 2. Execute DB Query
  const { data, error } = await query;

  if (error) {
    console.error('❌ fetchOrders: Error fetching orders:', error);
    throw error;
  }

  if (!data || data.length === 0) {
    return [];
  }

  // 3. CLIENT-SIDE FILTERING 
  // We filter in JS because "Morning 8-12" != "08:00 AM - 10:00 AM" directly.
  let filteredData = data;

  if (deliverySlot) {
    console.log(`🔍 Filtering for UI Slot: "${deliverySlot}"`);
    filteredData = data.filter(order => isTimeSlotMatch(order.delivery_slot, deliverySlot));
  }

  console.log(`✅ fetchOrders: Returned ${filteredData.length} orders (after filtering).`);
  return filteredData;
};

/**
 * Mark an order as delivered.
 */
export const markOrderDelivered = async ({
  orderId,
  paymentMethod = null,
  paymentStatus = null,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  razorpaySignature = null,
}) => {
  try {
    await warnIfNoActiveSession();

    let payload = {
      status: 'delivered',
      actual_delivery_time: new Date().toISOString(),
    };

    if (paymentMethod != null) payload.payment_method = paymentMethod;
    if (paymentStatus != null) payload.payment_status = paymentStatus;
    if (razorpayOrderId != null) payload.razorpay_order_id = razorpayOrderId;
    if (razorpayPaymentId != null) payload.razorpay_payment_id = razorpayPaymentId;
    if (razorpaySignature != null) payload.razorpay_signature = razorpaySignature;

    const { data, error } = await supabase
      .from('orders')
      .update(payload)
      .eq('order_id', orderId)
      .select()
      .single();

    if (error) {
      console.error('❌ markOrderDelivered: Error updating order:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('❌ markOrderDelivered: Exception:', error);
    throw error;
  }
};

/**
 * Update the rating and feedback for an order.
 */
export const updateOrderRating = async ({ orderId, rating, feedbackComment }) => {
  await warnIfNoActiveSession();

  const ratingValue = rating == null ? null : Number(rating);

  if (!orderId) {
    throw new Error('updateOrderRating: Missing orderId');
  }

  if (ratingValue != null && (!Number.isFinite(ratingValue) || ratingValue < 1 || ratingValue > 5)) {
    throw new Error('updateOrderRating: rating must be a number between 1 and 5');
  }

  const { data, error } = await supabase
    .from('orders')
    .update({
      rating: ratingValue,
      feedback_comment: feedbackComment || null,
    })
    .eq('order_id', orderId)
    .select('order_id, rating, feedback_comment')
    .single();

  if (error) {
    console.error('❌ updateOrderRating: Error updating rating:', error);
    throw error;
  }

  return data;
};

/**
 * Fetch ALL apartment complexes that are active.
 */
export const fetchApartmentComplexes = async () => {
  console.log('🔄 fetchApartmentComplexes: Fetching apartment complexes...');

  await warnIfNoActiveSession();

  const { data, error } = await supabase
    .from('apartment_complexes')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) {
    console.error('❌ fetchApartmentComplexes: Error fetching apartment complexes:', error);
    throw error;
  }

  return data || [];
};

/**
 * Fetch legal content (Privacy Policy, Refunds, etc.) by slug.
 */
export const fetchLegalContentBySlug = async (slug) => {
  await warnIfNoActiveSession();

  const safeSlug = String(slug || '').trim();
  if (!safeSlug) {
    throw new Error('fetchLegalContentBySlug: Missing slug');
  }

  const { data, error } = await supabase
    .from('app_legal_content')
    .select('*')
    .eq('slug', safeSlug)
    .single();

  if (error) {
    console.error('❌ fetchLegalContentBySlug: Error fetching legal content:', error);
    throw error;
  }

  return data;
};

export const deliveryService = {
  fetchOrders,
  markOrderDelivered,
  updateOrderRating,
  fetchApartmentComplexes,
  PARTNER_ID,
};