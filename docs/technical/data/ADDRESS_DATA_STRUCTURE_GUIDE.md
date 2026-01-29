# Address Data Structure Guide - For Database Population

This guide shows **exactly** what address fields are fetched and how to structure your data.

---

## 📋 Tables Involved

### 1. **`addresses` Table** (Primary Source)
### 2. **`run_manifests.address_snapshot`** (JSONB - Fallback)
### 3. **`orders.delivery_address`** (JSONB - Backup)

---

## 🔍 Exact Fields Being Fetched

### **From `addresses` Table (via join)**

```sql
SELECT 
  address_id,
  user_id,
  contact_name,           -- Customer name
  contact_phone,          -- Primary phone
  alternate_phone,        -- Secondary phone
  address_type,           -- 'home', 'work', etc.
  house_no,              -- House number
  street_address,         -- Street/road name
  landmark,               -- Nearby landmark
  area,                   -- Area/locality
  city,                   -- City name
  state,                  -- State name
  pincode,                -- PIN code
  country,                -- Country (default: 'India')
  latitude,               -- GPS latitude
  longitude,              -- GPS longitude
  is_default,             -- Boolean
  is_verified,            -- Boolean
  delivery_instructions,  -- Special delivery notes
  building_name,          -- ⭐ Apartment complex name (e.g., "DLF Westend Heights")
  building_number,        -- Building number
  floor_number,           -- ⭐ Floor number (e.g., 5)
  room_number,            -- ⭐ Flat/apartment number (e.g., "502")
  block,                  -- Block number
  wing,                   -- Wing letter (e.g., "A", "B")
  apartment_type,        -- Type of apartment
  tower                   -- ⭐ Tower name (e.g., "T-10", "A")
FROM addresses
WHERE address_id = order.address_id
```

### **From `run_manifests.address_snapshot` (JSONB)**

Same fields as above, but stored as JSONB:
```json
{
  "contact_name": "Amit Verma",
  "contact_phone": "+91-9876543210",
  "building_name": "DLF Westend Heights",
  "tower": "A",
  "floor_number": 5,
  "room_number": "502",
  "city": "Bengaluru",
  "state": "Karnataka",
  "pincode": "560001"
}
```

### **From `orders.delivery_address` (JSONB - Backup)**

Same structure as `address_snapshot`.

---

## 🎯 Required Fields for Delivery App

### **Minimum Required Fields:**

```javascript
{
  // Customer Info
  contact_name: "Amit Verma",           // OR recipient_name in orders
  contact_phone: "+91-9876543210",      // OR recipient_phone in orders
  
  // Apartment Details (CRITICAL for delivery)
  building_name: "DLF Westend Heights", // ⭐ REQUIRED
  tower: "A",                            // ⭐ REQUIRED (or "T-10", "T-01")
  floor_number: 5,                       // ⭐ REQUIRED (integer)
  room_number: "502",                    // ⭐ REQUIRED (or "flat" field)
  
  // Location
  city: "Bengaluru",                     // ⭐ REQUIRED
  state: "Karnataka",                    // Recommended
  pincode: "560001",                     // Recommended
}
```

---

## 📝 Example Data Structure

### **Example 1: Complete Address Record**

```sql
-- Insert into addresses table
INSERT INTO addresses (
  address_id,
  user_id,
  contact_name,
  contact_phone,
  alternate_phone,
  address_type,
  building_name,        -- "DLF Westend Heights"
  tower,                -- "A"
  floor_number,         -- 5
  room_number,          -- "502"
  wing,                 -- "A" (optional)
  block,                -- NULL or "Block 1"
  apartment_type,       -- "apartment" (optional)
  street_address,       -- "123 Main Street" (optional)
  area,                 -- "Whitefield" (optional)
  landmark,             -- "Near Metro Station" (optional)
  city,                 -- "Bengaluru"
  state,                -- "Karnataka"
  pincode,              -- "560001"
  country,              -- "India"
  latitude,             -- 12.9716 (optional)
  longitude,            -- 77.5946 (optional)
  delivery_instructions, -- "Ring doorbell twice" (optional)
  is_default,           -- true
  is_verified,          -- true
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  'user-uuid-here',
  'Amit Verma',
  '+91-9876543210',
  '+91-9876543211',
  'home',
  'DLF Westend Heights',  -- ⭐ Building name
  'A',                     -- ⭐ Tower
  5,                       -- ⭐ Floor
  '502',                   -- ⭐ Flat number
  'A',                     -- Wing (optional)
  NULL,                    -- Block (optional)
  'apartment',             -- Apartment type (optional)
  '123 Main Street',       -- Street (optional)
  'Whitefield',            -- Area (optional)
  'Near Metro Station',      -- Landmark (optional)
  'Bengaluru',             -- ⭐ City
  'Karnataka',             -- State
  '560001',                -- PIN code
  'India',                 -- Country
  12.9716,                 -- Latitude (optional)
  77.5946,                 -- Longitude (optional)
  'Ring doorbell twice',    -- Instructions (optional)
  true,                    -- Is default
  true,                    -- Is verified
  NOW(),
  NOW()
);
```

### **Example 2: Address Snapshot (JSONB) in run_manifests**

```sql
-- When creating run_manifests, include address_snapshot
INSERT INTO run_manifests (
  manifest_id,
  run_id,
  order_id,
  stop_number,
  address_snapshot,  -- ⭐ JSONB field
  delivery_status,
  created_at
) VALUES (
  gen_random_uuid(),
  'run-uuid-here',
  'order-uuid-here',
  1,
  '{
    "contact_name": "Amit Verma",
    "contact_phone": "+91-9876543210",
    "alternate_phone": "+91-9876543211",
    "building_name": "DLF Westend Heights",
    "tower": "A",
    "floor_number": 5,
    "room_number": "502",
    "wing": "A",
    "street_address": "123 Main Street",
    "area": "Whitefield",
    "landmark": "Near Metro Station",
    "city": "Bengaluru",
    "state": "Karnataka",
    "pincode": "560001",
    "country": "India",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "delivery_instructions": "Ring doorbell twice"
  }'::jsonb,
  'pending',
  NOW()
);
```

### **Example 3: Delivery Address (JSONB) in orders**

```sql
-- When creating orders, include delivery_address
INSERT INTO orders (
  order_id,
  order_number,
  user_id,
  address_id,           -- ⭐ Foreign key to addresses table
  recipient_name,      -- ⭐ Fallback for contact_name
  recipient_phone,     -- ⭐ Fallback for contact_phone
  delivery_address,    -- ⭐ JSONB backup (optional)
  delivery_slot,
  delivery_date,
  status,
  created_at
) VALUES (
  gen_random_uuid(),
  'ORD-1767684788965-7S042KOV9',
  'user-uuid-here',
  'address-uuid-here',  -- ⭐ Link to addresses table
  'Amit Verma',         -- ⭐ Fallback name
  '+91-9876543210',     -- ⭐ Fallback phone
  '{
    "building_name": "DLF Westend Heights",
    "tower": "A",
    "floor_number": 5,
    "room_number": "502",
    "city": "Bengaluru"
  }'::jsonb,            -- ⭐ Backup JSONB (optional)
  'Morning 8-12',
  '2024-01-15',
  'pending',
  NOW()
);
```

---

## 🔗 How Tables Connect

```
orders
  ├── address_id → addresses.address_id (JOIN)
  ├── recipient_name (fallback for contact_name)
  ├── recipient_phone (fallback for contact_phone)
  └── delivery_address (JSONB backup)

run_manifests
  ├── order_id → orders.order_id (JOIN)
  └── address_snapshot (JSONB - snapshot at order time)

addresses
  └── address_id (primary key, referenced by orders)
```

---

## ⚠️ Critical Fields for Delivery App

These fields are **displayed in the app** and **used for filtering**:

### **1. Building/Apartment Complex**
- `building_name` - e.g., "DLF Westend Heights", "Prestige Song of the South"
- Used for: Apartment complex selection, filtering

### **2. Apartment Details**
- `tower` - e.g., "A", "B", "T-10", "T-01"
- `floor_number` - e.g., 5, 8, 1 (integer)
- `room_number` - e.g., "502", "301", "111" (string)
- `wing` - e.g., "A", "B" (optional)
- `block` - e.g., "Block 1" (optional)

### **3. Customer Info**
- `contact_name` OR `recipient_name` - Customer name
- `contact_phone` OR `recipient_phone` - Phone number

### **4. Location**
- `city` - e.g., "Bengaluru"
- `state` - e.g., "Karnataka"
- `pincode` - e.g., "560001"

---

## 📊 Data Format Examples

### **Example Delivery Data (as seen in app)**

```javascript
{
  id: "order-uuid",
  order_id: "order-uuid",
  order_number: "ORD-1767684788965-7S042KOV9",
  customer: "Amit Verma",              // From contact_name or recipient_name
  customer_name: "Amit Verma",
  building_name: "DLF Westend Heights", // ⭐ Displayed in app
  tower: "A",                            // ⭐ Displayed in app
  floor: 5,                              // ⭐ Displayed in app (from floor_number)
  flat: "502",                           // ⭐ Displayed in app (from room_number)
  wing: "A",                             // Optional
  block: null,                           // Optional
  city: "Bengaluru",
  state: "Karnataka",
  pincode: "560001",
  contact_phone: "+91-9876543210",
  alternate_phone: "+91-9876543211",
  street_address: "123 Main Street",
  area: "Whitefield",
  landmark: "Near Metro Station",
  latitude: 12.9716,
  longitude: 77.5946,
  delivery_instructions: "Ring doorbell twice"
}
```

---

## ✅ Checklist for Creating Address Data

When creating addresses in your database, ensure:

- [ ] `building_name` is populated (required for apartment selection)
- [ ] `tower` is populated (required for delivery)
- [ ] `floor_number` is an integer (required for delivery)
- [ ] `room_number` or `flat` is populated (required for delivery)
- [ ] `city` is populated (required for location)
- [ ] `contact_name` OR `recipient_name` in orders is populated
- [ ] `contact_phone` OR `recipient_phone` in orders is populated
- [ ] `address_id` in orders table links to correct address
- [ ] `address_snapshot` in run_manifests contains same data (optional but recommended)

---

## 🎯 Quick Reference: Field Mapping

| App Display | Database Field | Source Priority |
|------------|----------------|----------------|
| Customer Name | `customer` | `recipient_name` → `contact_name` → `address_snapshot.contact_name` |
| Building | `building_name` | `addresses.building_name` → `address_snapshot.building_name` |
| Tower | `tower` | `addresses.tower` → `address_snapshot.tower` |
| Floor | `floor` | `addresses.floor_number` → `address_snapshot.floor_number` |
| Flat | `flat` | `addresses.room_number` → `address_snapshot.room_number` |
| Phone | `contact_phone` | `addresses.contact_phone` → `address_snapshot.contact_phone` → `recipient_phone` |
| City | `city` | `addresses.city` → `address_snapshot.city` |

---

## 💡 Tips

1. **Always populate `addresses` table** - This is the primary source
2. **Link `orders.address_id`** - Ensures proper join works
3. **Include `address_snapshot` in run_manifests** - Provides backup if address changes
4. **Use consistent building names** - "DLF Westend Heights" not "DLF Westend" or "DLF Westend Heights, Bangalore"
5. **Tower format** - Use consistent format: "A", "B", "T-10", "T-01" (not "Tower A" or "Tower-10")
6. **Floor as integer** - Store `floor_number` as integer (5, not "5" or "Fifth")
7. **Flat as string** - Store `room_number` as string ("502", not 502)

---

## 🔍 Testing Your Data

After creating addresses, verify:

```sql
-- Check if addresses are linked correctly
SELECT 
  o.order_id,
  o.order_number,
  o.recipient_name,
  a.building_name,
  a.tower,
  a.floor_number,
  a.room_number,
  a.city
FROM orders o
LEFT JOIN addresses a ON o.address_id = a.address_id
WHERE o.status IN ('pending', 'confirmed', 'processing')
LIMIT 10;
```

This should return orders with complete address data.

---

## Summary

**To create address data correctly:**

1. **Populate `addresses` table** with:
   - `building_name` (required)
   - `tower` (required)
   - `floor_number` (required, integer)
   - `room_number` (required, string)
   - `city` (required)
   - `contact_name`, `contact_phone` (required)

2. **Link `orders.address_id`** to the correct address

3. **Optionally include `address_snapshot`** in `run_manifests` for backup

4. **Use consistent naming** for building names and tower formats

The app will automatically fetch and merge data from all sources using the priority system!
