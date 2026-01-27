// Quick Database Connection Test
// Run this in your Expo app console or add to a screen temporarily

import { testSupabaseConnection } from './app/services/supabase';
import { fetchDeliveries } from './app/services/deliveryService';

// Test 1: Basic Supabase Connection
console.log('🔌 Testing Supabase connection...');
testSupabaseConnection()
  .then((result) => {
    if (result.connected) {
      console.log('✅ Supabase connection: SUCCESS');
      console.log('📊 Sample data:', result.data);
    } else {
      console.log('❌ Supabase connection: FAILED');
      console.log('Error:', result.error);
    }
  })
  .catch((error) => {
    console.log('❌ Connection test error:', error);
  });

// Test 2: Fetch Deliveries (Full Query Test)
console.log('📦 Testing delivery data fetch...');
fetchDeliveries()
  .then((deliveries) => {
    if (deliveries && deliveries.length > 0) {
      console.log('✅ Delivery fetch: SUCCESS');
      console.log(`📊 Found ${deliveries.length} deliveries`);
      console.log('Sample delivery:', deliveries[0]);
    } else {
      console.log('⚠️ Delivery fetch: No data found (database might be empty)');
    }
  })
  .catch((error) => {
    console.log('❌ Delivery fetch error:', error);
  });
