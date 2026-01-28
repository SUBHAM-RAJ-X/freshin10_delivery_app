-- Sample Address Data for Delivery App
-- Paste this SQL into Supabase SQL Editor and run it
-- This creates 5 sample users first, then 5 sample address records

-- ============================================
-- STEP 1: Create Sample Users
-- ============================================

-- Sample User 1: Amit Verma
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
  'amit.verma@example.com',
  '+91-9876543210',
  'Amit Verma',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- Sample User 2: Priya Sharma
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c2'::uuid,
  'priya.sharma@example.com',
  '+91-9876543220',
  'Priya Sharma',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- Sample User 3: Rajesh Kumar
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c3'::uuid,
  'rajesh.kumar@example.com',
  '+91-9876543230',
  'Rajesh Kumar',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- Sample User 4: S Balaji Rao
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c4'::uuid,
  'balaji.rao@example.com',
  '+91-9876543240',
  'S Balaji Rao',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- Sample User 5: Anjali Patel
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c5'::uuid,
  'anjali.patel@example.com',
  '+91-9876543250',
  'Anjali Patel',
  'user',
  true,
  NOW(),
  NOW()
) ON CONFLICT (user_id) DO NOTHING;

-- ============================================
-- STEP 2: Create Sample Addresses
-- ============================================

-- Sample Address 1: DLF Westend Heights - Amit Verma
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid, -- User: Amit Verma
  'Amit Verma',
  '+91-9876543210',
  '+91-9876543211',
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
  'DLF Westend Heights',
  'Building 1',
  '5',
  '502',
  NULL,
  'A',
  'apartment',
  'A',
  NOW(),
  NOW()
);

-- Sample Address 2: DLF Westend Heights - Priya Sharma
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c2'::uuid, -- User: Priya Sharma
  'Priya Sharma',
  '+91-9876543220',
  '+91-9876543221',
  'home',
  '456',
  '456 Park Avenue',
  'Opposite Shopping Mall',
  'Whitefield',
  'Bengaluru',
  'Karnataka',
  '560001',
  'India',
  12.9720,
  77.5950,
  true,
  true,
  'Call before delivery',
  'DLF Westend Heights',
  'Building 2',
  '3',
  '301',
  NULL,
  'B',
  'apartment',
  'A',
  NOW(),
  NOW()
);

-- Sample Address 3: Prestige Song of the South - Rajesh Kumar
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c3'::uuid, -- User: Rajesh Kumar
  'Rajesh Kumar',
  '+91-9876543230',
  NULL,
  'home',
  '789',
  '789 South Main Road',
  'Near Bus Stop',
  'Koramangala',
  'Bengaluru',
  'Karnataka',
  '560095',
  'India',
  12.9352,
  77.6245,
  true,
  true,
  'Leave at door if no response',
  'Prestige Song of the South',
  'Tower 1',
  '2',
  '201',
  'Block A',
  NULL,
  'apartment',
  'T-10',
  NOW(),
  NOW()
);

-- Sample Address 4: Prestige Song of the South - S Balaji Rao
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c4'::uuid, -- User: S Balaji Rao
  'S Balaji Rao',
  '+91-9876543240',
  '+91-9876543241',
  'home',
  '321',
  '321 North Street',
  'Near School',
  'Koramangala',
  'Bengaluru',
  'Karnataka',
  '560095',
  'India',
  12.9360,
  77.6250,
  true,
  true,
  'Hand over to security if not available',
  'Prestige Song of the South',
  'Tower 2',
  '1',
  '111',
  'Block B',
  NULL,
  'apartment',
  'T-01',
  NOW(),
  NOW()
);

-- Sample Address 5: DLF Westend Heights - Anjali Patel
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
  'a12c31e9-1043-4b39-b1d7-a92588ff66c5'::uuid, -- User: Anjali Patel
  'Anjali Patel',
  '+91-9876543250',
  NULL,
  'home',
  '654',
  '654 Garden Street',
  'Near Park',
  'Whitefield',
  'Bengaluru',
  'Karnataka',
  '560001',
  'India',
  12.9700,
  77.5930,
  true,
  true,
  'Ring once and wait',
  'DLF Westend Heights',
  'Building 3',
  '8',
  '801',
  NULL,
  'C',
  'apartment',
  'B',
  NOW(),
  NOW()
);

-- ============================================
-- STEP 3: Verify the inserted data
-- ============================================

-- Verify Users
SELECT 
  user_id,
  email,
  full_name,
  phone,
  role,
  is_active
FROM users
WHERE user_id IN (
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c2'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c3'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c4'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c5'::uuid
)
ORDER BY created_at DESC;

-- Verify Addresses
SELECT 
  address_id,
  user_id,
  contact_name,
  building_name,
  tower,
  floor_number,
  room_number,
  city,
  contact_phone
FROM addresses
WHERE user_id IN (
  'a12c31e9-1043-4b39-b1d7-a92588ff66c1'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c2'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c3'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c4'::uuid,
  'a12c31e9-1043-4b39-b1d7-a92588ff66c5'::uuid
)
ORDER BY created_at DESC;
