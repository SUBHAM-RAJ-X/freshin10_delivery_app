# FreshIn10 Delivery App — Full Documentation

## 1) Overview
FreshIn10 Delivery is a React Native (Expo) app used by **delivery partners** to:
- View today’s deliveries
- Filter deliveries by **time slot** and **apartment complex**
- Mark deliveries as completed via **confirmation → payment method → OTP verification → geotagged proof photo**

The app is currently implemented as a **single-partner demo** (hardcoded `PARTNER_ID` in screens).

---

## 2) Tech Stack
- **Runtime**: React Native + Expo
- **Navigation**: `@react-navigation/native` + native stack
- **Backend**: Supabase (Postgres + Storage)
- **Device Features**:
  - Camera via `expo-image-picker`
  - GPS via `expo-location`
- **State**: local component state + AsyncStorage

---

## 3) Project Structure (high-level)
Key files/folders:
- `App.js`
  - App entry
  - Wraps app in `GestureHandlerRootView`
  - Has an `ErrorBoundary`
  - Uses `NavigationContainer` + `AppNavigator`

- `app/navigation/AppNavigator.js`
  - Stack routes:
    - `Login` (header hidden)
    - `Dashboard` (title: `Today's Deliveries`)
    - `Orders`

- `app/screens/`
  - `LoginScreen.js`
  - `DashboardScreen.js`
  - `OrdersScreen.js`
  - (Other placeholder screens: `DeliveryScreen.js`, `IssueScreen.js`, `LoadingScreen.js`)

- `app/services/`
  - `supabase.js` — Supabase client config + connection test
  - `deliveryService.js` — delivery fetching, status updates, proof uploads
  - `razorpayService.js` — simulated Razorpay payment flow (Expo-managed compatible)
  - `authService.js` — placeholder

- `app/components/`
  - `SlideToConfirm.js` — reusable swipe slider (confirm right / cancel left)

---

## 4) Setup & Installation
### 4.1 Prerequisites
- Node.js (LTS recommended)
- npm
- Expo tooling (installed automatically via `npx expo`)

### 4.2 Install dependencies
```bash
npm install
```

### 4.3 Environment variables
This project uses Expo public env vars (`EXPO_PUBLIC_*`).

Create a `.env` file in the repo root:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Notes:
- Only variables prefixed with `EXPO_PUBLIC_` are exposed to the app.
- Do **not** put Supabase `service_role` keys into the client.

### 4.4 Start the app
```bash
npx expo start
```

Optional shortcuts:
- `npm run android`
- `npm run ios`
- `npm run web`

---

## 5) Supabase Configuration
### 5.1 Client initialization
File: `app/services/supabase.js`
- Reads env vars first
- Uses `createClient(SUPABASE_URL, SUPABASE_ANON_KEY)`
- Includes `testSupabaseConnection()` that queries `apartment_complexes`

### 5.2 Database tables used by the delivery app
Your `schema.sql` contains many tables; the delivery app primarily uses:

#### `apartment_complexes`
- `complex_id` (PK)
- `name`, `city`, `pincode`, `address`, `is_active`

Used for:
- Apartment selection on Dashboard and Orders screens

#### `orders`
Relevant fields used in the app:
- `order_id` (PK)
- `order_number`
- `address_id` (FK → `addresses.address_id`)
- `delivery_partner_id`
- `delivery_date`
- `delivery_slot`
- `status` (e.g. `pending`, `confirmed`, `processing`, `delivered`)

Used for:
- Loading delivery list
- Status update to `delivered`

#### `addresses`
Relevant fields used in the app:
- `address_id` (PK)
- `contact_name`, `contact_phone`
- `building_name`, `tower`, `floor_number`, `room_number`, etc.
- Location: `latitude`, `longitude`

Used for:
- Mapping deliveries into apartment/tower/floor/flat structure
- Filtering by apartment name (via `building_name`)

#### `run_manifests` (if present in DB)
Used by `deliveryService.updateDeliveryStatus()` and `saveDeliveryProof()`.
If a manifest exists for an order, the app updates it.
If not, it falls back to updating `orders` directly.

### 5.3 Storage bucket
Delivery proof photos are uploaded to Supabase Storage:
- Bucket: `delivery-proofs`
- Path style: `delivery-proofs/delivery-proofs/<deliveryId>_<timestamp>.<ext>`

---

## 6) Authentication
### 6.1 Current behavior (demo login)
File: `app/screens/LoginScreen.js`
- Login is a **demo OTP** flow.
- OTP is hardcoded to `123456`.
- On success, navigation resets to `Dashboard`.

### 6.2 Production recommendation
Replace demo OTP flow with:
- Supabase Auth phone login OR
- Your own backend OTP service

Also remove hardcoded `PARTNER_ID` and derive it from authenticated user/session.

---

## 7) Main Screens

## 7.1 Dashboard (`DashboardScreen.js`)
Purpose:
- Shows performance stats for today
- Provides filters:
  - Delivery time slot
  - Apartment complex

Data sources:
- `fetchApartmentComplexes()` → apartment list
- `fetchDeliveries(PARTNER_ID)` → delivery list
- AsyncStorage → completed deliveries list

Filtering:
- Time slot filter via `matchesTimeSlot()`
- Apartment filter:
  - Prefers `complex_id` match if present
  - Falls back to matching `building_name` with selected apartment `name`

Stats computed from filtered deliveries:
- Total
- Completed
- Pending
- On-time % (based on rating presence)

Navigation:
- Tapping stat cards navigates to `Orders` screen and passes:
  - `filterType`
  - `selectedTimeSlot`
  - `selectedApartmentId`
  - `hideTopSummary` (used to hide the top summary block when you opened Orders from Dashboard)

---

## 7.2 Orders (`OrdersScreen.js`)
Purpose:
- Shows deliveries list and completion workflow
- Supports:
  - Apartment selection → Tower → Floor → Flat view (for `total` filter)
  - List view (FlatList) for other filters

Data sources:
- `fetchDeliveries()` via `deliveryService`
- `fetchApartmentComplexes()`
- AsyncStorage:
  - Completed deliveries
  - Proof photo data
  - Missed deliveries

Route params used:
- `filterType` (`total`, `pending`, `completed`, `onTime`)
- `selectedApartmentId`
- `selectedTimeSlot`
- `hideTopSummary` (boolean)

Apartment selection behavior:
- If `selectedApartmentId` is provided, Orders resolves it to a complex object once apartment list loads.

Top summary block:
- The “Total Deliveries / Completed / Remaining” summary is displayed only when:
  - `filterType === 'total'` AND
  - `hideTopSummary === false`

---

## 8) Delivery Completion Workflow (Orders Screen)
High-level steps:
1. **Mark as completed** (opens confirmation modal)
2. **Select payment method** (Cash / UPI)
3. **Verify OTP** (demo OTP generated in-app)
4. **Capture geotagged photo**
   - Requests camera permission
   - Requests location permission
   - Captures photo
   - Saves locally to AsyncStorage
   - Uploads to Supabase storage (if using Supabase)
   - Updates delivery status in DB

Key functions in play:
- `handleMarkCompleted(orderId)`
- `handleConfirmCompletion()`
- Payment selection + `SlideToConfirm`
- `handleVerifyOtp()`
- `handleCapturePhoto(orderId)`
- `updateDeliveryStatus(orderId, 'delivered', ...)`

---

## 9) Local Storage (AsyncStorage)
Used keys:
- `@freshin10_completed_deliveries`
  - Array of completed order IDs
- `@freshin10_delivery_photos`
  - Map: `{ [orderId]: { uri, latitude, longitude, accuracy, timestamp } }`
- `@freshin10_missed_deliveries`
  - Array of order IDs marked missed

Important note:
- The UI “completed” state is derived from AsyncStorage + DB `status`.

---

## 10) Important Constants
Hardcoded values (current app state):
- `PARTNER_ID = 'a3635b2a-3860-4290-a7cf-d6a6d08aee66'`

Time slots:
- `10:00 AM - 12:00 PM`
- `12:00 PM - 02:00 PM`
- `02:00 PM - 04:00 PM`
- `04:00 PM - 06:00 PM`

---

## 11) Troubleshooting

### 11.1 App won’t compile / strange syntax errors
Most common cause: **unfinished git merge**.

Fix:
```bash
git status
# if you see “unmerged paths” resolve them, then:
git add app/screens/DashboardScreen.js app/screens/OrdersScreen.js app/services/deliveryService.js
git commit
```

### 11.2 Supabase `42703` (missing column) errors
Cause:
- App code selecting columns that do not exist in your DB.

Fix:
- Update queries to only select existing columns OR add missing columns in DB.

### 11.3 No deliveries showing
Checklist:
- Verify `.env` is present and Expo has reloaded.
- Confirm `orders.delivery_partner_id` matches your `PARTNER_ID`.
- Ensure `orders.status` includes values that your query includes.
- Ensure `delivery_date` is today if Dashboard filters by today.

### 11.4 Camera / GPS not working
- Ensure permissions granted.
- On emulator, GPS may need a mocked location.

---

## 12) How to Extend (recommended roadmap)
- Replace hardcoded partner ID with authenticated delivery partner user
- Implement real OTP + backend verification
- Add real payment verification (server-side) for Razorpay
- Add robust “on-time” logic based on timestamps instead of ratings

---

## 13) Support Files
There are additional internal docs under `docs/technical/`:
- `docs/technical/data/ADDRESS_DATA_FETCHING_EXPLANATION.md`
- `docs/technical/data/ADDRESS_DATA_STRUCTURE_GUIDE.md`
- `docs/technical/database/DATABASE_CONNECTION_CHECK.md`
- `docs/technical/ui/SLIDER_FIX_EXPLANATION.md`
- `docs/technical/ui/SLIDE_TO_CONFIRM_USAGE.md`
- `docs/technical/troubleshooting/ROOT_CAUSE_ANALYSIS.md`
