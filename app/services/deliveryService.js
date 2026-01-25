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
    
    // First, test basic table access
    console.log('🧪 Testing basic table access...');
    const { data: testRuns, error: testError } = await supabase
      .from('delivery_runs')
      .select('run_id')
      .limit(1);
    
    if (testError) {
      console.error('❌ Cannot access delivery_runs table:', testError);
      console.error('Error code:', testError.code);
      console.error('Error message:', testError.message);
    } else {
      console.log('✅ Can access delivery_runs table, sample:', testRuns);
    }
    
    // First, get delivery runs
    let runsQuery = supabase
      .from('delivery_runs')
      .select('run_id, batch_id, delivery_partner_id, status, created_at')
      .order('created_at', { ascending: false });

    if (deliveryPartnerId) {
      runsQuery = runsQuery.eq('delivery_partner_id', deliveryPartnerId);
    }

    const { data: runs, error: runsError } = await runsQuery;

    if (runsError) {
      console.error('❌ Error fetching delivery runs:', runsError);
      console.error('Error code:', runsError.code);
      console.error('Error message:', runsError.message);
      console.error('Error details:', JSON.stringify(runsError, null, 2));
      throw runsError;
    }

    console.log('📦 Delivery runs found:', runs?.length || 0);
    if (runs && runs.length > 0) {
      console.log('📋 Sample run:', runs[0]);
    }
    
    if (!runs || runs.length === 0) {
      console.log('⚠️ No delivery runs found. Trying to fetch orders directly...');
      
      // Fallback: Try to fetch orders directly if no runs exist
      return await fetchOrdersDirectly(deliveryPartnerId);
    }

    // Get all run IDs
    const runIds = runs.map((run) => run.run_id);
    console.log('🔍 Fetching manifests for run IDs:', runIds);

    // Fetch run manifests with orders and complete address details
    const { data: manifests, error: manifestsError } = await supabase
      .from('run_manifests')
      .select(`
        manifest_id,
        run_id,
        stop_number,
        order_id,
        address_snapshot,
        delivery_status,
        eta,
        arrived_at,
        delivered_at,
        orders:order_id (
          order_id,
          order_number,
          user_id,
          address_id,
          status,
          recipient_name,
          recipient_phone,
          delivery_address,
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
        )
      `)
      .in('run_id', runIds)
      .order('stop_number', { ascending: true });

    if (manifestsError) {
      console.error('❌ Error fetching run manifests:', manifestsError);
      console.error('Error details:', JSON.stringify(manifestsError, null, 2));
      throw manifestsError;
    }

    console.log('📋 Manifests found:', manifests?.length || 0);
    
    // Debug: Log first manifest to see structure
    if (manifests && manifests.length > 0) {
      console.log('🔍 Sample manifest structure:', JSON.stringify(manifests[0], null, 2));
    }

    // Transform the data to match app format
    const deliveries = [];
    
    manifests?.forEach((manifest) => {
      // Handle both array and object formats for orders relationship
      let order = manifest.orders;
      
      // If orders is an array (Supabase sometimes returns relationships as arrays)
      if (Array.isArray(order)) {
        if (order.length === 0) {
          console.log('⚠️ Manifest has empty orders array:', manifest.manifest_id);
          return;
        }
        order = order[0]; // Take first order
      }
      
      if (!order) {
        console.log('⚠️ Manifest has no order:', manifest.manifest_id);
        return;
      }
      
      console.log('📦 Processing order:', order.order_id, 'for manifest:', manifest.manifest_id);

      // Get apartment details from address or address_snapshot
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
      
      const addressSnapshot = manifest.address_snapshot || {};
      
      console.log('📍 Address data:', {
        hasAddress: !!address && Object.keys(address).length > 0,
        hasSnapshot: !!addressSnapshot && Object.keys(addressSnapshot).length > 0,
        buildingName: address.building_name || addressSnapshot.building_name,
        city: address.city || addressSnapshot.city
      });
      
      // Extract apartment details - prefer addresses table, fallback to snapshot
      const apartmentDetails = {
        tower: address.tower || addressSnapshot.tower || null,
        floor: address.floor_number ? parseInt(address.floor_number) : (addressSnapshot.floor_number ? parseInt(addressSnapshot.floor_number) : null),
        flat: address.room_number || addressSnapshot.room_number || addressSnapshot.flat || null,
        wing: address.wing || addressSnapshot.wing || null,
        block: address.block || addressSnapshot.block || null,
        building_name: address.building_name || addressSnapshot.building_name || null,
        building_number: address.building_number || addressSnapshot.building_number || null,
        apartment_type: address.apartment_type || addressSnapshot.apartment_type || null,
        house_no: address.house_no || addressSnapshot.house_no || null,
        area: address.area || addressSnapshot.area || null,
        landmark: address.landmark || addressSnapshot.landmark || null,
      };

      // Get customer name
      const customerName = order.recipient_name || 
                          address.contact_name || 
                          addressSnapshot.contact_name || 
                          addressSnapshot.recipient_name || 
                          'Unknown Customer';

      // Create delivery object with all address details
      const delivery = {
        id: order.order_id,
        order_id: order.order_id,
        order_number: order.order_number,
        run_id: manifest.run_id,
        manifest_id: manifest.manifest_id,
        stop_number: manifest.stop_number,
        customer: customerName,
        customer_name: customerName,
        // Contact information
        contact_phone: address.contact_phone || addressSnapshot.contact_phone || order.recipient_phone || null,
        alternate_phone: address.alternate_phone || addressSnapshot.alternate_phone || null,
        // Apartment details
        tower: apartmentDetails.tower,
        floor: apartmentDetails.floor,
        flat: apartmentDetails.flat,
        wing: apartmentDetails.wing,
        block: apartmentDetails.block,
        building_name: apartmentDetails.building_name,
        building_number: apartmentDetails.building_number,
        apartment_type: apartmentDetails.apartment_type,
        house_no: apartmentDetails.house_no,
        // Address details
        street_address: address.street_address || addressSnapshot.street_address || null,
        area: apartmentDetails.area,
        landmark: apartmentDetails.landmark,
        city: address.city || addressSnapshot.city || null,
        state: address.state || addressSnapshot.state || null,
        pincode: address.pincode || addressSnapshot.pincode || null,
        country: address.country || addressSnapshot.country || 'India',
        // Location coordinates
        latitude: address.latitude || addressSnapshot.latitude || null,
        longitude: address.longitude || addressSnapshot.longitude || null,
        // Address metadata
        address_type: address.address_type || addressSnapshot.address_type || null,
        is_default: address.is_default || false,
        is_verified: address.is_verified || false,
        delivery_instructions: address.delivery_instructions || addressSnapshot.delivery_instructions || null,
        // Status information
        status: manifest.delivery_status || order.status || 'pending',
        delivery_status: manifest.delivery_status || 'pending',
        order_status: order.status || 'pending',
        eta: manifest.eta,
        arrived_at: manifest.arrived_at,
        delivered_at: manifest.delivered_at,
        created_at: order.created_at || manifest.created_at,
        address_snapshot: manifest.address_snapshot,
      };

      deliveries.push(delivery);
    });

    console.log('✅ Successfully transformed deliveries:', deliveries.length);
    return deliveries;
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
        user_id,
        address_id,
        status,
        recipient_name,
        recipient_phone,
        delivery_address,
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
      .in('status', ['pending', 'confirmed', 'processing'])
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
        run_id: null,
        manifest_id: null,
        stop_number: null,
        customer: order.recipient_name || address.contact_name || 'Unknown Customer',
        customer_name: order.recipient_name || address.contact_name || 'Unknown Customer',
        contact_phone: address.contact_phone || order.recipient_phone || null,
        alternate_phone: address.alternate_phone || null,
        tower: address.tower || null,
        floor: address.floor_number ? parseInt(address.floor_number) : null,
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
        status: order.status || 'pending',
        delivery_status: 'pending',
        order_status: order.status || 'pending',
        eta: null,
        arrived_at: null,
        delivered_at: null,
        created_at: order.created_at,
      };
    });

    console.log('✅ Successfully transformed orders to deliveries:', deliveries.length);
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
    // Update run_manifests table (where delivery status is stored)
    const manifestUpdateData = {
      delivery_status: status,
      ...(status === 'delivered' && { delivered_at: new Date().toISOString() }),
      ...(additionalData.arrived_at && { arrived_at: additionalData.arrived_at }),
      ...(additionalData.notes && { notes: additionalData.notes }),
    };

    // Find the manifest by order_id
    const { data: manifest, error: manifestError } = await supabase
      .from('run_manifests')
      .update(manifestUpdateData)
      .eq('order_id', orderId)
      .select()
      .single();

    if (manifestError) {
      console.error('Error updating run manifest:', manifestError);
      throw manifestError;
    }

    // Also update orders table if status is delivered
    if (status === 'delivered') {
      const orderUpdateData = {
        status: 'delivered',
        actual_delivery_time: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...(additionalData.delivery_rating && { delivery_rating: additionalData.delivery_rating }),
        ...(additionalData.feedback_comment && { feedback_comment: additionalData.feedback_comment }),
      };

      const { error: orderError } = await supabase
        .from('orders')
        .update(orderUpdateData)
        .eq('order_id', orderId);

      if (orderError) {
        console.error('Error updating order:', orderError);
        // Don't throw, just log - manifest update succeeded
      }
    }

    return manifest;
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
export const fetchApartmentComplexes = async () => {
  try {
    const { data, error } = await supabase
      .from('apartment_complexes')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching apartment complexes:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in fetchApartmentComplexes:', error);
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

