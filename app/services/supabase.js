import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

// Supabase configuration from environment variables
// Priority: process.env.EXPO_PUBLIC_* > Constants.expoConfig.extra > fallback values
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  Constants.expoConfig?.extra?.supabaseUrl ||
  '';

const SUPABASE_ANON_KEY = 
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  '';

// Validate that we have the required configuration
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('⚠️ Supabase configuration is missing. Please check your .env file.');
  console.warn('📍 Make sure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set in .env');
}

// Create Supabase client
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const warnIfNoActiveSession = async () => {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      return null;
    }

    const session = data?.session || null;

    return session;
  } catch (e) {
    return null;
  }
};

// Test Supabase connection (non-blocking, safe to call)
export const testSupabaseConnection = async () => {
  try {
    console.log('🔌 Testing Supabase connection...');
    console.log('📍 Supabase URL:', SUPABASE_URL);
    
    // Test by querying a simple table (use a table that should always exist)
    // Use apartment_complexes instead of orders as it's simpler
    const { data, error } = await supabase
      .from('apartment_complexes')
      .select('complex_id, name')
      .limit(1);
    
    if (error) {
      console.error('❌ Supabase connection test failed:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
      // Don't throw - just return error status
      return { connected: false, error };
    }
    
    console.log('✅ Supabase connection successful');
    console.log('📊 Sample data:', data);
    return { connected: true, data };
  } catch (error) {
    console.error('❌ Supabase connection test exception:', error);
    // Don't throw - just return error status
    return { connected: false, error };
  }
};

// Export for use in other files
export default supabase;