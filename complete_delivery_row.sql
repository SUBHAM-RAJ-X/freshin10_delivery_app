-- Complete Delivery Row - Paste this in Supabase SQL Editor
-- This creates: 1 User + 1 Address + 1 Order (all linked correctly)

-- Step 1: Create User
INSERT INTO users (
  user_id,
  email,
  phone,
  full_name,
  role,
  is_active,
  created_at,
  updated_at
) VALUES (
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid,
  'test.delivery@example.com',
  '+91-9876543210',
  'Test Customer',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- Step 2: Create Address (linked to user)
INSERT INTO addresses (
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
) VALUES (
  gen_random_uuid(),
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid,
  'Test Customer',
  '+91-9876543210',
  NULL,
  'home',
  '123',
  '123 Main Street',
  'Near Metro Station',
  'Whitefield',
  'Bengaluru',
  'Karnataka',
  '560001',
  'India',
  12.9716,
  77.5946,
  true,
  true,
  'Ring doorbell twice',
  'Prestige Song of the South',
  'Tower 1',
  '5',
  '502',
  NULL,
  'A',
  'apartment',
  'T-10',
  NOW(),
  NOW()
) RETURNING address_id;

-- Step 3: Create Order (linked to address and user)
-- CRITICAL: status must be 'pending', 'confirmed', or 'processing' to be fetched
-- delivery_date should be today or future
INSERT INTO orders (
  order_id,
  order_number,
  user_id,
  address_id,
  status,
  recipient_name,
  recipient_phone,
  delivery_address,
  delivery_slot,
  delivery_date,
  estimated_delivery_time,
  subtotal,
  tax_amount,
  delivery_fee,
  discount_amount,
  total_amount,
  delivery_day,
  created_at,
  updated_at
) 
SELECT 
  gen_random_uuid(),
  'ORD-TEST-' || TO_CHAR(NOW(), 'YYYYMMDDHH24MISS'),
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid,
  address_id,
  'pending',  -- MUST be: 'pending', 'confirmed', or 'processing'
  'Test Customer',
  '+91-9876543210',
  '{"building_name": "Prestige Song of the South", "tower": "T-10", "floor_number": "5", "room_number": "502", "city": "Bengaluru"}'::jsonb,
  'Morning 8-12',  -- Will show in 10:00-12:00 time slot
  CURRENT_DATE,  -- TODAY (or future date)
  CURRENT_DATE::timestamp + INTERVAL '10 hours 30 minutes',  -- 10:30 AM today
  500.00,
  50.00,
  30.00,
  0.00,
  580.00,
  CASE 
    WHEN EXTRACT(DOW FROM CURRENT_DATE) = 0 THEN 'Sunday'
    WHEN EXTRACT(DOW FROM CURRENT_DATE) = 6 THEN 'Saturday'
    ELSE 'Saturday'  -- Default to Saturday
  END,
  NOW(),
  NOW()
FROM addresses
WHERE user_id = 'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid
  AND building_name = 'Prestige Song of the South'
LIMIT 1;

-- Verify the data (check if it will be fetched by app)
SELECT 
  o.order_id,
  o.order_number,
  o.status,
  o.delivery_date,
  o.estimated_delivery_time,
  o.delivery_slot,
  a.building_name,
  a.tower,
  a.floor_number,
  a.room_number,
  a.city,
  u.full_name as customer_name,
  CASE 
    WHEN o.status IN ('pending', 'confirmed', 'processing') THEN '✅ WILL BE FETCHED'
    ELSE '❌ Status not in fetch list'
  END as fetch_status,
  CASE 
    WHEN o.address_id IS NOT NULL AND a.address_id IS NOT NULL THEN '✅ Address linked'
    ELSE '❌ Address NOT linked'
  END as address_link_status
FROM orders o
LEFT JOIN addresses a ON o.address_id = a.address_id
JOIN users u ON o.user_id = u.user_id
WHERE u.user_id = 'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid;
