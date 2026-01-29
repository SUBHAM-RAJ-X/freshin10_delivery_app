// app/services/deliveryService.js
// Business logic for ordering, loading, and delivery completion.

import { supabase } from './supabase';

/**
 * Fetch all deliveries for a delivery partner with apartment details
 * @param {string} deliveryPartnerId - Optional delivery partner ID
 * @returns {Promise<Array>} Array of delivery orders with apartment details
 */
export const fetchDeliveries = async (deliveryPartnerId = null) => {
  try {
    console.log('🔄 Starting fetchDeliveries...', { deliveryPartnerId });
    return await fetchOrdersDirectly(deliveryPartnerId);

  } catch (error) {
    console.error('❌ Error in fetchDeliveries:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', JSON.stringify(error, null, 2));
    return [];
  }
};

/**
 * Fallback function to fetch orders directly if no delivery runs exist
 * @param {string} deliveryPartnerId - Optional delivery partner ID
 * @returns {Promise<Array>} Array of delivery orders
 */
const fetchOrdersDirectly = async (deliveryPartnerId = null) => {
  try {
    console.log('🔄 Fetching orders directly from orders table...');
    
    let ordersQuery = supabase
      .from('orders')
      .select(`
        order_id,
        order_number,
        delivery_slot,
        delivery_date,
        user_id,
        address_id,
        status,
        recipient_name,
        recipient_phone,
        delivery_address,
        delivery_slot,
        delivery_date,
        estimated_delivery_time,
        actual_delivery_time,
        delivery_partner_id,
        created_at,
        addresses:address_id (
          address_id,
          user_id,
          contact_name,
          contact_phone,
          alternate_phone,
          address_type,
          house_no,
          street_address,
          landmark,
          area,
          city,
          state,
          pincode,
          country,
          latitude,
          longitude,
          is_default,
          is_verified,
          delivery_instructions,
          building_name,
          building_number,
          floor_number,
          room_number,
          block,
          wing,
          apartment_type,
          tower,
          created_at,
          updated_at
        )
      `)
      .in('status', ['pending', 'confirmed', 'processing', 'delivered'])
      .order('created_at', { ascending: false })
      .limit(100);

    if (deliveryPartnerId) {
      ordersQuery = ordersQuery.eq('delivery_partner_id', deliveryPartnerId);
    }

    const { data: orders, error: ordersError } = await ordersQuery;

    if (ordersError) {
      console.error('❌ Error fetching orders directly:', ordersError);
      console.error('Error details:', JSON.stringify(ordersError, null, 2));
      throw ordersError;
    }

    console.log('📦 Orders found directly:', orders?.length || 0);
    
    if (orders && orders.length > 0) {
      console.log('📋 Sample order from database:', {
        order_id: orders[0].order_id,
        order_number: orders[0].order_number,
        status: orders[0].status,
        address_id: orders[0].address_id,
        hasAddresses: !!orders[0].addresses,
        addressesType: Array.isArray(orders[0].addresses) ? 'array' : typeof orders[0].addresses,
        building_name: orders[0].addresses ? (Array.isArray(orders[0].addresses) ? orders[0].addresses[0]?.building_name : orders[0].addresses.building_name) : null
      });
    }

    if (!orders || orders.length === 0) {
      console.log('⚠️ No orders found in database');
      return [];
    }

    // Transform orders to delivery format
    const deliveries = orders.map((order) => {
      // Handle both array and object formats for addresses relationship
      let address = order.addresses || {};
      
      // If addresses is an array (Supabase sometimes returns relationships as arrays)
      if (Array.isArray(address)) {
        if (address.length === 0) {
          console.log('⚠️ Order has empty addresses array:', order.order_id);
          address = {};
        } else {
          address = address[0]; // Take first address
        }
      }
      
      console.log('📍 Direct order address data:', {
        orderId: order.order_id,
        hasAddress: !!address && Object.keys(address).length > 0,
        buildingName: address.building_name,
        city: address.city
      });
      
      return {
        id: order.order_id,
        order_id: order.order_id,
        order_number: order.order_number,
        complex_id: null,
        delivery_slot: order.delivery_slot || null,
        delivery_date: order.delivery_date || null,
        run_id: null,
        manifest_id: null,
        stop_number: null,
        customer: order.recipient_name || address.contact_name || 'Unknown Customer',
        customer_name: order.recipient_name || address.contact_name || 'Unknown Customer',
        contact_phone: address.contact_phone || order.recipient_phone || null,
        alternate_phone: address.alternate_phone || null,
        tower: address.tower || null,
        // PRODUCTION: Map floor_number (DB string) to floor (integer) using parseInt with radix 10
        floor: address.floor_number ? parseInt(address.floor_number, 10) || 0 : 0,
        flat: address.room_number || null,
        wing: address.wing || null,
        block: address.block || null,
        building_name: address.building_name || null,
        building_number: address.building_number || null,
        apartment_type: address.apartment_type || null,
        house_no: address.house_no || null,
        street_address: address.street_address || null,
        area: address.area || null,
        landmark: address.landmark || null,
        city: address.city || null,
        state: address.state || null,
        pincode: address.pincode || null,
        country: address.country || 'India',
        latitude: address.latitude || null,
        longitude: address.longitude || null,
        address_type: address.address_type || null,
        is_default: address.is_default || false,
        is_verified: address.is_verified || false,
        delivery_instructions: address.delivery_instructions || null,
        // Status information - PRODUCTION: Use status (from orders table) to match SQL schema
        // Schema.sql: status is 'pending' or 'delivered' (lowercase)
        status: (order.status || 'pending').toLowerCase(),
        delivery_status: (order.status || 'pending').toLowerCase(), // Keep for backward compatibility
        order_status: (order.status || 'pending').toLowerCase(),
        delivery_slot: order.delivery_slot || null,
        delivery_date: order.delivery_date || null,
        estimated_delivery_time: order.estimated_delivery_time || null,
        actual_delivery_time: order.actual_delivery_time || null,
        eta: null,
        arrived_at: null,
        delivered_at: null,
        created_at: order.created_at,
      };
    });

    console.log('✅ Successfully transformed orders to deliveries:', deliveries.length);
    if (deliveries.length > 0) {
      console.log('📋 Sample transformed delivery:', {
        id: deliveries[0].id,
        order_id: deliveries[0].order_id,
        building_name: deliveries[0].building_name,
        customer: deliveries[0].customer,
        delivery_slot: deliveries[0].delivery_slot,
        status: deliveries[0].status,
        hasAddress: !!deliveries[0].building_name
      });
    }
    return deliveries;
  } catch (error) {
    console.error('❌ Error in fetchOrdersDirectly:', error);
    return [];
  }
};

/**
 * Fetch deliveries by status
 * @param {string} status - 'pending', 'delivered', 'attempted', 'failed', 'cancelled'
 * @param {string} deliveryPartnerId - Optional delivery partner ID
 * @returns {Promise<Array>} Array of delivery orders
 */
export const fetchDeliveriesByStatus = async (status, deliveryPartnerId = null) => {
  try {
    // Get all deliveries and filter by status
    const allDeliveries = await fetchDeliveries(deliveryPartnerId);
    
    // Filter by delivery status
    return allDeliveries.filter((delivery) => {
      if (status === 'completed') {
        return delivery.delivery_status === 'delivered';
      } else if (status === 'pending') {
        return delivery.delivery_status === 'pending';
      } else if (status === 'in_progress') {
        return delivery.delivery_status === 'attempted';
      }
      return delivery.delivery_status === status;
    });
  } catch (error) {
    console.error('Error in fetchDeliveriesByStatus:', error);
    return [];
  }
};

/**
 * Update delivery status
 * @param {string} orderId - Order ID (not delivery run ID)
 * @param {string} status - New status ('pending', 'delivered', 'attempted', 'failed', 'cancelled')
 * @param {object} additionalData - Additional data to update (photo_url, location, etc.)
 * @returns {Promise<object>} Updated delivery object
 */
export const updateDeliveryStatus = async (orderId, status, additionalData = {}) => {
  try {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'deliveryService.js:453',message:'updateDeliveryStatus called',data:{orderId,status,additionalData,additionalDataKeys:Object.keys(additionalData)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    // First, check if a manifest exists for this order
    const { data: existingManifest, error: checkError } = await supabase
      .from('run_manifests')
      .select('manifest_id')
      .eq('order_id', orderId)
      .maybeSingle();

    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Error checking manifest:', checkError);
      throw checkError;
    }

    let manifest = null;

    // If manifest exists, update it
    if (existingManifest) {
      const manifestUpdateData = {
        delivery_status: status,
        ...(status === 'delivered' && { delivered_at: new Date().toISOString() }),
        ...(additionalData.arrived_at && { arrived_at: additionalData.arrived_at }),
        ...(additionalData.notes && { notes: additionalData.notes }),
      };

      const { data: updatedManifest, error: manifestError } = await supabase
        .from('run_manifests')
        .update(manifestUpdateData)
        .eq('order_id', orderId)
        .select()
        .single();

      if (manifestError) {
        console.error('Error updating run manifest:', manifestError);
        throw manifestError;
      }

      manifest = updatedManifest;
    } else {
      console.log(`⚠️ No manifest found for order ${orderId}, updating orders table directly`);
    }

    // Always update orders table when status is delivered
    if (status === 'delivered') {
      const orderUpdateData = {
        status: 'delivered',
        actual_delivery_time: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...(additionalData.payment_status && { payment_status: additionalData.payment_status }),
        ...(additionalData.payment_method && { payment_method: additionalData.payment_method }),
        ...(additionalData.delivery_rating && { delivery_rating: additionalData.delivery_rating }),
        ...(additionalData.feedback_comment && { feedback_comment: additionalData.feedback_comment }),
      };

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'deliveryService.js:510',message:'About to update orders table',data:{orderId,status,orderUpdateData,orderUpdateDataKeys:Object.keys(orderUpdateData)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion

      // Update without selecting to avoid schema cache issues
      // Do the update first, then fetch separately if needed
      const { error: orderError } = await supabase
        .from('orders')
        .update(orderUpdateData)
        .eq('order_id', orderId);

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'deliveryService.js:518',message:'Orders update result',data:{orderError:orderError?{code:orderError.code,message:orderError.message,details:orderError.details}:null,updateSuccess:!orderError},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion

      // If update succeeded, create a minimal response object
      const updatedOrder = !orderError ? { order_id: orderId, status: 'delivered' } : null;

      if (orderError) {
        console.error('Error updating order:', orderError);
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'deliveryService.js:514',message:'Error updating order - full error details',data:{orderError:{code:orderError.code,message:orderError.message,details:orderError.details,hint:orderError.hint},orderUpdateData,orderId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        // If manifest update succeeded but order update failed, still return manifest
        if (manifest) {
          return manifest;
        }
        throw orderError;
      }

      // Return the updated order if no manifest exists
      if (!manifest) {
        return updatedOrder;
      }
    }

    return manifest || { order_id: orderId, status: status };
  } catch (error) {
    console.error('Error in updateDeliveryStatus:', error);
    throw error;
  }
};

/**
 * Save delivery proof photo
 * @param {string} orderId - Order ID
 * @param {string} photoUrl - URL of the proof photo
 * @param {object} locationData - Location data (latitude, longitude, accuracy)
 * @returns {Promise<object>} Updated delivery object
 */
export const saveDeliveryProof = async (orderId, photoUrl, locationData = {}) => {
  try {
    // Store proof data in run_manifests notes as JSON
    // First, get the current manifest
    const { data: manifest, error: fetchError } = await supabase
      .from('run_manifests')
      .select('manifest_id, notes')
      .eq('order_id', orderId)
      .single();

    if (fetchError) {
      console.error('Error fetching manifest:', fetchError);
      throw fetchError;
    }

    // Parse existing notes or create new object
    let notesData = {};
    if (manifest.notes) {
      try {
        notesData = typeof manifest.notes === 'string' ? JSON.parse(manifest.notes) : manifest.notes;
      } catch (e) {
        // If notes is not JSON, treat it as text
        notesData = { text: manifest.notes };
      }
    }

    // Add proof data to notes
    notesData.proof = {
      photo_url: photoUrl,
      latitude: locationData.latitude || null,
      longitude: locationData.longitude || null,
      accuracy: locationData.accuracy || null,
      captured_at: new Date().toISOString(),
    };

    // Update run_manifests with proof data in notes
    const { data: updatedManifest, error: updateError } = await supabase
      .from('run_manifests')
      .update({
        notes: JSON.stringify(notesData),
        delivered_at: new Date().toISOString(),
      })
      .eq('order_id', orderId)
      .select()
      .single();

    if (updateError) {
      console.error('Error saving delivery proof:', updateError);
      throw updateError;
    }

    // Also update orders table with delivery time
    await supabase
      .from('orders')
      .update({
        actual_delivery_time: new Date().toISOString(),
        status: 'delivered',
        updated_at: new Date().toISOString(),
      })
      .eq('order_id', orderId);

    return updatedManifest;
  } catch (error) {
    console.error('Error in saveDeliveryProof:', error);
    throw error;
  }
};

/**
 * Get delivery statistics for a delivery partner
 * @param {string} deliveryPartnerId - Delivery partner ID
 * @param {string} date - Optional date filter (YYYY-MM-DD)
 * @returns {Promise<object>} Statistics object
 */
export const getDeliveryStatistics = async (deliveryPartnerId, date = null) => {
  try {
    // Get all deliveries for the partner
    const deliveries = await fetchDeliveries(deliveryPartnerId);

    // Filter by date if provided
    let filteredDeliveries = deliveries;
    if (date) {
      const startDate = new Date(`${date}T00:00:00.000Z`);
      const endDate = new Date(`${date}T23:59:59.999Z`);
      filteredDeliveries = deliveries.filter((delivery) => {
        const deliveryDate = new Date(delivery.created_at);
        return deliveryDate >= startDate && deliveryDate <= endDate;
      });
    }

    const stats = {
      total: filteredDeliveries.length,
      completed: filteredDeliveries.filter((d) => d.delivery_status === 'delivered').length,
      pending: filteredDeliveries.filter((d) => d.delivery_status === 'pending').length,
      attempted: filteredDeliveries.filter((d) => d.delivery_status === 'attempted').length,
      failed: filteredDeliveries.filter((d) => d.delivery_status === 'failed').length,
      cancelled: filteredDeliveries.filter((d) => d.delivery_status === 'cancelled').length,
    };

    stats.completionRate = stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;
    stats.inProgress = stats.attempted; // Alias for compatibility

    return stats;
  } catch (error) {
    console.error('Error in getDeliveryStatistics:', error);
    return {
      total: 0,
      completed: 0,
      pending: 0,
      attempted: 0,
      failed: 0,
      cancelled: 0,
      inProgress: 0,
      completionRate: 0,
    };
  }
};

/**
 * Upload photo to Supabase Storage
 * @param {string} fileUri - Local file URI
 * @param {string} deliveryId - Delivery order ID
 * @returns {Promise<string>} Public URL of uploaded photo
 */
export const uploadDeliveryPhoto = async (fileUri, deliveryId) => {
  try {
    // Extract file extension
    const fileExtension = fileUri.split('.').pop();
    const fileName = `${deliveryId}_${Date.now()}.${fileExtension}`;
    const filePath = `delivery-proofs/${fileName}`;

    // Read file as blob
    const response = await fetch(fileUri);
    const blob = await response.blob();

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from('delivery-proofs')
      .upload(filePath, blob, {
        contentType: blob.type,
        upsert: false,
      });

    if (error) {
      console.error('Error uploading photo:', error);
      throw error;
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('delivery-proofs')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  } catch (error) {
    console.error('Error in uploadDeliveryPhoto:', error);
    throw error;
  }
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
  try {
    console.log('🔄 fetchApartmentComplexes: Starting to fetch ALL apartment complexes...');
    
    // PRODUCTION: Fetch ALL apartment complexes - no limit, no filtering except is_active
    const { data, error } = await supabase
      .from('apartment_complexes')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      console.error('❌ fetchApartmentComplexes: Error fetching apartment complexes:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      throw error;
    }

    const complexes = data || [];
    console.log(`✅ fetchApartmentComplexes: Successfully fetched ${complexes.length} apartment complexes`);
    
    // Log all complexes for debugging
    if (complexes.length > 0) {
      console.log('📋 fetchApartmentComplexes: All apartments fetched:');
      complexes.forEach((complex, index) => {
        console.log(`  ${index + 1}. ${complex.name} (${complex.city || 'N/A'}) - complex_id: ${complex.complex_id}, is_active: ${complex.is_active}`);
      });
    } else {
      console.log('⚠️ fetchApartmentComplexes: No apartment complexes found in database');
    }

    return complexes;
  } catch (error) {
    console.error('❌ fetchApartmentComplexes: Exception in fetchApartmentComplexes:', error);
    console.error('Error stack:', error.stack);
    return [];
  }
};

export const deliveryService = {
  fetchDeliveries,
  fetchDeliveriesByStatus,
  updateDeliveryStatus,
  saveDeliveryProof,
  getDeliveryStatistics,
  uploadDeliveryPhoto,
  fetchApartmentComplexes,
};

