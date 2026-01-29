# How Address Data is Fetched from Database

## Overview
The app uses a **two-tier approach** with fallback mechanisms to fetch address data:
1. **Primary Method**: Fetch from `run_manifests` → `orders` → `addresses` (with joins)
2. **Fallback Method**: Fetch directly from `orders` → `addresses` (if no runs exist)
3. **Snapshot Fallback**: Use `address_snapshot` JSONB field if `addresses` relationship is missing

---

## Database Structure & Relationships

```
delivery_runs (run_id)
    ↓ (1:many)
run_manifests (manifest_id, order_id, address_snapshot)
    ↓ (many:1)
orders (order_id, address_id, delivery_address)
    ↓ (many:1)
addresses (address_id, building_name, tower, floor_number, room_number, ...)
```

### Key Tables:
- **`run_manifests`**: Contains `address_snapshot` (JSONB) - snapshot of address at time of order
- **`orders`**: Contains `address_id` (FK) and `delivery_address` (JSONB)
- **`addresses`**: Full address table with all apartment details

---

## Step-by-Step Data Fetching Process

### **Step 1: Check for Delivery Runs**
```javascript
// File: app/services/deliveryService.js (lines 31-60)

// Query delivery_runs table
const { data: runs } = await supabase
  .from('delivery_runs')
  .select('run_id, batch_id, delivery_partner_id, status')
  .order('created_at', { ascending: false });

// If no runs exist → Fallback to fetchOrdersDirectly()
if (!runs || runs.length === 0) {
  return await fetchOrdersDirectly(deliveryPartnerId);
}
```

### **Step 2: Fetch Run Manifests with Nested Joins**
```javascript
// File: app/services/deliveryService.js (lines 67-126)

const { data: manifests } = await supabase
  .from('run_manifests')
  .select(`
    manifest_id,
    run_id,
    stop_number,
    order_id,
    address_snapshot,        // ← JSONB snapshot (fallback)
    delivery_status,
    eta,
    orders:order_id (          // ← Join to orders table
      order_id,
      order_number,
      address_id,
      recipient_name,
      recipient_phone,
      delivery_address,       // ← JSONB field (another fallback)
      addresses:address_id (   // ← Join to addresses table
        address_id,
        building_name,
        tower,
        floor_number,
        room_number,
        wing,
        block,
        city,
        state,
        contact_phone,
        // ... all address fields
      )
    )
  `)
  .in('run_id', runIds)
  .order('stop_number', { ascending: true });
```

**What this query does:**
- Fetches `run_manifests` for all delivery runs
- **Joins** to `orders` table via `order_id`
- **Joins** to `addresses` table via `address_id` (nested join)
- Also gets `address_snapshot` from `run_manifests` (JSONB backup)

### **Step 3: Extract Address Data with Priority System**
```javascript
// File: app/services/deliveryService.js (lines 164-200)

// Priority 1: addresses table (via join)
let address = order.addresses || {};

// Priority 2: address_snapshot from run_manifests (JSONB)
const addressSnapshot = manifest.address_snapshot || {};

// Priority 3: delivery_address from orders (JSONB)
const deliveryAddress = order.delivery_address || {};

// Extract apartment details with fallback chain
const apartmentDetails = {
  tower: address.tower || addressSnapshot.tower || null,
  floor: address.floor_number || addressSnapshot.floor_number || null,
  flat: address.room_number || addressSnapshot.room_number || null,
  building_name: address.building_name || addressSnapshot.building_name || null,
  // ... more fields
};
```

**Priority Order:**
1. **`addresses` table** (via join) - Most reliable, always up-to-date
2. **`address_snapshot`** (from `run_manifests`) - Snapshot at order time
3. **`delivery_address`** (from `orders`) - JSONB backup field

### **Step 4: Build Final Delivery Object**
```javascript
// File: app/services/deliveryService.js (lines 210-260)

const delivery = {
  // Order info
  order_id: order.order_id,
  order_number: order.order_number,
  
  // Customer info (with fallbacks)
  customer: order.recipient_name || 
            address.contact_name || 
            addressSnapshot.contact_name || 
            'Unknown Customer',
  
  // Apartment details (merged from all sources)
  tower: apartmentDetails.tower,
  floor: apartmentDetails.floor,
  flat: apartmentDetails.flat,
  building_name: apartmentDetails.building_name,
  
  // Address details (with fallbacks)
  street_address: address.street_address || addressSnapshot.street_address || null,
  city: address.city || addressSnapshot.city || null,
  state: address.state || addressSnapshot.state || null,
  pincode: address.pincode || addressSnapshot.pincode || null,
  
  // Contact info (with fallbacks)
  contact_phone: address.contact_phone || 
                 addressSnapshot.contact_phone || 
                 order.recipient_phone || null,
  
  // Coordinates
  latitude: address.latitude || addressSnapshot.latitude || null,
  longitude: address.longitude || addressSnapshot.longitude || null,
  
  // Keep snapshot for reference
  address_snapshot: manifest.address_snapshot,
};
```

---

## Fallback Method: Direct Orders Fetch

**When triggered:** If no `delivery_runs` exist in database

```javascript
// File: app/services/deliveryService.js (lines 281-420)

const fetchOrdersDirectly = async (deliveryPartnerId) => {
  // Query orders directly
  const { data: orders } = await supabase
    .from('orders')
    .select(`
      order_id,
      order_number,
      address_id,
      recipient_name,
      delivery_address,      // ← JSONB fallback
      addresses:address_id (   // ← Join to addresses
        // ... all address fields
      )
    `)
    .in('status', ['pending', 'confirmed', 'processing'])
    .order('created_at', { ascending: false });
  
  // Transform to delivery format (same priority system)
  return orders.map(order => {
    let address = order.addresses || {};
    const deliveryAddress = order.delivery_address || {};
    
    // Use same fallback logic
    return {
      // ... delivery object
    };
  });
};
```

---

## Address Data Sources Summary

| Source | Table | Type | When Used | Reliability |
|-------|-------|------|-----------|-------------|
| **Primary** | `addresses` | Relational (join) | Always (if join succeeds) | ⭐⭐⭐⭐⭐ Highest |
| **Snapshot** | `run_manifests.address_snapshot` | JSONB | When `addresses` join fails | ⭐⭐⭐⭐ Good (snapshot at order time) |
| **Backup** | `orders.delivery_address` | JSONB | When both above fail | ⭐⭐⭐ Fair (may be outdated) |

---

## Key Features

### 1. **Nested Joins**
- Uses Supabase's nested join syntax: `orders:order_id (addresses:address_id (...))`
- Fetches related data in a single query (efficient)

### 2. **Multiple Fallbacks**
- If `addresses` join fails → use `address_snapshot`
- If `address_snapshot` is empty → use `delivery_address`
- Ensures data is always available

### 3. **Array Handling**
- Supabase sometimes returns relationships as arrays
- Code handles both `address` (object) and `addresses[0]` (array) formats

### 4. **Data Merging**
- Combines data from all sources with priority
- Uses `||` operator for fallback chain: `address.field || snapshot.field || null`

---

## Example Query Flow

```
1. Query: delivery_runs
   ↓
2. Get run_ids: [uuid1, uuid2, uuid3]
   ↓
3. Query: run_manifests WHERE run_id IN (run_ids)
   ↓
4. Join: orders WHERE order_id = manifest.order_id
   ↓
5. Join: addresses WHERE address_id = order.address_id
   ↓
6. Extract: Merge address + address_snapshot + delivery_address
   ↓
7. Return: Array of delivery objects with complete address data
```

---

## Console Logging

The code includes extensive logging to debug address fetching:
- `📍 Address data:` - Shows which sources have data
- `⚠️ Order has empty addresses array` - Warns when join fails
- `🔍 Sample manifest structure` - Shows raw data structure

Check your Metro bundler console to see these logs when fetching deliveries.

---

## Summary

**Address data is fetched through:**
1. **Primary path**: `run_manifests` → `orders` → `addresses` (nested joins)
2. **Fallback path**: Direct `orders` query if no runs exist
3. **Snapshot backup**: `address_snapshot` JSONB field in `run_manifests`
4. **Final backup**: `delivery_address` JSONB field in `orders`

**The system ensures address data is always available** by using multiple sources with a priority-based fallback chain.
