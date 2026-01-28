# How to Verify Database Connection

## Current Connection Status

Your Expo app **IS configured** to connect to Supabase, but let's verify it's actually working.

## Connection Configuration

### ✅ What's Set Up:

1. **Supabase Client** (`app/services/supabase.js`):
   - URL: `https://zaoquvwpktqthafvhnwu.supabase.co`
   - Anon Key: Configured (with fallback values)
   - Connection test function available

2. **Environment Variables** (`.env` file):
   - Should contain: `EXPO_PUBLIC_SUPABASE_URL`
   - Should contain: `EXPO_PUBLIC_SUPABASE_ANON_KEY`

3. **App Config** (`app.config.js`):
   - Loads environment variables via `dotenv`
   - Passes to Expo via `extra` config

## How to Verify Connection

### Method 1: Check Console Logs

1. **Start your Expo app:**
   ```bash
   npx expo start --clear
   ```

2. **Open the app** and navigate to Dashboard or Orders screen

3. **Check Metro Bundler console** for these messages:
   - `🔌 Testing Supabase connection...`
   - `✅ Supabase connection successful` (if connected)
   - `❌ Supabase connection test failed` (if not connected)

### Method 2: Check Network Tab

1. Open Expo DevTools (shake device or press `j` in terminal)
2. Check Network tab for requests to `zaoquvwpktqthafvhnwu.supabase.co`
3. Look for successful (200) or failed (4xx/5xx) responses

### Method 3: Add Test Button (Temporary)

Add this to your DashboardScreen temporarily:

```javascript
// Add to DashboardScreen.js
import { testSupabaseConnection } from '../services/supabase';

// Add button in render:
<TouchableOpacity
  style={{ padding: 20, backgroundColor: '#007AFF', margin: 10 }}
  onPress={async () => {
    const result = await testSupabaseConnection();
    Alert.alert(
      result.connected ? '✅ Connected' : '❌ Not Connected',
      result.connected 
        ? 'Database connection is working!'
        : `Error: ${result.error?.message || 'Unknown error'}`
    );
  }}
>
  <Text style={{ color: 'white' }}>Test Database Connection</Text>
</TouchableOpacity>
```

### Method 4: Check Data Loading

1. **Navigate to Orders screen**
2. **Check console logs** for:
   - `🔄 Starting fetchDeliveries...`
   - `📦 Delivery runs found: X` or `⚠️ No delivery runs found`
   - `📋 Manifests found: X`
   - `✅ Using Supabase data` or `⚠️ No deliveries found, using demo data`

## Common Issues

### Issue 1: Using Demo Data

**Symptom:** App shows demo data instead of database data

**Check:**
- Console shows: `⚠️ No deliveries found, using demo data`
- This means connection works, but database is empty

**Solution:** 
- Add data to your database (use the SQL file we created)
- Verify data exists in Supabase dashboard

### Issue 2: Connection Failed

**Symptom:** Console shows `❌ Supabase connection test failed`

**Possible Causes:**
1. **Wrong URL/Key:**
   - Check `.env` file has correct values
   - Verify in Supabase Dashboard → Settings → API

2. **Network Issue:**
   - Check internet connection
   - Check if Supabase project is active

3. **RLS (Row Level Security) Policy:**
   - Check Supabase Dashboard → Authentication → Policies
   - Ensure `apartment_complexes` table has read access

### Issue 3: Environment Variables Not Loading

**Symptom:** App uses fallback values but connection fails

**Check:**
1. `.env` file exists in project root
2. File contains:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://zaoquvwpktqthafvhnwu.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_key_here
   ```
3. Restart Expo server after creating `.env`:
   ```bash
   npx expo start --clear
   ```

## Quick Test Query

Run this in Supabase SQL Editor to verify your data:

```sql
-- Test 1: Check if addresses exist
SELECT COUNT(*) as address_count FROM addresses;

-- Test 2: Check if users exist
SELECT COUNT(*) as user_count FROM users;

-- Test 3: Check if orders exist
SELECT COUNT(*) as order_count FROM orders;

-- Test 4: Check delivery runs
SELECT COUNT(*) as run_count FROM delivery_runs;
```

## Verification Checklist

- [ ] `.env` file exists with correct values
- [ ] Expo server restarted after creating `.env`
- [ ] Console shows connection test messages
- [ ] No connection errors in console
- [ ] Data appears in app (or "no data" message if empty)
- [ ] Network requests to Supabase visible in DevTools

## Current Status Based on Code

✅ **Connection is configured** - The code has:
- Supabase client initialized
- Connection test function
- Fallback values (so it will try to connect even without `.env`)
- Error handling

⚠️ **To verify it's actually working:**
- Check console logs when app starts
- Check if data loads (or shows "no data" message)
- Test with the methods above

## Next Steps

1. **Check console logs** when you start the app
2. **Verify `.env` file** exists and has correct values
3. **Test connection** using one of the methods above
4. **Add test data** using the SQL file if database is empty

If you see connection errors, share the error message and I'll help fix it!
