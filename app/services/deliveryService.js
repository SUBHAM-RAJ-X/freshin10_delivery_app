// app/services/deliveryService.js
// Business logic for ordering, loading, and delivery completion.

import Constants from 'expo-constants';
import { supabase, warnIfNoActiveSession } from './supabase';

export const PARTNER_ID = '77d0e7e7-1a76-4361-a4f5-e0337104e1b9';

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  Constants.expoConfig?.extra?.supabaseUrl ||
  '';

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  '';

const getMissingColumnFromPostgrestError = (error) => {
  const message = String(error?.message || '');
  const match = message.match(/column\s+\w+\.([a-zA-Z0-9_]+)\s+does not exist/i);
  return match?.[1] || null;
};

/**
 * Fetch all deliveries for a delivery partner with apartment details
 * @param {string} deliveryPartnerId - Optional delivery partner ID
 * @returns {Promise<Array>} Array of delivery orders with apartment details
 */
export const fetchOrders = async ({ deliverySlot = null, apartmentComplexId = null, deliveryDate = null } = {}) => {
  await warnIfNoActiveSession();

  const baseColumns = [
    'order_id',
    'order_number',
    'delivery_slot',
    'status',
    'otp_code',
    'rating',
    'feedback_comment',
    'address_id',
  ];

  const optionalColumns = [
    'is_prepaid',
    'payment_method',
    'payment_status',
    'razorpay_order_id',
    'razorpay_payment_id',
    'razorpay_signature',
    'subtotal',
    'total_amount',
  ];

  const addressSelect = `addresses:addresses!orders_address_id_fkey (
        contact_name,
        contact_phone,
        tower,
        floor_number,
        room_number,
        complex_id
      )`;

  const orderItemsSelect = `order_items:order_items!orders_order_id_fkey (
        quantity,
        unit_price,
        subtotal,
        products:products!order_items_product_id_fkey (
          name,
          unit
        )
      )`;

  const buildSelect = (columns) => `\n      ${columns.join(',\n      ')},\n      ${addressSelect},\n      ${orderItemsSelect}\n    `;

  const buildQuery = (selectColumns) => {
    let query = supabase
      .from('orders')
      .select(buildSelect(selectColumns))
      .eq('delivery_partner_id', PARTNER_ID)
      .order('order_number', { ascending: false })
      .limit(500);

    if (deliverySlot) {
      query = query.eq('delivery_slot', deliverySlot);
    }

    return query;
  };

  void deliveryDate;

  // NOTE: apartmentComplexId is intentionally NOT applied server-side.
  // We filter client-side for resilience across schema/RLS changes and
  // to avoid brittle PostgREST relationship filters.
  if (apartmentComplexId) {
    console.log('ℹ️ fetchOrders: apartmentComplexId provided; will filter client-side.', {
      apartmentComplexId,
    });
  }

  let selectColumns = [...baseColumns, ...optionalColumns];
  let attempt = 0;
  let data;
  let error;

  while (attempt < 6) {
    ({ data, error } = await buildQuery(selectColumns));

    if (!error) break;

    if (String(error?.code || '') === '42703') {
      const missing = getMissingColumnFromPostgrestError(error);
      if (missing && selectColumns.includes(missing)) {
        selectColumns = selectColumns.filter((c) => c !== missing);
        attempt += 1;
        continue;
      }
    }

    break;
  }

  if (error) {
    console.error('❌ fetchOrders: Error fetching orders:', error);
    throw error;
  }

  if (data == null) {
    throw new Error('fetchOrders: No data returned (null/undefined)');
  }

  if (!Array.isArray(data)) {
    throw new Error(`fetchOrders: Unexpected data shape (expected array, got ${typeof data})`);
  }

  console.table(
    data.map((o) => ({
      ID: o?.order_id ?? null,
      ComplexID: o?.addresses?.complex_id ?? null,
      Slot: o?.delivery_slot ?? null,
      Status: o?.status ?? null,
      Rating: o?.rating ?? null,
    }))
  );

  console.log(`✅ Orders Found for Partner: ${data.length}`);
  return data;
};

/**
 * Fetch deliveries by status
 * @param {string} status - 'pending', 'delivered', 'attempted', 'failed', 'cancelled'
 * @param {string} deliveryPartnerId - Optional delivery partner ID
 * @returns {Promise<Array>} Array of delivery orders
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
    };

    if (paymentMethod != null) payload.payment_method = paymentMethod;
    if (paymentStatus != null) payload.payment_status = paymentStatus;
    if (razorpayOrderId != null) payload.razorpay_order_id = razorpayOrderId;
    if (razorpayPaymentId != null) payload.razorpay_payment_id = razorpayPaymentId;
    if (razorpaySignature != null) payload.razorpay_signature = razorpaySignature;

    const baseSelect = ['order_id', 'status'];
    let optionalSelect = [
      'payment_method',
      'payment_status',
      'razorpay_order_id',
      'razorpay_payment_id',
      'razorpay_signature',
    ];
    let selectString = [...baseSelect, ...optionalSelect].join(', ');

    let data;
    let error;

    let attempt = 0;
    while (attempt < 6) {
      ({ data, error } = await supabase
        .from('orders')
        .update(payload)
        .eq('order_id', orderId)
        .select(selectString)
        .single());

      if (!error) break;

      if (String(error?.code || '') === '42703') {
        const missing = getMissingColumnFromPostgrestError(error);
        if (missing && Object.prototype.hasOwnProperty.call(payload, missing)) {
          const { [missing]: _removed, ...rest } = payload;
          payload = rest;
          optionalSelect = optionalSelect.filter((c) => c !== missing);
          selectString = [...baseSelect, ...optionalSelect].join(', ');
          attempt += 1;
          continue;
        }

        if (missing && optionalSelect.includes(missing)) {
          optionalSelect = optionalSelect.filter((c) => c !== missing);
          selectString = [...baseSelect, ...optionalSelect].join(', ');
          attempt += 1;
          continue;
        }
      }

      break;
    }

    if (error && String(error?.message || '').toLowerCase().includes('column') && String(error?.message || '').toLowerCase().includes('does not exist')) {
      ({ data, error } = await supabase
        .from('orders')
        .update({ status: 'delivered' })
        .eq('order_id', orderId)
        .select('order_id, status')
        .single());
    }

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
 * Fetch all apartment complexes
 * @returns {Promise<Array>} Array of apartment complexes
 */
/**
 * Fetch ALL apartment complexes from database
 * PRODUCTION: No limits - fetches all active apartments
 * @returns {Promise<Array>} Array of ALL apartment complexes
 */
export const fetchApartmentComplexes = async () => {
  console.log('🔄 fetchApartmentComplexes: Fetching apartment complexes...');

  await warnIfNoActiveSession();

  // PRODUCTION: Fetch ALL apartment complexes - no limit, no filtering except is_active
  const { data, error } = await supabase
    .from('apartment_complexes')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) {
    console.error('❌ fetchApartmentComplexes: Error fetching apartment complexes:', error);
    throw error;
  }

  if (data == null) {
    throw new Error('fetchApartmentComplexes: No data returned (null/undefined)');
  }

  if (!Array.isArray(data)) {
    throw new Error(
      `fetchApartmentComplexes: Unexpected data shape (expected array, got ${typeof data})`
    );
  }

  console.log(`✅ fetchApartmentComplexes: Found ${data.length} complexes`);
  return data;
};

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
