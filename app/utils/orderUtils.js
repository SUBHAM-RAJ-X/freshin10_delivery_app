// File: app/utils/orderUtils.js

// --- 1. Address Helpers ---

export const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

export const getOrderAddress = (order) => {
  if (!order) return null;
  
  // 1. Try "addresses" (Joined table data)
  const normalized = normalizeAddress(order.addresses);
  if (normalized) return normalized;
  
  // 2. Try "delivery_address" (JSONB column)
  if (order.delivery_address) return order.delivery_address;
  
  // 3. Try "address" (Legacy field)
  if (order.address) return order.address;
  
  return null;
};

// ✅ FIX: Robust Address Formatter
// Checks BOTH the top-level item AND the nested address object
export const formatAddress = (item) => {
  if (!item) return 'Address unavailable';

  // 1. Get the nested address object (if it exists)
  const addr = getOrderAddress(item) || {};

  // 2. Extract values (Prioritize nested address, fallback to top-level item)
  const tower = addr.tower || item.tower || 'N/A';
  
  // Handle floor (could be 0, so check for null/undefined specifically)
  const floorRaw = addr.floor_number ?? item.floor;
  const floor = floorRaw != null ? floorRaw : null;

  // Handle flat/house number
  const flat = addr.house_no || addr.room_number || addr.flat_no || item.flat;

  const block = addr.block || item.block;
  const wing = addr.wing || item.wing;
  const street = addr.street_address || item.street_address;
  const city = addr.city || item.city;

  // 3. Build the string
  const parts = [];
  
  if (tower && tower !== 'N/A') parts.push(`Tower ${tower}`);
  if (floor != null) parts.push(`Floor ${floor}`);
  if (flat && flat !== 'N/A') parts.push(`Flat ${flat}`);
  if (block) parts.push(`Block ${block}`);
  if (wing) parts.push(`${wing} Wing`);

  // Fallback: If we have no specific apartment details, show street/city
  if (parts.length === 0) {
    if (street) parts.push(street);
    if (city) parts.push(city);
  }

  return parts.length > 0 ? parts.join(', ') : 'Address details unavailable';
};

export const getFlatNumber = (address) => {
  if (!address) return null;
  const v = address?.house_no ?? address?.room_number ?? address?.flat_no ?? null;
  if (v == null) return null;
  return String(v).trim();
};

// --- 2. Matching Logic ---

export const matchesApartmentComplex = (delivery, apartment) => {
  if (!apartment || !delivery) return false;

  // ✅ Priority 1: ID Match (Most Accurate)
  // Check top-level OR nested address for complex_id
  const deliveryComplexId = delivery.complex_id || getOrderAddress(delivery)?.complex_id;
  
  if (deliveryComplexId && apartment.complex_id) {
    return String(deliveryComplexId) === String(apartment.complex_id);
  }
  
  // 📉 Priority 2: Name Match (Fallback)
  const buildingName = (delivery.building_name || getOrderAddress(delivery)?.building_name || '').toLowerCase().trim();
  const apartmentName = (apartment.name || '').toLowerCase().trim();
  
  if (!buildingName || !apartmentName) return false;
  if (buildingName === apartmentName) return true;
  if (apartmentName.length >= 3 && buildingName.includes(apartmentName)) return true;
  if (buildingName.length >= 3 && apartmentName.includes(buildingName)) return true;
  
  return false;
};

// --- 3. Grouping Helpers ---

export const getUniqueTowers = (deliveries) => {
  if (!Array.isArray(deliveries)) return [];

  const towers = new Set();
  
  deliveries.forEach(d => {
    if (!d) return;
    // Check both locations
    const addr = getOrderAddress(d);
    const tower = d.tower || addr?.tower;
    
    if (tower != null && tower !== '' && tower !== 'N/A') {
      towers.add(String(tower));
    }
  });

  return Array.from(towers).sort((a, b) => 
    String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
  );
};

export const getFloorsForTower = (deliveries, tower) => {
  if (!Array.isArray(deliveries)) return [];

  const floors = new Set();
  
  deliveries.forEach(d => {
    if (!d) return;
    const addr = getOrderAddress(d);
    
    const dTower = String(d.tower || addr?.tower || '');
    const dFloor = d.floor ?? addr?.floor_number;

    if (dTower === String(tower) && dFloor != null) {
      floors.add(dFloor);
    }
  });

  return Array.from(floors).sort((a, b) => b - a);
};

export const getFlatsForFloor = (deliveries, tower, floor) => {
  if (!Array.isArray(deliveries)) return [];

  return deliveries
    .filter((d) => {
      if (!d) return false;
      const addr = getOrderAddress(d);
      const dTower = String(d.tower || addr?.tower || '');
      const dFloor = d.floor ?? addr?.floor_number;
      
      return dTower === String(tower) && String(dFloor) === String(floor);
    })
    .sort((a, b) => {
      const addrA = getOrderAddress(a);
      const addrB = getOrderAddress(b);
      const flatA = String(a.flat || addrA?.house_no || addrA?.flat_no || '');
      const flatB = String(b.flat || addrB?.house_no || addrB?.flat_no || '');
      return flatA.localeCompare(flatB, undefined, { numeric: true });
    });
};

// --- 4. Other Helpers ---

export const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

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