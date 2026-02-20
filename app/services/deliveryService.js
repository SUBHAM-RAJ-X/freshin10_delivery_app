import { supabase, warnIfNoActiveSession } from './supabase';

// --- 1. DATA TRANSFORMER ---
const transformOrderForUI = (order) => {
  // Get Address safely (Handles both joined object and JSONB)
  const addr = (Array.isArray(order.addresses) ? order.addresses[0] : order.addresses) 
               || order.delivery_address 
               || {};

  // Get Complex ID from root or address fallback
  const complexId = order.complex_id || addr.complex_id || addr.complex_ID || null;
  
  // Get building name
  const apartmentName = order.apartment_complexes?.name 
                     || addr.apartment_complexes?.name 
                     || addr.building_name 
                     || 'Unknown Building';

  return {
    ...order, 
    id: order.order_id || order.id, 
    
    // ✅ CRITICAL UI FIELDS EXPORTED DIRECTLY
    complex_id: complexId, 
    building_name: apartmentName,
    delivery_slot: order.delivery_slot || order.time_slot || null,
    is_prepaid: !!order.is_prepaid,
    status: order.status || 'pending',
    payment_status: order.payment_status,
    
    // Flatten Address Fields
    tower: addr.tower || 'N/A', 
    floor: addr.floor_number != null ? Number(addr.floor_number) : null,
    flat: addr.house_no || addr.flat_no || addr.room_number || 'N/A', 
    
    // Customer Fields
    customer: order.recipient_name || addr.contact_name || addr.name || 'Customer',
    wing: addr.wing,
    block: addr.block,
    street_address: addr.street_address,
    city: addr.city,
    pincode: addr.pincode,
    
    rating: order.delivery_rating || order.overall_rating || order.rating ? Number(order.delivery_rating || order.overall_rating || order.rating) : null,
    review: order.feedback_comment
  };
};

export const fetchOrders = async ({ deliverySlot = null, apartmentComplexId = null } = {}) => {
  await warnIfNoActiveSession();
  console.log(`🔄 fetchOrders: Fetching orders...`);

  // ✅ Pulling relations directly requested by the schema
  let query = supabase
    .from('orders')
    .select(`*, apartment_complexes(*), addresses (*, apartment_complexes(*)), order_items (*, products(*))`)
    .order('created_at', { ascending: false }) 
    .limit(1000); 

  const { data, error } = await query;
  
  if (error) {
    console.error('❌ fetchOrders Error:', error);
    throw error;
  }

  return (data || []).map(transformOrderForUI);
};

// --- ALIASES & EXPORTS ---

export const fetchDeliveries = fetchOrders; 

export const updateDeliveryStatus = async (orderId, status, additionalData = {}) => {
  if (status === 'delivered' || status === 'completed') {
    return markOrderDelivered({
      orderId,
      paymentMethod: additionalData.payment_method,
      paymentStatus: additionalData.payment_status,
      ...additionalData
    });
  }
  const { data, error } = await supabase
    .from('orders')
    .update({ status, ...additionalData })
    .eq('order_id', orderId)
    .select()
    .single();
    
  if (error) throw error;
  return data;
};

export const markOrderDelivered = async ({
  orderId, paymentMethod, paymentStatus
}) => {
  await warnIfNoActiveSession();
  let payload = { status: 'delivered', actual_delivery_time: new Date().toISOString() };
  if (paymentMethod) payload.payment_method = paymentMethod;
  if (paymentStatus) payload.payment_status = paymentStatus;
  
  const { data, error } = await supabase.from('orders').update(payload).eq('order_id', orderId).select().single();
  if (error) throw error;
  return data;
};

export const uploadDeliveryPhoto = async (uri, orderId) => uri; 

export const saveDeliveryProof = async (orderId, photoUrl, locationData) => {
  const { data, error } = await supabase.from('orders').update({
      proof_photo_url: photoUrl,
      delivery_location_lat: locationData?.latitude,
      delivery_location_lng: locationData?.longitude,
      delivery_location_accuracy: locationData?.accuracy
    }).eq('order_id', orderId);
  return data;
};

export const fetchApartmentComplexes = async () => {
  const { data, error } = await supabase.from('apartment_complexes').select('*').eq('is_active', true).order('name', { ascending: true });
  if (error) throw error;
  return data || [];
};

export const updateOrderRating = async ({ orderId, rating, feedbackComment }) => {
  const { data, error } = await supabase.from('orders').update({ rating: Number(rating), feedback_comment: feedbackComment }).eq('order_id', orderId).select().single();
  if (error) throw error;
  return data;
};

export const deliveryService = {
  fetchOrders, fetchDeliveries, markOrderDelivered, updateDeliveryStatus, uploadDeliveryPhoto, saveDeliveryProof, updateOrderRating, fetchApartmentComplexes,
};