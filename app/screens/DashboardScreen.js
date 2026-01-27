import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { fetchApartmentComplexes, fetchDeliveries } from '../services/deliveryService';

// Helper function to get hour in India Standard Time (IST) from a UTC timestamp
// IST is UTC+5:30
const getISTHour = (utcDateString) => {
  if (!utcDateString) return null;
  try {
    // Parse the UTC timestamp
    const utcDate = new Date(utcDateString);
    
    // Get UTC hours, minutes, seconds
    const utcHours = utcDate.getUTCHours();
    const utcMinutes = utcDate.getUTCMinutes();
    
    // Convert to IST: UTC + 5 hours 30 minutes
    let istHours = utcHours + 5;
    let istMinutes = utcMinutes + 30;
    
    // Handle minute overflow (if minutes >= 60, add to hours)
    if (istMinutes >= 60) {
      istHours += 1;
      istMinutes -= 60;
    }
    
    // Handle hour overflow (if hours >= 24, subtract 24)
    if (istHours >= 24) {
      istHours -= 24;
    }
    
    return istHours;
  } catch (error) {
    console.error('Error converting to IST:', error);
    return null;
  }
};

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const SELECTED_APARTMENT_KEY = '@freshin10_selected_apartment';

export default function DashboardScreen() {
  const navigation = useNavigation();
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [allDeliveries, setAllDeliveries] = useState([]);
  const [supabaseDeliveries, setSupabaseDeliveries] = useState([]); // Store Supabase data separately
  const [useSupabaseData, setUseSupabaseData] = useState(false); // Flag to prioritize Supabase data
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [databaseError, setDatabaseError] = useState(null); // Global error state
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [timeSlotDeliveries, setTimeSlotDeliveries] = useState([]);

  // Helper function to match delivery to apartment complex (with flexible matching and fallbacks)
  // Uses .includes() for flexible matching and falls back to city/pincode if building_name is null
  // PRODUCTION: Resilient matching using .toLowerCase().includes() - 'DLF' matches 'DLF Westend Heights'
  const matchesApartmentComplex = useCallback((delivery, apartment) => {
    if (!apartment || !delivery) return false;
    
    const buildingName = (delivery.building_name || '').toLowerCase().trim();
    const apartmentName = (apartment.name || '').toLowerCase().trim();
    const deliveryCity = (delivery.city || '').toLowerCase().trim();
    const apartmentCity = (apartment.city || '').toLowerCase().trim();
    const deliveryPincode = (delivery.pincode || '').trim();
    const apartmentPincode = (apartment.pincode || '').trim();
    
    // Primary: Try building_name matching first (flexible with .includes())
    if (buildingName && apartmentName) {
      // Exact match (most reliable)
      if (buildingName === apartmentName) return true;
      
      // PRODUCTION: Resilient filter - Use .toLowerCase().includes() for matching
      // So 'SNN' in UI correctly counts 'SNN Raj Lakeview' in DB
      // Building name contains apartment name (e.g., "SNN Raj Lakeview" contains "SNN")
      if (apartmentName.length >= 2 && buildingName.includes(apartmentName)) return true;
      
      // Flexible matching: Apartment name contains building name (e.g., "DLF Westend" contains "DLF")
      if (buildingName.length >= 2 && apartmentName.includes(buildingName)) return true;
      
      // Additional flexible match: Check if key words match (e.g., "DLF" in both)
      const buildingWords = buildingName.split(/\s+/);
      const apartmentWords = apartmentName.split(/\s+/);
      // If any significant word (>= 2 chars) from apartment appears in building name
      for (const word of apartmentWords) {
        if (word.length >= 2 && buildingName.includes(word)) return true;
      }
      // If any significant word from building appears in apartment name
      for (const word of buildingWords) {
        if (word.length >= 2 && apartmentName.includes(word)) return true;
      }
    }
    
    // Fallback 1: If building_name is null or empty, try matching by city
    if ((!buildingName || buildingName === '') && deliveryCity && apartmentCity) {
      if (deliveryCity === apartmentCity) {
        console.log(`📍 Matched by city (building_name was null): ${deliveryCity}`);
        return true;
      }
    }
    
    // Fallback 2: Match by city if building_name doesn't match (but both exist)
    if (buildingName && apartmentName && deliveryCity && apartmentCity) {
      // Only use city match if building_name clearly doesn't match
      const buildingMatches = buildingName === apartmentName || 
                             buildingName.includes(apartmentName) || 
                             apartmentName.includes(buildingName);
      if (!buildingMatches && deliveryCity === apartmentCity) {
        console.log(`📍 Matched by city (building_name mismatch): ${deliveryCity}`);
        return true;
      }
    }
    
    // Fallback 3: Match by pincode if both city and building_name don't match
    if (deliveryPincode && apartmentPincode && deliveryPincode === apartmentPincode) {
      // Only use pincode match if building_name and city don't match
      const buildingMatches = buildingName && apartmentName && 
                             (buildingName === apartmentName || 
                              buildingName.includes(apartmentName) || 
                              apartmentName.includes(buildingName));
      const cityMatches = deliveryCity && apartmentCity && deliveryCity === apartmentCity;
      
      if (!buildingMatches && !cityMatches) {
        console.log(`📍 Matched by pincode: ${deliveryPincode}`);
        return true;
      }
    }
    
    // No match - order doesn't belong to this apartment
    return false;
  }, []);

  // Generate all possible 2-hour time slots from 10 AM to 6 PM (IST)
  const getAllTimeSlots = () => {
    const slots = [];
    // Create slots: 10-12, 12-14, 14-16, 16-18
    const timeSlots = [
      { start: 10, end: 12 },
      { start: 12, end: 14 },
      { start: 14, end: 16 },
      { start: 16, end: 18 }, // 4 PM to 6 PM IST
    ];
    
    timeSlots.forEach(({ start, end }) => {
      // Convert to 12-hour format with am/pm
      let startHour12 = start === 0 ? 12 : start > 12 ? start - 12 : start;
      let endHour12 = end === 0 ? 12 : end > 12 ? end - 12 : end;
      const startAmPm = start < 12 ? 'am' : 'pm';
      const endAmPm = end < 12 ? 'am' : 'pm';
      
      // Special case: 12:00 should be 12:00 pm (not 12:00 am)
      if (start === 12) startHour12 = 12;
      if (end === 12) endHour12 = 12;
      
      slots.push({
        label: `${start}-${end}`,
        displayLabel: `${startHour12}:00 ${startAmPm} - ${endHour12}:00 ${endAmPm}`,
        startHour: start,
        endHour: end,
      });
    });
    
    return slots;
  };

  // Get available time slots - Show ALL slots from 10 AM to 6 PM (always visible)
  const getAvailableTimeSlots = () => {
    const allSlots = getAllTimeSlots();
    
    // Always return all time slots (10-12, 12-14, 14-16, 16-18) regardless of deliveries
    return allSlots.map(slot => slot.displayLabel);
  };

  // Filter deliveries by selected time slot
  const filterDeliveriesByTimeSlot = (slot) => {
    if (!slot) return [];
    
    // Extract start and end hours from slot string (e.g., "10:00 am - 12:00 pm" -> 10, 12)
    // Match format: "10:00 am - 12:00 pm" or "2:00 pm - 4:00 pm"
    const match = slot.match(/(\d+):\d+\s*(am|pm)\s*-\s*(\d+):\d+\s*(am|pm)/);
    if (!match) {
      // Fallback: try to match old format "10:00 - 12:00"
      const fallbackMatch = slot.match(/(\d+):\d+\s*-\s*(\d+):\d+/);
      if (!fallbackMatch) return [];
      const startHour = parseInt(fallbackMatch[1]);
      const endHour = parseInt(fallbackMatch[2]);
      return filterByHours(startHour, endHour);
    }
    
    let startHour = parseInt(match[1]);
    let endHour = parseInt(match[3]);
    
    // Convert to 24-hour format
    if (match[2] === 'pm' && startHour !== 12) startHour += 12;
    if (match[4] === 'pm' && endHour !== 12) endHour += 12;
    if (match[2] === 'am' && startHour === 12) startHour = 0;
    if (match[4] === 'am' && endHour === 12) endHour = 0;
    
    return filterByHours(startHour, endHour);
  };
  
  // Helper function to filter deliveries by hour range
  const filterByHours = (startHour, endHour) => {
    
    return allDeliveries.filter((delivery) => {
      // Check delivery_slot field
      if (delivery.delivery_slot) {
        // Map old 4-hour slots to 2-hour slots (only 10 AM - 6 PM range)
        if (delivery.delivery_slot === 'Morning 8-12') {
          // Only match 10-12 since we start from 10 AM
          if (startHour === 10 && endHour === 12) return true;
        } else if (delivery.delivery_slot === 'Afternoon 12-4') {
          if ((startHour === 12 && endHour === 14) || (startHour === 14 && endHour === 16)) return true;
        } else if (delivery.delivery_slot === 'Evening 4-8') {
          // Map to 14-16 slot (2 PM to 4 PM) or 16-18 slot (4 PM to 6 PM)
          if ((startHour === 14 && endHour === 16) || (startHour === 16 && endHour === 18)) return true;
        } else {
          // Check if it matches the 2-hour format and is within 10 AM - 6 PM range
          const slotMatch = delivery.delivery_slot.match(/(\d+)-(\d+)/);
          if (slotMatch) {
            const slotStart = parseInt(slotMatch[1]);
            const slotEnd = parseInt(slotMatch[2]);
            // Allow slots: 10-12, 12-14, 14-16, 16-18
            if ((slotStart === 10 && slotEnd === 12) || 
                (slotStart === 12 && slotEnd === 14) || 
                (slotStart === 14 && slotEnd === 16) || 
                (slotStart === 16 && slotEnd === 18)) {
              if (slotStart === startHour && slotEnd === endHour) return true;
            }
          }
        }
      }
      
      // Check estimated_delivery_time (convert to IST)
      if (delivery.estimated_delivery_time) {
        const istHour = getISTHour(delivery.estimated_delivery_time);
        if (istHour !== null && istHour >= startHour && istHour < endHour) return true;
      }
      
      return false;
    });
  };

  // Calculate apartment-specific stats - PRODUCTION: Use supabaseDeliveries filtered by selectedApartment
  // Stats cards (Total/Pending) update correctly when an apartment is selected
  const stats = useMemo(() => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'DashboardScreen.js:258',message:'Stats calculation started',data:{isLoading,isRefreshing,useSupabaseData,supabaseDeliveriesLength:supabaseDeliveries?.length,allDeliveriesLength:allDeliveries?.length,selectedApartment:selectedApartment?.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    // Don't show stats while loading (prevents showing "0" during load)
    if (isLoading && !isRefreshing) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'DashboardScreen.js:261',message:'Stats calculation skipped - loading',data:{isLoading,isRefreshing},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      return { total: 0, completed: 0, pending: 0, onTimePercentage: 0 };
    }
    
    // PRODUCTION: Use ONLY supabaseDeliveries if available, otherwise empty array
    const baseDeliveries = useSupabaseData && supabaseDeliveries.length > 0 
      ? supabaseDeliveries 
      : allDeliveries;
    
    let deliveries = selectedTimeSlot ? timeSlotDeliveries : baseDeliveries;
    
    // Debug logging
    console.log('📊 Stats Calculation:');
    console.log('  - Total deliveries before filter:', deliveries.length);
    console.log('  - Selected apartment:', selectedApartment?.name);
    console.log('  - Selected time slot:', selectedTimeSlot);
    console.log('  - Is loading:', isLoading);
    
    // PRODUCTION: Filter by selected apartment if one is selected
    // If no apartment is selected (or "All" is clicked), show stats for EVERY assigned order
    if (selectedApartment) {
      const beforeFilter = deliveries.length;
      deliveries = deliveries.filter((d) => {
        // Use resilient matching: .toLowerCase().includes() so 'SNN' matches 'SNN Raj Lakeview'
        const matches = matchesApartmentComplex(d, selectedApartment);
        if (!matches && d.building_name) {
          console.log(`  - No match: delivery building_name="${d.building_name}" vs apartment="${selectedApartment.name}"`);
        }
        return matches;
      });
      console.log('  - Deliveries after apartment filter:', deliveries.length, `(filtered ${beforeFilter - deliveries.length})`);
      if (deliveries.length > 0) {
        console.log('  - Sample delivery building_name:', deliveries[0]?.building_name);
      } else {
        console.log('  - ⚠️ No deliveries matched after apartment filter');
        // Log sample deliveries to debug
        const sampleDeliveries = baseDeliveries.slice(0, 3);
        console.log('  - Sample deliveries from baseDeliveries:', sampleDeliveries.map(d => ({
          id: d.id,
          building_name: d.building_name,
          city: d.city,
          pincode: d.pincode
        })));
      }
    } else {
      // No apartment selected = show ALL assigned orders (no filtering)
      console.log('  - No apartment selected, showing ALL deliveries (every assigned order)');
    }
    
    const total = deliveries.length;
    // PRODUCTION: Status checks must use lowercase 'pending' and 'delivered' to match DB constraints
    // Schema.sql: status is 'pending' or 'delivered' (lowercase)
    const completed = deliveries.filter((d) => {
      const isCompleted = completedDeliveries.includes(d.id) || completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusMatch = d.status && d.status.toLowerCase() === 'delivered';
      return isCompleted || statusMatch;
    }).length;
    
    // PRODUCTION: Pending must use lowercase 'pending' per schema
    const pending = deliveries.filter((d) => {
      const isNotCompleted = !completedDeliveries.includes(d.id) && !completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusPending = d.status && d.status.toLowerCase() === 'pending';
      return isNotCompleted || statusPending;
    }).length;
    
    const onTime = deliveries.filter((d) => {
      const isCompleted = completedDeliveries.includes(d.id) || completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusMatch = d.status && d.status.toLowerCase() === 'delivered';
      return (isCompleted || statusMatch) && d.rating != null;
    }).length;
    const onTimePercentage = completed > 0 ? Math.round((onTime / completed) * 100) : 0;
    
    console.log('  - Final stats:', { total, completed, pending, onTimePercentage });
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'DashboardScreen.js:334',message:'Stats calculation completed',data:{total,completed,pending,onTimePercentage},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    
    return { total, completed, pending, onTimePercentage };
  }, [isLoading, isRefreshing, useSupabaseData, supabaseDeliveries, allDeliveries, selectedTimeSlot, timeSlotDeliveries, selectedApartment, completedDeliveries, matchesApartmentComplex]);

  // Debug: Log allDeliveries whenever it changes
  useEffect(() => {
    console.log('🔍 Dashboard: allDeliveries changed:', {
      count: allDeliveries.length,
      sample: allDeliveries[0] ? {
        id: allDeliveries[0].id,
        building_name: allDeliveries[0].building_name,
        customer: allDeliveries[0].customer
      } : null
    });
  }, [allDeliveries]);

  // PRODUCTION: Debug - Log apartmentComplexes whenever it changes to verify ALL apartments are loaded
  useEffect(() => {
    console.log('🏢 Dashboard: apartmentComplexes state changed:', {
      count: apartmentComplexes.length,
      apartments: apartmentComplexes.map(apt => ({
        name: apt.name,
        city: apt.city,
        complex_id: apt.complex_id,
        is_active: apt.is_active
      }))
    });
    
    if (apartmentComplexes.length === 0) {
      console.log('⚠️ Dashboard: apartmentComplexes is EMPTY - no apartments in state!');
    } else if (apartmentComplexes.length === 1) {
      console.log('⚠️ Dashboard: Only ONE apartment in state - expected multiple!');
      console.log('⚠️ Dashboard: Check if database has multiple apartments with is_active = true');
    } else {
      console.log(`✅ Dashboard: ${apartmentComplexes.length} apartments in state - ALL should be displayed`);
    }
  }, [apartmentComplexes]);


  // Load data on mount and when screen comes into focus
  useEffect(() => {
    loadData();
  }, []);

  useFocusEffect(
    useCallback(() => {
      // PRODUCTION: Reload ALL data when screen comes into focus
      // This ensures UI updates immediately when returning from Orders screen after completing an order
      // Also reloads ALL apartment complexes to ensure they're all displayed
      console.log('🔄 Dashboard: useFocusEffect triggered - reloading ALL data including apartments...');
      loadDeliveries(false);
      loadCompletedDeliveries();
      loadApartmentComplexes(); // PRODUCTION: Reload ALL apartment complexes
    }, [])
  );

  // PRODUCTION: Memoized loadData function for performance
  // Loads ALL data including ALL apartment complexes
  const loadData = useCallback(async () => {
    console.log('🔄 Dashboard: loadData called - loading ALL data including ALL apartments...');
    await Promise.all([
      loadCompletedDeliveries(),
      loadApartmentComplexes(), // PRODUCTION: Loads ALL apartment complexes from DB
      loadSelectedApartment(),
      loadDeliveries(false),
    ]);
    console.log('✅ Dashboard: loadData completed - all data loaded');
  }, [loadDeliveries]);

  const loadCompletedDeliveries = async () => {
    try {
      const stored = await AsyncStorage.getItem(COMPLETED_STORAGE_KEY);
      if (stored) {
        const completed = JSON.parse(stored);
        setCompletedDeliveries(completed);
      } else {
        setCompletedDeliveries([]);
      }
    } catch (error) {
      console.error('Error loading completed deliveries:', error);
      setCompletedDeliveries([]);
    }
  };

  // PRODUCTION: Memoized loadDeliveries function for performance
  const loadDeliveries = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setDatabaseError(null); // Clear any previous errors
      
      console.log('🔄 Dashboard: Loading deliveries...');
      const deliveries = await fetchDeliveries();
      console.log('📦 Dashboard: fetchDeliveries returned:', deliveries?.length || 0, 'deliveries');
      
      if (deliveries && deliveries.length > 0) {
        console.log('✅ Dashboard: Setting deliveries to state');
        console.log('📋 Dashboard: Sample delivery:', {
          id: deliveries[0]?.id,
          order_id: deliveries[0]?.order_id,
          building_name: deliveries[0]?.building_name,
          customer: deliveries[0]?.customer,
          delivery_slot: deliveries[0]?.delivery_slot,
          status: deliveries[0]?.status
        });
        setSupabaseDeliveries(deliveries);
        setUseSupabaseData(true);
        setAllDeliveries(deliveries);
        setDatabaseError(null); // Clear error on success
        console.log('✅ Dashboard: allDeliveries state updated with', deliveries.length, 'items');
      } else {
        // PRODUCTION: No demo data - show error state instead
        console.log('⚠️ Dashboard: No deliveries from Supabase');
        setUseSupabaseData(false);
        setAllDeliveries([]); // Empty array - no demo data
        setSupabaseDeliveries([]); // Empty array - no demo data
        setDatabaseError({
          message: 'No deliveries found in database',
          type: 'empty',
        });
      }
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'DashboardScreen.js:427',message:'Error in loadDeliveries',data:{errorCode:error?.code,errorMessage:error?.message,errorName:error?.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      console.error('❌ Dashboard: Error loading deliveries:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      console.error('Error details:', JSON.stringify(error, null, 2));
      // PRODUCTION: No demo data - show error state with raw error message
      setUseSupabaseData(false);
      setAllDeliveries([]); // Empty array - no demo data
      setSupabaseDeliveries([]); // Empty array - no demo data
      const errorMessage = error?.message || 'Failed to load deliveries from database';
      const rawError = JSON.stringify(error, null, 2);
      
      setDatabaseError({
        message: errorMessage,
        type: 'error',
        error: error,
        rawError: rawError, // Include raw error for debugging
      });
      
      // PRODUCTION: Show Alert with raw error message for debugging
      Alert.alert(
        'Database Connection Error',
        `${errorMessage}\n\nRaw Error:\n${rawError}`,
        [
          { text: 'OK', style: 'default' },
          { 
            text: 'Retry', 
            style: 'default',
            onPress: () => {
              loadDeliveries(false);
            }
          }
        ],
        { cancelable: true }
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      console.log('🏁 Dashboard: Finished loading deliveries');
    }
  }, []);

  const loadApartmentComplexes = async () => {
    try {
      console.log('🔄 Dashboard: Loading ALL apartment complexes from database...');
      const complexes = await fetchApartmentComplexes();
      console.log('📦 Dashboard: fetchApartmentComplexes returned:', complexes?.length || 0, 'complexes');
      
      if (complexes && complexes.length > 0) {
        // PRODUCTION: Set ALL apartment complexes to state - no filtering
        console.log('✅ Dashboard: Setting ALL apartment complexes to state:');
        complexes.forEach((complex, index) => {
          console.log(`  ${index + 1}. ${complex.name} (${complex.city || 'N/A'}) - complex_id: ${complex.complex_id}, is_active: ${complex.is_active}`);
        });
        
        // PRODUCTION: Set ALL complexes - ensure state is updated with complete array
        setApartmentComplexes(complexes);
        console.log(`✅ Dashboard: apartmentComplexes state updated with ${complexes.length} items (ALL apartments from DB)`);
        
        // Verify state was set correctly
        console.log('🔍 Dashboard: Verifying apartmentComplexes state...');
        setTimeout(() => {
          console.log(`🔍 Dashboard: Current apartmentComplexes state length: ${apartmentComplexes.length}`);
        }, 100);
      } else {
        console.log('⚠️ Dashboard: No apartment complexes found in database');
        console.log('⚠️ Dashboard: Check if apartment_complexes table has data and is_active = true');
        // Clear state if no complexes found
        setApartmentComplexes([]);
      }
    } catch (error) {
      console.error('❌ Dashboard: Error loading apartment complexes:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      console.error('Error details:', JSON.stringify(error, null, 2));
      // Set empty array on error to prevent stale data
      setApartmentComplexes([]);
    }
  };

  const loadSelectedApartment = async () => {
    try {
      const stored = await AsyncStorage.getItem(SELECTED_APARTMENT_KEY);
      if (stored) {
        setSelectedApartment(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error loading selected apartment:', error);
    }
  };

  const handleApartmentSelect = async (apartment) => {
    try {
      setSelectedApartment(apartment);
      if (apartment) {
        await AsyncStorage.setItem(SELECTED_APARTMENT_KEY, JSON.stringify(apartment));
      } else {
        // Clear selection
        await AsyncStorage.removeItem(SELECTED_APARTMENT_KEY);
      }
      // Stats will automatically recalculate due to state change
    } catch (error) {
      console.error('Error saving selected apartment:', error);
    }
  };

  // Pull to refresh handler - PRODUCTION: Memoized for performance
  const onRefresh = useCallback(() => {
    loadDeliveries(true);
  }, [loadDeliveries]);

  // Show error alert with retry button
  const showDatabaseError = () => {
    if (!databaseError) return null;
    
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Database Connection Error</Text>
        <Text style={styles.errorMessage}>
          {databaseError.type === 'empty' 
            ? 'No deliveries found in the database.' 
            : databaseError.message || 'Failed to load data from database.'}
        </Text>
        {databaseError.rawError && (
          <Text style={styles.errorRawText}>
            {databaseError.rawError}
          </Text>
        )}
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setDatabaseError(null);
            loadDeliveries(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const handleTimeSlotSelect = (slot) => {
    setSelectedTimeSlot(slot);
    const filtered = filterDeliveriesByTimeSlot(slot);
    setTimeSlotDeliveries(filtered);
  };

  const clearTimeSlotSelection = () => {
    setSelectedTimeSlot(null);
    setTimeSlotDeliveries([]);
  };

  const availableTimeSlots = getAvailableTimeSlots();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#3B82F6"
            colors={['#3B82F6']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>Welcome, Partner 👋</Text>
          <Text style={styles.subText}>Here is your performance for today.</Text>
        </View>

      {/* Time Slot Selection - Always visible */}
      <View style={styles.timeSlotSection}>
        <Text style={styles.timeSlotSectionTitle}>Select Delivery Time Slot (IST)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeSlotScroll}>
          {availableTimeSlots.map((slot) => {
            const isSelected = selectedTimeSlot === slot;
            const slotDeliveries = filterDeliveriesByTimeSlot(slot);
            return (
              <TouchableOpacity
                key={slot}
                style={[
                  styles.timeSlotCard,
                  isSelected && styles.timeSlotCardSelected,
                ]}
                onPress={() => handleTimeSlotSelect(slot)}
                activeOpacity={0.7}
              >
                <Text style={[styles.timeSlotText, isSelected && styles.timeSlotTextSelected]}>
                  {slot}
                </Text>
                <Text style={[styles.timeSlotCount, isSelected && styles.timeSlotCountSelected]}>
                  {slotDeliveries.length} {slotDeliveries.length === 1 ? 'order' : 'orders'}
                </Text>
              </TouchableOpacity>
            );
          })}
          {selectedTimeSlot && (
            <TouchableOpacity
              style={[styles.timeSlotCard, styles.timeSlotCardClear]}
              onPress={clearTimeSlotSelection}
              activeOpacity={0.7}
            >
              <Text style={styles.timeSlotTextClear}>Clear</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* Apartment Complex Selection - Just below Time Slot section */}
      {/* PRODUCTION: Dynamic UI - Maps through ALL items in apartmentComplexes state */}
      {/* Debug: Show count of apartments */}
      {apartmentComplexes.length > 0 ? (
        <View style={styles.apartmentSection}>
          <Text style={styles.apartmentSectionTitle}>
            Select Apartment Complex ({apartmentComplexes.length} available)
          </Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            style={styles.apartmentScroll}
            contentContainerStyle={{ paddingRight: 16 }}
          >
            {/* Clear Selection / All button - Shows stats for EVERY assigned order when selected */}
            <TouchableOpacity
              style={[
                styles.apartmentCard,
                !selectedApartment && styles.apartmentCardSelected,
              ]}
              onPress={() => handleApartmentSelect(null)}
              activeOpacity={0.7}
            >
              <Text style={[styles.apartmentName, !selectedApartment && styles.apartmentNameSelected]}>
                All
              </Text>
              <Text style={[styles.apartmentCity, !selectedApartment && styles.apartmentCitySelected]}>
                Show All
              </Text>
            </TouchableOpacity>
            {/* PRODUCTION: Map through ALL apartment complexes dynamically - NO FILTERING */}
            {apartmentComplexes.map((apartment) => {
              const isSelected = selectedApartment?.complex_id === apartment.complex_id;
              return (
                <TouchableOpacity
                  key={apartment.complex_id}
                  style={[
                    styles.apartmentCard,
                    isSelected && styles.apartmentCardSelected,
                  ]}
                  onPress={() => handleApartmentSelect(apartment)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.apartmentName, isSelected && styles.apartmentNameSelected]}>
                    {apartment.name}
                  </Text>
                  {apartment.city && (
                    <Text style={[styles.apartmentCity, isSelected && styles.apartmentCitySelected]}>
                      {apartment.city}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.apartmentSection}>
          <Text style={styles.apartmentSectionTitle}>Select Apartment Complex</Text>
          <View style={{ padding: 16, backgroundColor: '#FEF3C7', borderRadius: 8, marginTop: 8 }}>
            <Text style={{ color: '#92400E', fontSize: 14 }}>
              ⚠️ No apartment complexes found. Check database connection.
            </Text>
          </View>
        </View>
      )}

      <View style={styles.cardsRow}>
        <TouchableOpacity
          style={[styles.card, styles.cardOrange]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'total',
              count: stats.total,
              selectedApartment: selectedApartment,
              selectedTimeSlot: selectedTimeSlot,
            })
          }
        >
          <Text style={styles.cardLabel}>Total Deliveries</Text>
          <Text style={styles.cardValue}>{stats.total}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.card, styles.cardGreen]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'completed',
              count: stats.completed,
              selectedApartment: selectedApartment,
              selectedTimeSlot: selectedTimeSlot,
            })
          }
        >
          <Text style={styles.cardLabel}>Completed</Text>
          <Text style={styles.cardValue}>{stats.completed}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardsRow}>
        <TouchableOpacity
          style={[styles.card, styles.cardYellow]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'pending',
              count: stats.pending,
              selectedApartment: selectedApartment,
              selectedTimeSlot: selectedTimeSlot,
            })
          }
        >
          <Text style={styles.cardLabel}>Pending</Text>
          <Text style={styles.cardValue}>{stats.pending}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.card, styles.cardDark]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'onTime',
              percentage: stats.onTimePercentage,
              selectedApartment: selectedApartment,
              selectedTimeSlot: selectedTimeSlot,
            })
          }
        >
          <Text style={styles.cardLabel}>On-time %</Text>
          <Text style={styles.cardValue}>{stats.onTimePercentage}%</Text>
        </TouchableOpacity>
      </View>

        {/* Database Error Alert */}
        {showDatabaseError()}

        {/* Footer Note - Only show if using Supabase data */}
        {useSupabaseData && !databaseError && (
          <View style={styles.footerNote}>
            <Text style={styles.footerText}>
              Data loaded from Supabase database. Pull down to refresh.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#FFFBEB', // very light warm yellow
  },
  header: {
    marginBottom: 16,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  subText: {
    marginTop: 4,
    fontSize: 14,
    color: '#4B5563',
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  card: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 14,
  },
  cardLabel: {
    fontSize: 13,
    color: '#111827',
    opacity: 0.8,
  },
  cardValue: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  cardOrange: {
    backgroundColor: '#FDBA74',
  },
  cardGreen: {
    backgroundColor: '#BBF7D0',
  },
  cardYellow: {
    backgroundColor: '#FDE68A',
  },
  cardDark: {
    backgroundColor: '#F97316',
  },
  footerNote: {
    marginTop: 24,
  },
  footerText: {
    fontSize: 12,
    color: '#6B7280',
  },
  apartmentSection: {
    marginBottom: 20,
  },
  apartmentSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  apartmentScroll: {
    marginHorizontal: -4,
  },
  apartmentCard: {
    backgroundColor: '#EFF6FF', // Light blue background (Spotify-inspired)
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: '#93C5FD', // Light blue border (Spotify-inspired)
    minWidth: 140,
  },
  apartmentCardSelected: {
    backgroundColor: '#3B82F6', // Solid blue when selected (Spotify-inspired)
    borderColor: '#3B82F6',
  },
  apartmentName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  apartmentNameSelected: {
    color: '#FFFFFF', // White text when selected (Spotify-inspired)
  },
  apartmentCity: {
    fontSize: 12,
    color: '#6B7280',
  },
  apartmentCitySelected: {
    color: '#FFFFFF', // White text when selected (Spotify-inspired)
    opacity: 0.9,
  },
  timeSlotSection: {
    marginBottom: 20,
  },
  timeSlotSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  timeSlotScroll: {
    marginHorizontal: -4,
  },
  timeSlotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    minWidth: 140,
    alignItems: 'center',
  },
  timeSlotCardSelected: {
    backgroundColor: '#16A34A',
    borderColor: '#16A34A',
  },
  timeSlotCardClear: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FBBF24',
  },
  timeSlotText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  timeSlotTextSelected: {
    color: '#FFFFFF',
  },
  timeSlotTextClear: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  timeSlotCount: {
    fontSize: 11,
    color: '#6B7280',
  },
  timeSlotCountSelected: {
    color: '#FFFFFF',
    opacity: 0.9,
  },
  // Error State Styles
  errorContainer: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: '#991B1B',
    textAlign: 'center',
    marginBottom: 12,
  },
  errorRawText: {
    fontSize: 10,
    color: '#7F1D1D',
    fontFamily: 'monospace',
    marginTop: 8,
    marginBottom: 12,
    padding: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 4,
    maxHeight: 200,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  // UI Feedback Styles - Waiting for assigned runs
  waitingMessageContainer: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FBBF24',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
    alignItems: 'center',
  },
  waitingMessageTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 8,
    textAlign: 'center',
  },
  waitingMessageText: {
    fontSize: 14,
    color: '#78350F',
    textAlign: 'center',
    lineHeight: 20,
  },
});