import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { fetchApartmentComplexes, fetchDeliveries, saveDeliveryProof, updateDeliveryStatus, uploadDeliveryPhoto } from '../services/deliveryService';
import { initiateRazorpayPayment } from '../services/razorpayService';
import { testSupabaseConnection } from '../services/supabase';

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const PHOTOS_STORAGE_KEY = '@freshin10_delivery_photos';
const MISSED_DELIVERIES_KEY = '@freshin10_missed_deliveries';

export default function OrdersScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const params = route.params || {};

  const filter = params.filter || 'total';
  const count = params.count ?? null;
  const percentage = params.percentage ?? null;
  const selectedApartmentFromParams = params.selectedApartment || null;

  // Local state to hold proof photos for completed deliveries (by order ID).
  const [proofPhotos, setProofPhotos] = useState({});
  // State to track which deliveries are completed
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  // State to track which deliveries are missed
  const [missedDeliveries, setMissedDeliveries] = useState([]);
  // State for confirmation modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState(null);
  // State for payment method selection
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  // State for OTP verification
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [waitingForPhoto, setWaitingForPhoto] = useState(false);
  const [showOtpVerifiedModal, setShowOtpVerifiedModal] = useState(false);
  // State for "DONE" confirmation modal (for Cash payments)
  const [showDoneModal, setShowDoneModal] = useState(false);
  // State for swipeable slider position (DONE modal)
  const [sliderPosition] = useState(new Animated.Value(0));
  // State for custom alert modals (replacing Alert.alert with green OK buttons)
  const [showCustomAlert, setShowCustomAlert] = useState(false);
  const [customAlertTitle, setCustomAlertTitle] = useState('');
  const [customAlertMessage, setCustomAlertMessage] = useState('');
  const [customAlertOnPress, setCustomAlertOnPress] = useState(null);
  // Note: Payment slider now uses SlideToConfirm component (no local state needed)
  // Apartment/Tower/Floor/Flat selection state
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState(selectedApartmentFromParams);
  const [selectedTower, setSelectedTower] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  // Supabase data state
  const [supabaseDeliveries, setSupabaseDeliveries] = useState([]);
  const [isLoadingDeliveries, setIsLoadingDeliveries] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [useSupabaseData, setUseSupabaseData] = useState(false);
  const [databaseError, setDatabaseError] = useState(null); // Global error state

  // Transform Supabase delivery data to match app format
  const transformSupabaseDelivery = (delivery) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:66',message:'transformSupabaseDelivery called',data:{hasDelivery:!!delivery,hasFloorNumber:!!delivery?.floor_number,floorNumberValue:delivery?.floor_number},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    // The fetchDeliveries function already returns data in the correct format
    // This function ensures compatibility and handles edge cases
    // PRODUCTION: Map floor_number (DB string) to floor (integer) using parseInt with radix 10
    const floorValue = delivery.floor || (delivery.floor_number ? parseInt(delivery.floor_number, 10) || 0 : 0);
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:78',message:'Floor value calculated',data:{floorValue,originalFloor:delivery?.floor,floorNumber:delivery?.floor_number,parsedFloor:delivery?.floor_number?parseInt(delivery.floor_number,10):null},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    return {
      id: delivery.id || delivery.order_id || `ORD-${delivery.id}`,
      order_id: delivery.order_id || delivery.id,
      order_number: delivery.order_number || null,
      customer: delivery.customer_name || delivery.customer || 'Unknown Customer',
      customer_name: delivery.customer_name || delivery.customer || 'Unknown Customer',
      // Apartment details
      tower: delivery.tower || null,
      // PRODUCTION: Map floor_number (DB) to floor using parseInt with radix 10
      floor: floorValue,
      flat: delivery.flat || delivery.room_number || null,
      wing: delivery.wing || null,
      block: delivery.block || null,
      building_name: delivery.building_name || null,
      building_number: delivery.building_number || null,
      apartment_type: delivery.apartment_type || null,
      house_no: delivery.house_no || null,
      // Complete address details
      street_address: delivery.street_address || null,
      area: delivery.area || null,
      landmark: delivery.landmark || null,
      city: delivery.city || null,
      state: delivery.state || null,
      pincode: delivery.pincode || null,
      country: delivery.country || 'India',
      // Contact information
      contact_phone: delivery.contact_phone || null,
      alternate_phone: delivery.alternate_phone || null,
      // Location coordinates
      latitude: delivery.latitude || null,
      longitude: delivery.longitude || null,
      // Address metadata
      address_type: delivery.address_type || null,
      is_default: delivery.is_default || false,
      is_verified: delivery.is_verified || false,
      delivery_instructions: delivery.delivery_instructions || null,
      // Rating and review
      rating: delivery.rating || null,
      review: delivery.review || delivery.customer_review || null,
      // Status information - PRODUCTION: Use status (from orders table) to match SQL schema
      // Schema.sql: status is 'pending' or 'delivered' (lowercase)
      status: (delivery.status || 'pending').toLowerCase(),
      delivery_status: (delivery.status || 'pending').toLowerCase(), // Keep for backward compatibility
      order_status: (delivery.order_status || delivery.status || 'pending').toLowerCase(),
      proof_photo_url: delivery.proof_photo_url || null,
      delivery_location_lat: delivery.delivery_location_lat || null,
      delivery_location_lng: delivery.delivery_location_lng || null,
      // Run and manifest details
      run_id: delivery.run_id || null,
      manifest_id: delivery.manifest_id || null,
      stop_number: delivery.stop_number || null,
      eta: delivery.eta || null,
      arrived_at: delivery.arrived_at || null,
      delivered_at: delivery.delivered_at || null,
    };
  };

  // Fetch apartment complexes from Supabase
  const loadApartmentComplexes = async () => {
    try {
      const complexes = await fetchApartmentComplexes();
      if (complexes && complexes.length > 0) {
        setApartmentComplexes(complexes);
      }
    } catch (error) {
      console.error('Error loading apartment complexes:', error);
    }
  };

  // Fetch deliveries from Supabase
  const loadDeliveriesFromSupabase = async (isRefresh = false) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:148',message:'loadDeliveriesFromSupabase called',data:{isRefresh},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoadingDeliveries(true);
      }
      setDatabaseError(null); // Clear any previous errors
      
      console.log('🔄 OrdersScreen: Starting to load deliveries from Supabase...');
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:157',message:'Before fetchDeliveries call',data:{isRefresh},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      const deliveries = await fetchDeliveries();
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:159',message:'After fetchDeliveries call',data:{deliveriesCount:deliveries?.length,hasDeliveries:!!deliveries},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      console.log('📦 OrdersScreen: Received deliveries from fetchDeliveries:', deliveries?.length || 0);
      
      if (deliveries && deliveries.length > 0) {
        console.log('✅ OrdersScreen: Deliveries already transformed, using directly');
        console.log('📋 OrdersScreen: Sample delivery:', deliveries[0]);
        // Data is already transformed in fetchDeliveries, no need to transform again
        setSupabaseDeliveries(deliveries);
        setUseSupabaseData(true);
        console.log('✅ OrdersScreen: Using Supabase data');
      } else {
        // PRODUCTION: No demo data - show error state instead
        console.log('⚠️ OrdersScreen: No deliveries found');
        setUseSupabaseData(false);
        setSupabaseDeliveries([]); // Empty array - no demo data
        setDatabaseError({
          message: 'No deliveries found in database',
          type: 'empty',
        });
      }
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:164',message:'Error in loadDeliveriesFromSupabase',data:{errorCode:error?.code,errorMessage:error?.message,errorName:error?.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
      // #endregion
      // Enhanced error logging with raw error details from service call
      console.error('❌ OrdersScreen: Error loading deliveries from Supabase');
      console.error('Raw error object:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      console.error('Error details:', error?.details);
      console.error('Error hint:', error?.hint);
      console.error('Error stack:', error?.stack);
      console.error('Full error JSON:', JSON.stringify(error, null, 2));
      
      // Check for database constraint violations
      if (error?.code) {
        if (error.code === '23503') {
          console.error('🔴 Foreign key constraint violation detected');
        } else if (error.code === '23514') {
          console.error('🔴 Check constraint violation detected');
        } else if (error.code === 'PGRST204' || error.code === 'PGRST205') {
          console.error('🔴 PostgREST constraint violation detected');
        }
      }
      
      // PRODUCTION: No demo data - show error state with raw error message
      setUseSupabaseData(false);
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
              loadDeliveriesFromSupabase(false);
            }
          }
        ],
        { cancelable: true }
      );
    } finally {
      setIsLoadingDeliveries(false);
      setIsRefreshing(false);
      console.log('🏁 OrdersScreen: Finished loading deliveries');
    }
  };

  // Load completed deliveries and photos from storage on mount
  useEffect(() => {
    // Use setTimeout to ensure this doesn't block initial render
    const initializeData = async () => {
      // Test Supabase connection (completely non-blocking, fire and forget)
      setTimeout(() => {
        testSupabaseConnection().catch((error) => {
          console.error('Supabase connection test failed (non-critical):', error);
        });
      }, 100);
      
      // Load all data asynchronously (don't await to prevent blocking)
      try {
        loadCompletedDeliveries().catch((err) => {
          console.error('Error loading completed deliveries:', err);
        });
        loadPhotos().catch((err) => {
          console.error('Error loading photos:', err);
        });
        loadMissedDeliveries().catch((err) => {
          console.error('Error loading missed deliveries:', err);
        });
        loadApartmentComplexes().catch((err) => {
          console.error('Error loading apartment complexes:', err);
        });
        loadDeliveriesFromSupabase().catch((err) => {
          console.error('Error loading deliveries:', err);
        });
      } catch (error) {
        console.error('Error initializing data:', error);
        // App should still work even if data loading fails
      }
    };
    
    // Delay initialization slightly to ensure app renders first
    const timeoutId = setTimeout(() => {
      initializeData();
    }, 50);
    
    return () => clearTimeout(timeoutId);
  }, []);

  // Pull to refresh handler - PRODUCTION: Memoized for performance
  const onRefresh = useCallback(() => {
    loadDeliveriesFromSupabase(true);
  }, []);

  // PRODUCTION: Auto-refresh - Reload data when screen comes into focus
  // This ensures counts update immediately when switching between Dashboard and Orders
  useFocusEffect(
    useCallback(() => {
      // Reload all data to ensure fresh counts from Supabase
      loadCompletedDeliveries();
      loadPhotos();
      loadMissedDeliveries();
      // Only load apartment complexes if not passed from dashboard
      if (!selectedApartmentFromParams) {
        loadApartmentComplexes();
      }
      // Always reload deliveries from Supabase to get latest counts
      loadDeliveriesFromSupabase(false);
    }, [selectedApartmentFromParams])
  );

  // PRODUCTION: Use ONLY Supabase data - no demo data fallback
  const allDeliveries = useSupabaseData && supabaseDeliveries.length > 0 
    ? supabaseDeliveries 
    : []; // Empty array - no demo data

  const loadCompletedDeliveries = async () => {
    try {
      const stored = await AsyncStorage.getItem(COMPLETED_STORAGE_KEY);
      if (stored) {
        const completed = JSON.parse(stored);
        setCompletedDeliveries(completed);
      }
    } catch (error) {
      console.error('Error loading completed deliveries:', error);
    }
  };

  const loadPhotos = async () => {
    try {
      const stored = await AsyncStorage.getItem(PHOTOS_STORAGE_KEY);
      if (stored) {
        const photos = JSON.parse(stored);
        setProofPhotos(photos);
      }
    } catch (error) {
      console.error('Error loading photos:', error);
    }
  };

  const loadMissedDeliveries = async () => {
    try {
      const stored = await AsyncStorage.getItem(MISSED_DELIVERIES_KEY);
      if (stored) {
        const missed = JSON.parse(stored);
        setMissedDeliveries(missed);
      } else {
        setMissedDeliveries([]);
      }
    } catch (error) {
      console.error('Error loading missed deliveries:', error);
      setMissedDeliveries([]);
    }
  };

  const saveMissedDelivery = async (orderId) => {
    try {
      const updated = [...missedDeliveries, orderId];
      await AsyncStorage.setItem(MISSED_DELIVERIES_KEY, JSON.stringify(updated));
      setMissedDeliveries(updated);
    } catch (error) {
      console.error('Error saving missed delivery:', error);
      // Even if saving fails, update local state
      const updated = [...missedDeliveries, orderId];
      setMissedDeliveries(updated);
    }
  };

  const removeMissedDelivery = async (orderId) => {
    try {
      const updated = missedDeliveries.filter((id) => id !== orderId);
      await AsyncStorage.setItem(MISSED_DELIVERIES_KEY, JSON.stringify(updated));
      setMissedDeliveries(updated);
    } catch (error) {
      console.error('Error removing missed delivery:', error);
      const updated = missedDeliveries.filter((id) => id !== orderId);
      setMissedDeliveries(updated);
    }
  };

  const handleMarkAsMissed = async (orderId) => {
    try {
      await saveMissedDelivery(orderId);
      // Show custom alert with green OK button
      setCustomAlertTitle('Delivery Marked as Missed');
      setCustomAlertMessage('This delivery has been marked as missed. You will be redirected to the apartment complexes section to double-check.');
      setCustomAlertOnPress(() => {
        setShowCustomAlert(false);
        navigation.navigate('Dashboard');
      });
      setShowCustomAlert(true);
    } catch (error) {
      console.error('Error marking delivery as missed:', error);
      Alert.alert('Error', 'Failed to mark delivery as missed. Please try again.');
    }
  };

  const savePhotos = async (photos) => {
    try {
      await AsyncStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(photos));
    } catch (error) {
      console.error('Error saving photos:', error);
    }
  };

  const saveCompletedDelivery = async (orderId) => {
    try {
      const updated = [...completedDeliveries, orderId];
      await AsyncStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(updated));
      setCompletedDeliveries(updated);
    } catch (error) {
      console.error('Error saving completed delivery:', error);
      // Even if saving fails, update local state to prevent UI issues
      // This ensures the app doesn't break if AsyncStorage fails
      const updated = [...completedDeliveries, orderId];
      setCompletedDeliveries(updated);
    }
  };

  // Organize deliveries by tower → floor → flat (skip deliveries without apartment details)
  const organizeDeliveriesByTower = (deliveries) => {
    const organized = {};
    deliveries.forEach((delivery) => {
      const tower = delivery.tower;
      const floor = delivery.floor;
      const flat = delivery.flat;

      // Skip deliveries without apartment details
      if (!tower || floor == null || !flat) {
        return;
      }

      if (!organized[tower]) {
        organized[tower] = {};
      }
      if (!organized[tower][floor]) {
        organized[tower][floor] = [];
      }
      organized[tower][floor].push(delivery);
    });
    return organized;
  };

  // Get unique towers from deliveries (filter out null/undefined)
  const getUniqueTowers = (deliveries) => {
    const towers = new Set(
      deliveries
        .map((d) => d.tower)
        .filter((tower) => tower != null && tower !== '')
    );
    return Array.from(towers).sort();
  };

  // Get unique floors for a selected tower (filter out null/undefined)
  const getFloorsForTower = (deliveries, tower) => {
    const floors = new Set(
      deliveries
        .filter((d) => d.tower === tower && d.floor != null)
        .map((d) => d.floor)
        .filter((floor) => floor != null)
    );
    return Array.from(floors).sort((a, b) => b - a); // Sort descending (higher floors first)
  };

  // Get flats for selected tower and floor (filter out null/undefined)
  const getFlatsForFloor = (deliveries, tower, floor) => {
    return deliveries
      .filter((d) => d.tower === tower && d.floor === floor && d.flat != null && d.flat !== '')
      .sort((a, b) => {
        // Handle both string and number flats
        const flatA = String(a.flat || '');
        const flatB = String(b.flat || '');
        return flatA.localeCompare(flatB);
      });
  };

  let title = 'All Deliveries';
  let description =
    'This is a demo list. In the real app, deliveries matching this filter will be shown here.';

  if (filter === 'completed') {
    title = 'Completed Deliveries';
    description = 'Deliveries you have marked as completed.';
  } else if (filter === 'pending') {
    title = 'Pending Deliveries';
    description = 'Deliveries still pending completion.';
  } else if (filter === 'onTime') {
    title = 'On-time Performance';
    description = 'Deliveries completed on time with customer reviews.';
  } else if (filter === 'total') {
    title = 'Total Deliveries';
    description = 'Mark deliveries as completed using the radio buttons. Complete them in order.';
  }

  // Helper function to strictly match delivery to apartment complex
  // Each order should belong to only one apartment complex
  // Matches apartment complex with fallback to city/pincode if building_name doesn't match
  // PRODUCTION: Robust matching using .toLowerCase().includes() for resilient matching
  const matchesApartmentComplex = useCallback((delivery, apartment) => {
    if (!apartment || !delivery) return false;
    
    const buildingName = (delivery.building_name || '').toLowerCase().trim();
    const apartmentName = (apartment.name || '').toLowerCase().trim();
    const deliveryCity = (delivery.city || '').toLowerCase().trim();
    const apartmentCity = (apartment.city || '').toLowerCase().trim();
    const deliveryPincode = (delivery.pincode || '').trim();
    const apartmentPincode = (apartment.pincode || '').trim();
    
    // Primary: Try building_name matching first (flexible with .toLowerCase().includes())
    if (buildingName && apartmentName) {
      // Exact match (most reliable)
      if (buildingName === apartmentName) return true;
      
      // Flexible matching: Use .toLowerCase().includes() for resilient matching
      // Building name contains apartment name (e.g., "DLF Westend Heights" contains "DLF")
      // Works for "DLF", "SNN", "Prestige" etc. - minimum 2 characters for flexibility
      if (apartmentName.length >= 2 && buildingName.includes(apartmentName)) return true;
      
      // Flexible matching: Apartment name contains building name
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
        console.log(`📍 OrdersScreen: Matched by city (building_name was null): ${deliveryCity}`);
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
        console.log(`📍 OrdersScreen: Matched by city (building_name mismatch): ${deliveryCity}`);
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
        console.log(`📍 OrdersScreen: Matched by pincode: ${deliveryPincode}`);
        return true;
      }
    }
    
    // No match - order doesn't belong to this apartment
    return false;
  }, []);

  // Helper function to get delivery count for an apartment complex
  const getApartmentDeliveryCount = (apartment) => {
    if (!apartment) return 0;
    return allDeliveries.filter((delivery) => matchesApartmentComplex(delivery, apartment)).length;
  };

  // Filter deliveries: FIRST by apartment complex (if selected), THEN by completion status
  // This prevents empty lists when apartment matching filters out all deliveries
  let deliveriesToShow = allDeliveries;
  
  // Step 1: Filter by apartment complex FIRST (if selected)
  if (selectedApartment) {
    deliveriesToShow = deliveriesToShow.filter((delivery) => {
      return matchesApartmentComplex(delivery, selectedApartment);
    });
  }
  
  // Step 2: THEN filter by completion status (applied AFTER apartment matching)
  // PRODUCTION: Use 'status' column for all order filtering to match Main Schema
  // Schema.sql: status is 'pending' or 'delivered' (lowercase)
  if (filter === 'completed') {
    deliveriesToShow = deliveriesToShow.filter((d) => {
      const isCompleted = completedDeliveries.includes(d.id) || completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusMatch = d.status && d.status.toLowerCase() === 'delivered';
      return isCompleted || statusMatch;
    });
  } else if (filter === 'pending') {
    deliveriesToShow = deliveriesToShow.filter((d) => {
      const isNotCompleted = !completedDeliveries.includes(d.id) && !completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusPending = d.status && d.status.toLowerCase() === 'pending';
      return isNotCompleted || statusPending;
    });
  } else if (filter === 'total') {
    // Show all deliveries (no status filter for 'total')
    // deliveriesToShow already filtered by apartment if selected
  } else if (filter === 'onTime') {
    deliveriesToShow = deliveriesToShow.filter((d) => {
      const isCompleted = completedDeliveries.includes(d.id) || completedDeliveries.includes(d.order_id);
      // Use status (not delivery_status) to match SQL schema
      const statusMatch = d.status && d.status.toLowerCase() === 'delivered';
      return (isCompleted || statusMatch) && d.rating != null;
    });
  }

  // Find the first uncompleted delivery index in the filtered list for sequential completion
  const firstUncompletedIndexInFiltered = deliveriesToShow.findIndex((d) => !completedDeliveries.includes(d.id));
  // Also find the index in the original allDeliveries array for validation
  const firstUncompletedInAll = allDeliveries.findIndex((d) => !completedDeliveries.includes(d.id));

  const handleCapturePhoto = async (orderId) => {
    try {
      // Request camera permission
      const cameraStatus = await ImagePicker.requestCameraPermissionsAsync();
      if (cameraStatus.status !== 'granted') {
        Alert.alert('Permission Required', 'Camera permission is required to capture proof photos.');
        return;
      }

      // Request location permission
      const locationStatus = await Location.requestForegroundPermissionsAsync();
      if (locationStatus.status !== 'granted') {
        Alert.alert('Permission Required', 'Location permission is required for geotagged delivery photos.');
        return;
      }

      // Get current location before taking photo
      let location = null;
      try {
        location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
      } catch (error) {
        Alert.alert('Location Error', 'Could not get your location. Please enable GPS and try again.');
        return;
      }

      // Launch camera
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        allowsEditing: false,
      });

      if (result.canceled) {
        // User canceled, don't do anything
        return;
      }

      const asset = result.assets[0];
      if (!asset || !asset.uri) {
        Alert.alert('Error', 'Failed to capture photo. Please try again.');
        return;
      }

      // Store photo with geotag information
      const photoData = {
        uri: asset.uri,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
        timestamp: new Date().toISOString(),
      };

      // Update state and save to AsyncStorage
      const updatedPhotos = {
        ...proofPhotos,
        [orderId]: photoData,
      };
      setProofPhotos(updatedPhotos);
      await savePhotos(updatedPhotos);

      // Upload photo to Supabase if using Supabase data
      let photoUrl = asset.uri; // Local URI as fallback
      if (useSupabaseData) {
        try {
          photoUrl = await uploadDeliveryPhoto(asset.uri, orderId);
          // Save proof to Supabase
          await saveDeliveryProof(orderId, photoUrl, {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            accuracy: location.coords.accuracy,
          });
        } catch (error) {
          console.error('Error uploading to Supabase:', error);
          // Continue with local storage if Supabase upload fails
        }
      }

      // If we're waiting for photo after OTP verification, complete the delivery
      if (waitingForPhoto && pendingOrderId === orderId) {
        try {
          // Save the completed delivery locally first
          await saveCompletedDelivery(orderId);
          
          // Update Supabase if using Supabase data
          if (useSupabaseData) {
            try {
              await updateDeliveryStatus(orderId, 'completed', {
                proof_photo_url: photoUrl,
                delivery_location_lat: location.coords.latitude,
                delivery_location_lng: location.coords.longitude,
                delivery_location_accuracy: location.coords.accuracy,
                completed_at: new Date().toISOString(),
              });
            } catch (error) {
              console.error('Error updating Supabase:', error);
              // Continue even if Supabase update fails
            }
          }
          
          // Batch state updates to prevent multiple re-renders
          // Reset states first
          setWaitingForPhoto(false);
          setPendingOrderId(null);
          setOtpInput('');
          setGeneratedOtp('');
          setOtpVerified(false);
          
          // Reload completed deliveries and refresh Supabase data
          // Use Promise.allSettled to ensure all operations complete even if some fail
          await Promise.allSettled([
            loadCompletedDeliveries().catch((error) => {
              console.error('Error loading completed deliveries:', error);
            }),
            useSupabaseData ? loadDeliveriesFromSupabase().catch((error) => {
              console.error('Error loading deliveries from Supabase:', error);
            }) : Promise.resolve(),
          ]);
          
          // Show success message - stay on current screen
          // For Cash payments, show "DONE" modal; for UPI, show regular alert
          requestAnimationFrame(() => {
            setTimeout(() => {
              try {
                if (selectedPaymentMethod === 'cash') {
                  // Show "DONE" modal for Cash payments
                  setShowDoneModal(true);
                } else {
                  // Show regular alert for UPI payments
                  // Show custom alert with green OK button
                  setCustomAlertTitle('Success!');
                  setCustomAlertMessage('OTP verified! Geotagged photo captured! Payment confirmed. Delivery marked as completed!');
                  setCustomAlertOnPress(() => {
                    setShowCustomAlert(false);
                    // Stay on the same screen - UI will update automatically via state
                  });
                  setShowCustomAlert(true);
                }
              } catch (alertError) {
                console.error('Error showing success alert:', alertError);
                // If alert fails, just continue - don't let it cause navigation
              }
            }, 200);
          });
        } catch (error) {
          console.error('Error in delivery completion flow:', error);
          // Show error but don't let it cause navigation
          try {
            Alert.alert('Error', 'There was an issue completing the delivery, but it has been saved locally.');
          } catch (alertError) {
            console.error('Error showing error alert:', alertError);
          }
        }
      } else {
        Alert.alert('Success', 'Geotagged photo captured successfully!');
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      // Ensure error doesn't cause navigation - just show alert
      try {
        Alert.alert('Error', 'Failed to capture photo. Please try again.');
      } catch (alertError) {
        console.error('Error showing alert:', alertError);
        // If alert fails, just log - don't let it cause navigation
      }
    }
  };

  const handleMarkCompleted = async (orderId, itemIndex, allowFlexible = false) => {
    // If flexible selection is not allowed (old list view), check sequential order
    if (!allowFlexible) {
      const orderIndexInAll = allDeliveries.findIndex((d) => d.id === orderId);
      if (orderIndexInAll !== firstUncompletedInAll) {
        Alert.alert(
          'Complete in Order',
          'Please complete deliveries in sequence. Complete the previous delivery first.',
        );
        return;
      }
    }

    // Show custom confirmation modal (no photo required yet)
    setPendingOrderId(orderId);
    setShowConfirmModal(true);
  };

  // Generate a 6-digit OTP
  const generateOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const handleConfirmCompletion = async () => {
    if (!pendingOrderId) return;
    
    // Close confirmation modal and show payment method selection
    setShowConfirmModal(false);
    setShowPaymentModal(true);
    setSelectedPaymentMethod(null);
  };

  const handlePaymentMethodSelect = (method) => {
    setSelectedPaymentMethod(method);
  };

  const handlePaymentConfirm = async () => {
    if (!selectedPaymentMethod) {
      Alert.alert('Payment Method Required', 'Please select a payment method (Cash or UPI).');
      return;
    }

    if (!pendingOrderId) return;
    
    // Close payment modal and show OTP verification modal
    setShowPaymentModal(false);
    
    // Generate OTP and show OTP verification modal
    const otp = generateOtp();
    if (!otp || otp.length !== 6) {
      Alert.alert('Error', 'Failed to generate OTP. Please try again.');
      return;
    }
    
    setGeneratedOtp(otp);
    setOtpInput('');
    setOtpVerified(false);
    setShowOtpModal(true);
    
    // In real app, this OTP would be sent to customer via SMS/WhatsApp
    // For demo, we'll show it in the modal
  };

  // Handler for SlideToConfirm component - updates order status to PAID and DELIVERED
  const handleSlideToConfirmPayment = async () => {
    if (!selectedPaymentMethod || !pendingOrderId) return;

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:871',message:'handleSlideToConfirmPayment called',data:{selectedPaymentMethod,pendingOrderId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion

    try {
      // If UPI is selected, initiate Razorpay payment first
      if (selectedPaymentMethod.toLowerCase() === 'upi') {
        // Find the order details to get amount and customer info
        const currentOrder = allDeliveries.find(d => d.order_id === pendingOrderId || d.id === pendingOrderId);
        
        if (!currentOrder) {
          Alert.alert('Error', 'Order not found. Please try again.');
          return;
        }

        // Get order amount (default to 100 if not available)
        const orderAmount = currentOrder.total_amount || currentOrder.amount || 100;
        const customerName = currentOrder.customer || currentOrder.customer_name || 'Customer';
        const customerPhone = currentOrder.contact_phone || currentOrder.recipient_phone || '';
        const customerEmail = currentOrder.customer_email || '';

        // Initiate Razorpay payment
        const paymentResult = await initiateRazorpayPayment({
          orderId: pendingOrderId,
          amount: orderAmount,
          customerName: customerName,
          customerEmail: customerEmail,
          customerPhone: customerPhone,
          description: `Payment for Order ${currentOrder.order_number || pendingOrderId}`,
        });

        // Check payment result
        if (!paymentResult.success) {
          if (paymentResult.cancelled) {
            // User cancelled payment - just close modal
            setShowPaymentModal(false);
            setSelectedPaymentMethod(null);
            setPendingOrderId(null);
            return;
          } else {
            // Payment failed
            Alert.alert('Payment Failed', paymentResult.error || 'Payment could not be processed. Please try again.');
            return;
          }
        }

        // Payment successful - proceed with order update
        // Helper function to ensure payment values match DB CHECK constraints
        const normalizePaymentMethod = (method) => {
          const normalized = (method || '').toLowerCase().trim();
          const paymentMethodMap = {
            'cash': 'cash-on-delivery', // DB constraint: 'cash-on-delivery'
            'upi': 'upi', // DB constraint: 'upi'
          };
          return paymentMethodMap[normalized] || normalized;
        };
        
        const dbPaymentMethod = normalizePaymentMethod(selectedPaymentMethod);
        const dbPaymentStatus = 'paid'; // DB constraint: lowercase 'paid' (not 'PAID')
        
        const additionalData = {
          payment_status: dbPaymentStatus, // ALWAYS lowercase 'paid' to match DB CHECK constraint
          payment_method: dbPaymentMethod, // ALWAYS matches DB CHECK constraint ('cash-on-delivery' or 'upi')
          razorpay_payment_id: paymentResult.paymentId,
          razorpay_order_id: paymentResult.orderId,
          razorpay_signature: paymentResult.signature,
          notes: JSON.stringify({
            payment_method: selectedPaymentMethod.toUpperCase(),
            payment_status: 'PAID',
            paid_at: new Date().toISOString(),
            razorpay_payment_id: paymentResult.paymentId,
            razorpay_order_id: paymentResult.orderId,
          }),
        };

        const updateResult = await updateDeliveryStatus(
          pendingOrderId,
          'delivered',
          additionalData
        );

        if (updateResult) {
          // Close payment modal
          setShowPaymentModal(false);
          setSelectedPaymentMethod(null);
          
          // Show success message
          setCustomAlertTitle('Payment Confirmed');
          setCustomAlertMessage(`Payment received via UPI. Order marked as DELIVERED.`);
          setCustomAlertOnPress(() => {
            setShowCustomAlert(false);
            // Generate OTP and show OTP verification modal
            const otp = generateOtp();
            if (otp && otp.length === 6) {
              setGeneratedOtp(otp);
              setOtpInput('');
              setOtpVerified(false);
              setShowOtpModal(true);
            }
          });
          setShowCustomAlert(true);
        } else {
          Alert.alert('Error', 'Payment successful but failed to update order status. Please contact support.');
        }
        return;
      }

      // For Cash payments, proceed directly without Razorpay
      // Helper function to ensure payment values match DB CHECK constraints
      const normalizePaymentMethod = (method) => {
        const normalized = (method || '').toLowerCase().trim();
        const paymentMethodMap = {
          'cash': 'cash-on-delivery', // DB constraint: 'cash-on-delivery'
          'upi': 'upi', // DB constraint: 'upi'
        };
        return paymentMethodMap[normalized] || normalized;
      };
      
      const dbPaymentMethod = normalizePaymentMethod(selectedPaymentMethod);
      const dbPaymentStatus = 'paid'; // DB constraint: lowercase 'paid' (not 'PAID')
      
      const additionalData = {
        payment_status: dbPaymentStatus, // ALWAYS lowercase 'paid' to match DB CHECK constraint
        payment_method: dbPaymentMethod, // ALWAYS matches DB CHECK constraint ('cash-on-delivery' or 'upi')
        notes: JSON.stringify({
          payment_method: selectedPaymentMethod.toUpperCase(), // Keep uppercase in notes for display
          payment_status: 'PAID', // Keep uppercase in notes for display
          paid_at: new Date().toISOString(),
        }),
      };

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:895',message:'Payment method mapping applied',data:{selectedPaymentMethod,dbPaymentMethod,payment_status:'paid',mappingApplied:paymentMethodMap[selectedPaymentMethod.toLowerCase()] !== undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
      // #endregion

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:900',message:'Calling updateDeliveryStatus',data:{pendingOrderId,status:'delivered',additionalData,payment_method:additionalData.payment_method,payment_status:additionalData.payment_status},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'F'})}).catch(()=>{});
      // #endregion

      const updateResult = await updateDeliveryStatus(
        pendingOrderId,
        'delivered',
        additionalData
      );

      if (updateResult) {
        // Close payment modal
        setShowPaymentModal(false);
        setSelectedPaymentMethod(null);
        
        // Show success message
        // Show custom alert with green OK button
        setCustomAlertTitle('Payment Confirmed');
        setCustomAlertMessage(`Payment received via ${selectedPaymentMethod === 'cash' ? 'Cash' : 'UPI'}. Order marked as DELIVERED.`);
        setCustomAlertOnPress(() => {
          setShowCustomAlert(false);
          // Generate OTP and show OTP verification modal
          const otp = generateOtp();
          if (otp && otp.length === 6) {
            setGeneratedOtp(otp);
            setOtpInput('');
            setOtpVerified(false);
            setShowOtpModal(true);
          }
        });
        setShowCustomAlert(true);
      } else {
        Alert.alert('Error', 'Failed to update order status. Please try again.');
      }
    } catch (error) {
      console.error('Error confirming payment:', error);
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:918',message:'Error caught in handleSlideToConfirmPayment',data:{error:{code:error?.code,message:error?.message,details:error?.details},selectedPaymentMethod,pendingOrderId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      Alert.alert('Error', 'An error occurred while confirming payment.');
    }
  };

  const handleVerifyOtp = async () => {
    const enteredOtp = otpInput.trim();
    
    if (!enteredOtp || enteredOtp.length !== 6) {
      Alert.alert('Invalid OTP', 'Please enter a 6-digit OTP.');
      return;
    }

    if (!generatedOtp) {
      Alert.alert('Error', 'OTP not generated. Please try again.');
      return;
    }

    // Compare OTPs (both as strings, trimmed)
    if (enteredOtp === generatedOtp.trim()) {
      setOtpVerified(true);
      // Close OTP modal and show OTP verified modal
      setTimeout(() => {
        setShowOtpModal(false);
        setWaitingForPhoto(true);
        setShowOtpVerifiedModal(true);
      }, 500);
    } else {
      Alert.alert(
        'Invalid OTP',
        `The OTP you entered is incorrect. Please try again.\n\nDemo OTP: ${generatedOtp}`,
      );
      setOtpInput('');
    }
  };

  const handleCancelCompletion = () => {
    setShowConfirmModal(false);
    setShowPaymentModal(false);
    setPendingOrderId(null);
    setWaitingForPhoto(false);
    setSelectedPaymentMethod(null);
  };


  // Helper function to format address with null handling
  const formatAddress = (item) => {
    const parts = [];
    if (item.tower) parts.push(`Tower ${item.tower}`);
    if (item.floor != null) parts.push(`Floor ${item.floor}`);
    if (item.flat) parts.push(`Flat ${item.flat}`);
    if (item.block) parts.push(`Block ${item.block}`);
    if (item.wing) parts.push(`${item.wing} Wing`);
    if (item.street_address) parts.push(item.street_address);
    if (item.city) parts.push(item.city);
    if (item.pincode) parts.push(item.pincode);
    
    return parts.length > 0 ? parts.join(', ') : 'Address not available';
  };

  const renderItem = ({ item, index }) => {
    const address = formatAddress(item);
    const showReview = filter === 'onTime' && item.rating != null;
    const photoData = proofPhotos[item.id];
    // Handle both old format (string URI) and new format (object with location)
    const photoUri = typeof photoData === 'string' ? photoData : photoData?.uri;
    const locationData = typeof photoData === 'object' && photoData ? photoData : null;
    // PRODUCTION: Check both local completedDeliveries array AND DB status
    // Map DB status 'delivered' to 'Completed' in UI
    const isCompleted = completedDeliveries.includes(item.id) || 
                        completedDeliveries.includes(item.order_id) ||
                        (item.status && item.status.toLowerCase() === 'delivered');
    const isMissed = missedDeliveries.includes(item.id);
    // Check if this is the first uncompleted delivery in the original sequence
    const orderIndexInAll = allDeliveries.findIndex((d) => d.id === item.id);
    const isFirstUncompleted = filter === 'total' && orderIndexInAll === firstUncompletedInAll && !isCompleted;
    const canMarkComplete = filter === 'total' && isFirstUncompleted;
    
    // Show photo capture in Total Deliveries section ONLY after OTP verification
    const showPhotoCapture = filter === 'total' && waitingForPhoto && pendingOrderId === item.id;
    // Show read-only photo in Completed section - check if photo exists (either as string or object with uri)
    const hasPhoto = photoData && (typeof photoData === 'string' ? photoData : photoData?.uri);
    const showCompletedPhoto = filter === 'completed' && hasPhoto;

    return (
      <View style={styles.card}>
        {filter === 'total' && (
          <View style={styles.radioSection}>
            <TouchableOpacity
              style={[
                styles.radioButton,
                isCompleted && styles.radioButtonChecked,
                !canMarkComplete && !isCompleted && styles.radioButtonDisabled,
              ]}
              onPress={() => {
                if (canMarkComplete) {
                  handleMarkCompleted(item.id, index);
                } else if (!isCompleted) {
                  Alert.alert(
                    'Complete in Order',
                    'Please complete the previous delivery first.',
                  );
                }
              }}
              disabled={!canMarkComplete && !isCompleted}
            >
              {isCompleted && <View style={styles.radioInner} />}
            </TouchableOpacity>
            <Text style={styles.radioLabel}>
              {isCompleted
                ? '✓ Completed'
                : canMarkComplete
                  ? 'Mark as Completed'
                  : 'Complete previous delivery first'}
            </Text>
          </View>
        )}
        {/* Radio button for marking as missed in Pending section - for ALL deliveries */}
        {filter === 'pending' && (
          <View style={styles.radioSection}>
            <TouchableOpacity
              style={[
                styles.radioButtonMissed,
                isMissed && styles.radioButtonMissedChecked,
              ]}
              onPress={() => {
                if (isMissed) {
                  removeMissedDelivery(item.id);
                } else {
                  handleMarkAsMissed(item.id);
                }
              }}
              activeOpacity={0.7}
            >
              {isMissed && <View style={styles.radioInnerMissed} />}
            </TouchableOpacity>
            <Text style={styles.radioLabel}>
              {isMissed ? '✓ Marked as Missed' : 'Mark as Missed'}
            </Text>
            {isMissed && (
              <View style={styles.missedBadge}>
                <Text style={styles.missedBadgeText}>⚠️ MISSED</Text>
              </View>
            )}
          </View>
        )}
        <Text style={styles.cardTitle}>{item.customer}</Text>
        <Text style={styles.cardLine}>{address}</Text>
        <Text style={styles.cardMeta}>Order ID: {item.id}</Text>
        {showReview && (
          <View style={styles.reviewBox}>
            <Text style={styles.reviewRating}>
              Customer rating: {item.rating} / 5
            </Text>
            <Text style={styles.reviewText}>{item.review}</Text>
          </View>
        )}
        
        {/* Photo capture section in Total Deliveries */}
        {showPhotoCapture && (
          <View style={styles.proofSection} onStartShouldSetResponder={() => false}>
            {photoUri ? (
              <>
                <Pressable 
                  disabled={true}
                  style={{ width: '100%' }}
                  onPress={() => {
                    // Explicitly do nothing - prevent any navigation
                    return false;
                  }}
                  onLongPress={() => {
                    return false;
                  }}
                >
                  <View 
                    style={{ width: '100%' }}
                    pointerEvents="box-none"
                  >
                    <Image 
                      source={{ uri: photoUri }} 
                      style={styles.proofImage}
                      pointerEvents="none"
                      resizeMode="cover"
                      onError={(error) => {
                        console.log('Image error:', error);
                      }}
                    />
                  </View>
                </Pressable>
                {locationData && locationData.latitude && (
                  <View style={styles.locationInfoBox}>
                    <Text style={styles.locationInfoTitle}>📍 Geotagged Location:</Text>
                    <Text style={styles.locationInfoText}>
                      Lat: {locationData.latitude.toFixed(6)}
                    </Text>
                    <Text style={styles.locationInfoText}>
                      Long: {locationData.longitude.toFixed(6)}
                    </Text>
                    {locationData.accuracy && (
                      <Text style={styles.locationInfoText}>
                        Accuracy: {locationData.accuracy.toFixed(0)}m
                      </Text>
                    )}
                    {locationData.timestamp && (
                      <Text style={styles.locationInfoText}>
                        Captured: {new Date(locationData.timestamp).toLocaleString()}
                      </Text>
                    )}
                  </View>
                )}
              </>
            ) : null}
            <TouchableOpacity
              style={styles.proofButton}
              onPress={() => handleCapturePhoto(item.id)}
            >
              <Text style={styles.proofButtonText}>
                {photoUri ? 'Retake Geotagged Photo' : 'Capture Geotagged Photo'}
              </Text>
            </TouchableOpacity>
            <Text style={styles.proofHint}>
              📍 Photo will include GPS location for delivery verification
            </Text>
            {photoUri && waitingForPhoto && (
              <Text style={styles.photoReadyHint}>
                ✓ Photo captured! Delivery will be completed automatically.
              </Text>
            )}
          </View>
        )}

        {/* Read-only photo display in Completed Deliveries */}
        {showCompletedPhoto && photoUri && (
          <View style={styles.proofSection} onStartShouldSetResponder={() => false}>
            <Pressable 
              disabled={true}
              style={{ width: '100%' }}
              onPress={() => {
                // Explicitly do nothing - prevent any navigation
                return false;
              }}
              onLongPress={() => {
                return false;
              }}
            >
              <View 
                style={{ width: '100%' }}
                pointerEvents="box-none"
              >
                <Image 
                  source={{ uri: photoUri }} 
                  style={styles.proofImage}
                  pointerEvents="none"
                  resizeMode="cover"
                  onError={(error) => {
                    console.log('Image error:', error);
                  }}
                />
              </View>
            </Pressable>
            {locationData && locationData.latitude && (
              <View style={styles.locationInfoBox}>
                <Text style={styles.locationInfoTitle}>📍 Geotagged Location:</Text>
                <Text style={styles.locationInfoText}>
                  Lat: {locationData.latitude.toFixed(6)}
                </Text>
                <Text style={styles.locationInfoText}>
                  Long: {locationData.longitude.toFixed(6)}
                </Text>
                {locationData.accuracy && (
                  <Text style={styles.locationInfoText}>
                    Accuracy: {locationData.accuracy.toFixed(0)}m
                  </Text>
                )}
                {locationData.timestamp && (
                  <Text style={styles.locationInfoText}>
                    Captured: {new Date(locationData.timestamp).toLocaleString()}
                  </Text>
                )}
              </View>
            )}
            <View style={styles.completedBadge}>
              <Text style={styles.completedBadgeText}>✓ Delivery Completed</Text>
            </View>
          </View>
        )}
      </View>
    );
  };

  // Render apartment/tower/floor/flat selection UI for Total Deliveries
  const renderTowerFloorFlatSelection = () => {
    const towers = getUniqueTowers(deliveriesToShow);
    const organizedDeliveries = organizeDeliveriesByTower(deliveriesToShow);

    return (
      <ScrollView style={styles.selectionContainer} showsVerticalScrollIndicator={false}>
        {/* Tower Selection - Show when apartment is selected (if apartments exist) or always if no apartments */}
        {((apartmentComplexes.length > 0 && selectedApartment) || apartmentComplexes.length === 0) && towers.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {selectedApartment ? `Select Tower - ${selectedApartment.name}` : 'Select Tower'}
            </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
            {towers.map((tower) => {
              const isSelected = selectedTower === tower;
              const towerDeliveries = deliveriesToShow.filter((d) => d.tower === tower);
              const completedCount = towerDeliveries.filter((d) => completedDeliveries.includes(d.id)).length;
              const pendingCount = towerDeliveries.length - completedCount;

              return (
                <TouchableOpacity
                  key={tower}
                  style={[
                    styles.towerButton,
                    isSelected && styles.towerButtonSelected,
                  ]}
                  onPress={() => {
                    setSelectedTower(tower);
                    setSelectedFloor(null); // Reset floor when tower changes
                  }}
                >
                  <Text style={[styles.towerButtonText, isSelected && styles.towerButtonTextSelected]}>
                    Tower {tower}
                  </Text>
                  <Text style={[styles.towerButtonSubtext, isSelected && styles.towerButtonSubtextSelected]}>
                    {pendingCount} Pending
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
        )}

        {/* Show All Towers Button - Display when selectedTower matching fails but deliveries exist */}
        {selectedTower && getFloorsForTower(deliveriesToShow, selectedTower).length === 0 && deliveriesToShow.length > 0 && (
          <View style={styles.section}>
            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>
                ⚠️ No deliveries found for Tower {selectedTower}. Showing all available deliveries.
              </Text>
              <TouchableOpacity
                style={[styles.towerButton, { marginTop: 12, backgroundColor: '#1DB954' }]}
                onPress={() => {
                  setSelectedTower(null);
                  setSelectedFloor(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={[styles.towerButtonText, { color: '#FFFFFF', fontWeight: 'bold' }]}>
                  Show All Towers
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Floor Selection - Show only when tower is selected (and apartment if apartments exist) */}
        {((apartmentComplexes.length === 0 || selectedApartment) && selectedTower && getFloorsForTower(deliveriesToShow, selectedTower).length > 0) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Floor (Tower {selectedTower})</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
              {getFloorsForTower(deliveriesToShow, selectedTower).map((floor) => {
                const isSelected = selectedFloor === floor;
                const floorDeliveries = deliveriesToShow.filter(
                  (d) => d.tower === selectedTower && d.floor === floor
                );
                const completedCount = floorDeliveries.filter((d) => completedDeliveries.includes(d.id)).length;
                const pendingCount = floorDeliveries.length - completedCount;

                return (
                  <TouchableOpacity
                    key={floor}
                    style={[
                      styles.floorButton,
                      isSelected && styles.floorButtonSelected,
                    ]}
                    onPress={() => {
                      setSelectedFloor(floor);
                    }}
                  >
                    <Text style={[styles.floorButtonText, isSelected && styles.floorButtonTextSelected]}>
                      Floor {floor}
                    </Text>
                    <Text style={[styles.floorButtonSubtext, isSelected && styles.floorButtonSubtextSelected]}>
                      {pendingCount} Pending
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Flat List with Radio Buttons - Show only when floor is selected (and apartment if apartments exist) */}
        {((apartmentComplexes.length === 0 || selectedApartment) && selectedTower && selectedFloor) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Flats on Floor {selectedFloor} - Tower {selectedTower}
            </Text>
            {getFlatsForFloor(deliveriesToShow, selectedTower, selectedFloor).map((delivery) => {
              // PRODUCTION: Check both local completedDeliveries array AND DB status
              // Map DB status 'delivered' to 'Completed' in UI
              const isCompleted = completedDeliveries.includes(delivery.id) || 
                                  completedDeliveries.includes(delivery.order_id) ||
                                  (delivery.status && delivery.status.toLowerCase() === 'delivered');
              const photoData = proofPhotos[delivery.id];
              const photoUri = typeof photoData === 'string' ? photoData : photoData?.uri;
              const locationData = typeof photoData === 'object' && photoData ? photoData : null;
              // Allow flexible selection - any flat on the selected floor can be marked as completed
              const canMarkComplete = !isCompleted;
              const showPhotoCapture = waitingForPhoto && pendingOrderId === delivery.id;

              return (
                <View key={delivery.id} style={styles.flatCard}>
                  {/* Radio Button Section */}
                  <View style={styles.radioSection}>
                    <TouchableOpacity
                      style={[
                        styles.radioButton,
                        isCompleted && styles.radioButtonChecked,
                        !canMarkComplete && !isCompleted && styles.radioButtonDisabled,
                      ]}
                      onPress={() => {
                        if (canMarkComplete) {
                          handleMarkCompleted(delivery.id, 0, true); // Allow flexible selection
                        }
                      }}
                      disabled={!canMarkComplete && !isCompleted}
                    >
                      {isCompleted && <View style={styles.radioInner} />}
                    </TouchableOpacity>
                    <View style={styles.flatInfo}>
                      <Text style={styles.flatNumber}>
                        {delivery.flat ? `Flat ${delivery.flat}` : 'Flat N/A'} - {delivery.customer}
                      </Text>
                      <Text style={styles.flatAddress}>
                        {[
                          delivery.wing && `${delivery.wing} Wing`,
                          delivery.block && `Block ${delivery.block}`,
                          delivery.street_address,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'Address details not available'}
                      </Text>
                      <Text style={styles.orderId}>Order: {delivery.order_number || delivery.id}</Text>
                      <View style={[styles.statusBadge, isCompleted && styles.statusBadgeCompleted]}>
                        <Text style={[styles.statusText, isCompleted && styles.statusTextCompleted]}>
                          {isCompleted ? '✓ Completed' : '⏳ Pending'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Photo capture section */}
                  {showPhotoCapture && (
                    <View style={styles.proofSection} onStartShouldSetResponder={() => false}>
                      {photoUri ? (
                        <>
                          <Pressable 
                            disabled={true}
                            style={{ width: '100%' }}
                            onPress={() => {
                              // Explicitly do nothing - prevent any navigation
                              return false;
                            }}
                            onLongPress={() => {
                              return false;
                            }}
                          >
                            <View 
                              style={{ width: '100%' }}
                              pointerEvents="box-none"
                            >
                              <Image 
                                source={{ uri: photoUri }} 
                                style={styles.proofImage}
                                pointerEvents="none"
                                resizeMode="cover"
                                onError={(error) => {
                                  console.log('Image error:', error);
                                }}
                              />
                            </View>
                          </Pressable>
                          {locationData && locationData.latitude && (
                            <View style={styles.locationInfoBox}>
                              <Text style={styles.locationInfoTitle}>📍 Geotagged Location:</Text>
                              <Text style={styles.locationInfoText}>
                                Lat: {locationData.latitude.toFixed(6)}
                              </Text>
                              <Text style={styles.locationInfoText}>
                                Long: {locationData.longitude.toFixed(6)}
                              </Text>
                              {locationData.accuracy && (
                                <Text style={styles.locationInfoText}>
                                  Accuracy: {locationData.accuracy.toFixed(0)}m
                                </Text>
                              )}
                              {locationData.timestamp && (
                                <Text style={styles.locationInfoText}>
                                  Captured: {new Date(locationData.timestamp).toLocaleString()}
                                </Text>
                              )}
                            </View>
                          )}
                        </>
                      ) : null}
                      <TouchableOpacity
                        style={styles.proofButton}
                        onPress={() => handleCapturePhoto(delivery.id)}
                      >
                        <Text style={styles.proofButtonText}>
                          {photoUri ? 'Retake Geotagged Photo' : 'Capture Geotagged Photo'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={styles.proofHint}>
                        📍 Photo will include GPS location for delivery verification
                      </Text>
                      {photoUri && waitingForPhoto && (
                        <Text style={styles.photoReadyHint}>
                          ✓ Photo captured! Delivery will be completed automatically.
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Instructions */}
        {!selectedApartment && apartmentComplexes.length > 0 && (
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>
              👆 Select an apartment complex to view towers and deliveries
            </Text>
          </View>
        )}
        {selectedApartment && !selectedTower && deliveriesToShow.length === 0 && (() => {
          // Check if there are any orders for this apartment (completed or pending)
          const totalOrdersForApartment = allDeliveries.filter((d) => 
            matchesApartmentComplex(d, selectedApartment)
          ).length;
          
          // Check how many are completed
          const completedOrdersForApartment = allDeliveries.filter((d) => 
            completedDeliveries.includes(d.id) && matchesApartmentComplex(d, selectedApartment)
          ).length;
          
          // If no orders exist at all
          if (totalOrdersForApartment === 0) {
            return (
              <View style={styles.instructionBox}>
                <Text style={styles.instructionText}>
                  NO ORDERS
                </Text>
              </View>
            );
          }
          
          // If orders exist but all are completed
          if (completedOrdersForApartment === totalOrdersForApartment && totalOrdersForApartment > 0) {
            return (
              <View style={styles.instructionBox}>
                <Text style={styles.instructionText}>
                  NO ORDERS LEFT
                </Text>
              </View>
            );
          }
          
          return null;
        })()}
        {selectedApartment && !selectedTower && deliveriesToShow.length > 0 && (
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>
              👆 Select a tower to view floors and deliveries
            </Text>
          </View>
        )}
      </ScrollView>
    );
  };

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
            loadDeliveriesFromSupabase(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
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
        <Text style={styles.title}>{title}</Text>
        {isLoadingDeliveries && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#F97316" />
            <Text style={styles.loadingText}>Loading deliveries from Supabase...</Text>
          </View>
        )}
        {!isLoadingDeliveries && useSupabaseData && (
          <Text style={styles.dataSourceText}>📡 Connected to Supabase</Text>
        )}
        {!isLoadingDeliveries && !useSupabaseData && databaseError && (
          <Text style={styles.dataSourceText}>⚠️ Database connection issue</Text>
        )}
        
        {/* Database Error Alert */}
        {showDatabaseError()}
        
        {/* Display selected apartment if passed from dashboard */}
        {selectedApartment && (
          <View style={styles.selectedApartmentInfo}>
            <Text style={styles.selectedApartmentLabel}>Selected Apartment:</Text>
            <Text style={styles.selectedApartmentName}>{selectedApartment.name}</Text>
            {selectedApartment.city && (
              <Text style={styles.selectedApartmentCity}>{selectedApartment.city}</Text>
            )}
          </View>
        )}

        {/* Automatically calculate and display apartment-specific stats */}
        {(() => {
        // Calculate apartment-specific counts if apartment is selected
        let apartmentDeliveries = allDeliveries;
        if (selectedApartment) {
          apartmentDeliveries = allDeliveries.filter((d) => matchesApartmentComplex(d, selectedApartment));
        }
        
        const totalCount = apartmentDeliveries.length;
        const completedCount = apartmentDeliveries.filter((d) => completedDeliveries.includes(d.id)).length;
        const pendingCount = totalCount - completedCount;
        const onTimeCount = apartmentDeliveries.filter((d) => 
          completedDeliveries.includes(d.id) && d.rating != null
        ).length;
        const onTimePercentage = completedCount > 0 ? Math.round((onTimeCount / completedCount) * 100) : 0;
        
        // If no orders exist for selected apartment
        if (selectedApartment && totalCount === 0) {
          return (
            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>NO ORDERS</Text>
            </View>
          );
        }
        
        // If all orders are completed for selected apartment (only show for total filter)
        if (filter === 'total' && selectedApartment && totalCount > 0 && completedCount === totalCount) {
          return (
            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>NO ORDERS LEFT</Text>
            </View>
          );
        }
        
        // Show stats based on filter
        if (filter === 'total') {
          return (
            <View style={styles.deliveryStatsContainer}>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Total Deliveries:</Text>
                <Text style={styles.statValue}>{totalCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Completed:</Text>
                <Text style={styles.statValue}>{completedCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Remaining:</Text>
                <Text style={[styles.statValue, styles.statValueRemaining]}>
                  {pendingCount}
                </Text>
              </View>
            </View>
          );
        } else if (filter === 'completed') {
          return (
            <View style={styles.deliveryStatsContainer}>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Total Deliveries:</Text>
                <Text style={styles.statValue}>{totalCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Completed:</Text>
                <Text style={styles.statValue}>{completedCount}</Text>
              </View>
            </View>
          );
        } else if (filter === 'pending') {
          return (
            <View style={styles.deliveryStatsContainer}>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Total Deliveries:</Text>
                <Text style={styles.statValue}>{totalCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Pending:</Text>
                <Text style={[styles.statValue, styles.statValueRemaining]}>
                  {pendingCount}
                </Text>
              </View>
            </View>
          );
        } else if (filter === 'onTime') {
          return (
            <View style={styles.deliveryStatsContainer}>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Total Deliveries:</Text>
                <Text style={styles.statValue}>{totalCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Completed:</Text>
                <Text style={styles.statValue}>{completedCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>On-time:</Text>
                <Text style={styles.statValue}>{onTimeCount}</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>On-time %:</Text>
                <Text style={styles.statValue}>{onTimePercentage}%</Text>
              </View>
            </View>
          );
        }
        
        return null;
      })()}
        <Text style={styles.bodyText}>{description}</Text>

        {/* Apartment Complex Selection - Show in Total Deliveries section, just before tower selection */}
        {filter === 'total' && apartmentComplexes.length > 0 && (
          <View style={styles.apartmentSection}>
            <Text style={styles.apartmentSectionTitle}>Select Apartment Complex</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.apartmentScroll}>
            {/* Clear Selection / All button */}
            <TouchableOpacity
              style={[
                styles.apartmentCard,
                !selectedApartment && styles.apartmentCardSelected,
              ]}
              onPress={() => {
                setSelectedApartment(null);
                setSelectedTower(null); // Reset tower when clearing apartment
                setSelectedFloor(null); // Reset floor when clearing apartment
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.apartmentName, !selectedApartment && styles.apartmentNameSelected]}>
                All
              </Text>
              <Text style={[styles.apartmentCity, !selectedApartment && styles.apartmentCitySelected]}>
                Show All
              </Text>
            </TouchableOpacity>
            {apartmentComplexes.map((apartment) => {
              const isSelected = selectedApartment?.complex_id === apartment.complex_id;
              return (
                <TouchableOpacity
                  key={apartment.complex_id}
                  style={[
                    styles.apartmentCard,
                    isSelected && styles.apartmentCardSelected,
                  ]}
                  onPress={() => {
                    setSelectedApartment(apartment);
                    setSelectedTower(null); // Reset tower when selecting new apartment
                    setSelectedFloor(null); // Reset floor when selecting new apartment
                  }}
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
        )}

        {filter === 'total' ? (
          renderTowerFloorFlatSelection()
        ) : (
          <FlatList
            data={deliveriesToShow}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => renderItem({ item, index })}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefresh}
                tintColor="#3B82F6"
                colors={['#3B82F6']}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>
                  {filter === 'completed'
                    ? 'No completed deliveries yet.'
                    : filter === 'pending'
                      ? 'All deliveries are completed!'
                      : 'No deliveries found.'}
                </Text>
              </View>
            }
          />
        )}
      </ScrollView>
      
      {/* Custom Confirmation Modal */}
      <Modal
        visible={showConfirmModal}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCancelCompletion}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Mark as Completed</Text>
            <Text style={styles.modalMessage}>
              Are you sure you have delivered this package?
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={handleCancelCompletion}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleConfirmCompletion}
              >
                <Text style={styles.modalButtonTextConfirm}>Yes, Completed</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Payment Method Selection Modal */}
      <Modal
        visible={showPaymentModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowPaymentModal(false);
          setSelectedPaymentMethod(null);
          setPendingOrderId(null);
        }}
      >
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <View style={styles.modalContent} pointerEvents="box-none">
            <Text style={styles.modalTitle}>Select Payment Method</Text>
            <Text style={styles.modalMessage}>
              How did the customer pay for this delivery?
            </Text>
            
            <View style={styles.paymentMethodContainer} pointerEvents="auto">
              <TouchableOpacity
                style={[
                  styles.paymentMethodOption,
                  selectedPaymentMethod === 'cash' && styles.paymentMethodOptionSelected,
                ]}
                onPress={() => handlePaymentMethodSelect('cash')}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.paymentRadioButton,
                  selectedPaymentMethod === 'cash' && styles.paymentRadioButtonSelected,
                ]}>
                  {selectedPaymentMethod === 'cash' && <View style={styles.paymentRadioInner} />}
                </View>
                <Text style={[
                  styles.paymentMethodText,
                  selectedPaymentMethod === 'cash' && styles.paymentMethodTextSelected,
                ]}>
                  💵 Cash
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.paymentMethodOption,
                  selectedPaymentMethod === 'upi' && styles.paymentMethodOptionSelected,
                ]}
                onPress={() => handlePaymentMethodSelect('upi')}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.paymentRadioButton,
                  selectedPaymentMethod === 'upi' && styles.paymentRadioButtonSelected,
                ]}>
                  {selectedPaymentMethod === 'upi' && <View style={styles.paymentRadioInner} />}
                </View>
                <Text style={[
                  styles.paymentMethodText,
                  selectedPaymentMethod === 'upi' && styles.paymentMethodTextSelected,
                ]}>
                  📱 UPI
                </Text>
              </TouchableOpacity>
            </View>

            {/* Payment Confirmation Buttons */}
            {selectedPaymentMethod && (
              <View style={styles.paymentButtonsContainer} pointerEvents="auto">
                <TouchableOpacity
                  style={styles.paymentCancelButton}
                  onPress={() => {
                    setShowPaymentModal(false);
                    setSelectedPaymentMethod(null);
                    setPendingOrderId(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.paymentButtonText}>Cancel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={styles.paymentConfirmButton}
                  onPress={handleSlideToConfirmPayment}
                  activeOpacity={0.8}
                  disabled={!selectedPaymentMethod || !pendingOrderId}
                >
                  <Text style={styles.paymentButtonText}>
                    Yes,{'\n'}Completed
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            {/* #region agent log */}
            {selectedPaymentMethod && (() => {
              fetch('http://127.0.0.1:7242/ingest/eeefce4b-ab2c-454c-9d53-03a29d98d048',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'OrdersScreen.js:1730',message:'OrdersScreen: Rendering SlideToConfirm',data:{selectedPaymentMethod,pendingOrderId,disabled:!selectedPaymentMethod || !pendingOrderId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
              return null;
            })()}
            {/* #endregion */}
          </View>
        </View>
      </Modal>

      {/* OTP Verification Modal */}
      <Modal
        visible={showOtpModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          if (!otpVerified) {
            setShowOtpModal(false);
            setOtpInput('');
            setPendingOrderId(null);
            setWaitingForPhoto(false);
            setGeneratedOtp('');
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Verify OTP</Text>
            <Text style={styles.modalMessage}>
              Please enter the 6-digit OTP which is received on the customer app to the delivery.
            </Text>
            
            {/* Demo OTP Display (for testing - remove in production) */}
            <View style={styles.otpDemoBox}>
              <Text style={styles.otpDemoLabel}>Demo OTP (for testing):</Text>
              <Text style={styles.otpDemoValue}>{generatedOtp}</Text>
            </View>

            <TextInput
              style={styles.otpInput}
              placeholder="Enter 6-digit OTP"
              placeholderTextColor="#9CA3AF"
              value={otpInput}
              onChangeText={(text) => {
                // Only allow numeric input
                const numericText = text.replace(/[^0-9]/g, '');
                setOtpInput(numericText);
              }}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus={true}
              editable={!otpVerified}
            />

            {otpInput.length > 0 && otpInput.length < 6 && (
              <Text style={styles.otpHelperText}>
                Enter {6 - otpInput.length} more digit{6 - otpInput.length > 1 ? 's' : ''}
              </Text>
            )}

            {otpVerified && (
              <View style={styles.otpSuccessBox}>
                <Text style={styles.otpSuccessText}>✓ OTP Verified! Processing payment...</Text>
              </View>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setShowOtpModal(false);
                  setOtpInput('');
                  setPendingOrderId(null);
                  setGeneratedOtp('');
                  setOtpVerified(false);
                  setWaitingForPhoto(false);
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalButton,
                  styles.modalButtonConfirm,
                  (otpInput.trim().length !== 6 || otpVerified) && styles.modalButtonDisabled,
                ]}
                onPress={handleVerifyOtp}
                disabled={otpInput.trim().length !== 6 || otpVerified || !generatedOtp}
                activeOpacity={0.8}
              >
                <Text style={styles.modalButtonTextConfirm}>
                  {otpVerified ? 'Verifying...' : 'Verify OTP'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* OTP Verified Modal */}
      <Modal
        visible={showOtpVerifiedModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowOtpVerifiedModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>OTP Verified!</Text>
            <Text style={styles.modalMessage}>
              Payment confirmed. Now capture a geotagged photo as proof of delivery.
            </Text>
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonOrange, { width: '100%' }]}
                onPress={() => {
                  setShowOtpVerifiedModal(false);
                  // Photo capture will be shown in the UI now
                  // User needs to tap the "Capture Geotagged Photo" button
                }}
              >
                <Text style={styles.modalButtonTextOrange}>Capture Photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* DONE Confirmation Modal (for Cash payments) */}
      <Modal
        visible={showDoneModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowDoneModal(false);
          setSelectedPaymentMethod(null);
          sliderPosition.setValue(0);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>DONE</Text>
            <Text style={styles.modalMessage}>
              Delivery completed successfully! Payment received via Cash 💵
            </Text>
            <Text style={styles.sliderInstruction}>
              Swipe right → Payment Done | Swipe left → Payment Not Done
            </Text>
            
            {/* Swipeable Slider */}
            <View style={styles.sliderContainer}>
              <View style={styles.sliderTrack}>
                <PanGestureHandler
                  onGestureEvent={Animated.event(
                    [{ nativeEvent: { translationX: sliderPosition } }],
                    { 
                      useNativeDriver: true,
                      listener: (event) => {
                        const { translationX } = event.nativeEvent;
                        const sliderWidth = 280;
                        // Clamp the translation
                        if (translationX > sliderWidth / 2) {
                          sliderPosition.setValue(sliderWidth / 2);
                        } else if (translationX < -sliderWidth / 2) {
                          sliderPosition.setValue(-sliderWidth / 2);
                        }
                      }
                    }
                  )}
                  onHandlerStateChange={(event) => {
                    const { translationX, state } = event.nativeEvent;
                    const sliderWidth = 280;
                    
                    if (state === State.END) {
                      const threshold = 100;
                      
                      if (translationX > threshold) {
                        // Swipe right - Payment done
                        Animated.spring(sliderPosition, {
                          toValue: sliderWidth / 2,
                          useNativeDriver: true,
                          tension: 50,
                          friction: 7,
                        }).start(() => {
                          setTimeout(() => {
                            setShowDoneModal(false);
                            setSelectedPaymentMethod(null);
                            sliderPosition.setValue(0);
                          }, 300);
                        });
                      } else if (translationX < -threshold) {
                        // Swipe left - Payment not done
                        Animated.spring(sliderPosition, {
                          toValue: -sliderWidth / 2,
                          useNativeDriver: true,
                          tension: 50,
                          friction: 7,
                        }).start(() => {
                          setTimeout(() => {
                            setShowDoneModal(false);
                            setSelectedPaymentMethod(null);
                            sliderPosition.setValue(0);
                          }, 300);
                        });
                      } else {
                        // Return to center if not enough swipe
                        Animated.spring(sliderPosition, {
                          toValue: 0,
                          useNativeDriver: true,
                          tension: 50,
                          friction: 7,
                        }).start();
                      }
                    }
                  }}
                >
                  <Animated.View
                    style={[
                      styles.cashButton,
                      {
                        transform: [{ translateX: sliderPosition }],
                      },
                    ]}
                  >
                    <Text style={styles.cashButtonText}>💵 CASH</Text>
                  </Animated.View>
                </PanGestureHandler>
              </View>
              <View style={styles.sliderLabels}>
                <Text style={styles.sliderLabelLeft}>← Not Done</Text>
                <Text style={styles.sliderLabelRight}>Done →</Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Alert Modal with Green OK Button */}
      <Modal
        visible={showCustomAlert}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowCustomAlert(false);
          if (customAlertOnPress) {
            customAlertOnPress();
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{customAlertTitle}</Text>
            <Text style={styles.modalMessage}>{customAlertMessage}</Text>
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm, { width: '100%' }]}
                onPress={() => {
                  setShowCustomAlert(false);
                  if (customAlertOnPress) {
                    customAlertOnPress();
                  }
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.modalButtonTextConfirm}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#F9FAFB',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    color: '#111827',
  },
  valueText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    color: '#111827',
  },
  bodyText: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 12,
    color: '#6B7280',
  },
  dataSourceText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
    marginBottom: 4,
    fontStyle: 'italic',
  },
  listContent: {
    marginTop: 12,
    paddingBottom: 16,
  },
  card: {
    marginBottom: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FEF3C7', // soft yellow
    borderWidth: 1,
    borderColor: '#FBBF24',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  cardLine: {
    marginTop: 4,
    fontSize: 14,
    color: '#374151',
  },
  cardMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#6B7280',
  },
  reviewBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  reviewRating: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  reviewText: {
    marginTop: 4,
    fontSize: 13,
    color: '#166534',
  },
  proofSection: {
    marginTop: 10,
  },
  proofImage: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#F3F4F6',
  },
  proofButton: {
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F97316', // Orange color
    alignItems: 'center',
  },
  proofButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  proofHint: {
    marginTop: 8,
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  photoReadyHint: {
    marginTop: 6,
    fontSize: 13,
    color: '#16A34A',
    textAlign: 'center',
    fontWeight: '600',
  },
  completedBadge: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#4ADE80',
    alignItems: 'center',
  },
  completedBadgeText: {
    fontSize: 14,
    color: '#166534',
    fontWeight: '700',
  },
  locationInfoBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#F97316', // Orange background
    borderWidth: 1,
    borderColor: '#EA580C', // Darker orange border
  },
  locationInfoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000', // Black text
    marginBottom: 6,
  },
  locationInfoText: {
    fontSize: 12,
    color: '#000000', // Black text
    marginTop: 2,
    fontFamily: 'monospace',
  },
  radioSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioButtonChecked: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  radioButtonDisabled: {
    borderColor: '#D1D5DB',
    opacity: 0.5,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  radioLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  radioButtonMissed: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioButtonMissedChecked: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  radioInnerMissed: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    color: '#4B5563',
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButtonContainer: {
    width: '100%',
    alignItems: 'center',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#EF4444', // Red
  },
  modalButtonConfirm: {
    backgroundColor: '#16A34A', // Green
  },
  modalButtonOrange: {
    backgroundColor: '#F97316', // Orange
  },
  modalButtonTextCancel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalButtonTextConfirm: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalButtonTextOrange: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#D1D5DB',
  },
  paymentMethodContainer: {
    marginBottom: 24,
    gap: 12,
  },
  paymentMethodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  paymentMethodOptionSelected: {
    borderColor: '#16A34A',
    backgroundColor: '#ECFDF3',
  },
  paymentRadioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  paymentRadioButtonSelected: {
    backgroundColor: '#16A34A',
    borderColor: '#16A34A',
  },
  paymentRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  paymentMethodText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
  },
  paymentMethodTextSelected: {
    color: '#16A34A',
    fontWeight: '700',
  },
  otpInput: {
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 4,
    color: '#111827',
    marginBottom: 8,
    backgroundColor: '#F0FDF4',
  },
  otpHelperText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  otpDemoBox: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FBBF24',
  },
  otpDemoLabel: {
    fontSize: 12,
    color: '#92400E',
    marginBottom: 4,
    fontWeight: '600',
  },
  otpDemoValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#92400E',
    textAlign: 'center',
    letterSpacing: 2,
  },
  otpSuccessBox: {
    backgroundColor: '#ECFDF3',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  otpSuccessText: {
    fontSize: 14,
    color: '#166534',
    fontWeight: '600',
    textAlign: 'center',
  },
  // Tower/Floor/Flat Selection Styles
  selectionContainer: {
    flex: 1,
    marginTop: 12,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  horizontalScroll: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  apartmentButton: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 2,
    borderColor: '#93C5FD',
    marginRight: 12,
    minWidth: 140,
    alignItems: 'center',
  },
  apartmentButtonSelected: {
    backgroundColor: '#3B82F6',
    borderColor: '#2563EB',
  },
  apartmentButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E40AF',
    textAlign: 'center',
  },
  apartmentButtonTextSelected: {
    color: '#FFFFFF',
  },
  apartmentButtonSubtext: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 4,
    textAlign: 'center',
  },
  apartmentButtonSubtextSelected: {
    color: '#FFFFFF',
    opacity: 0.9,
  },
  // Apartment Complex Selection Styles (matching DashboardScreen)
  apartmentSection: {
    marginBottom: 20,
    marginTop: 12,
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
  emptyApartmentBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
  },
  emptyApartmentText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  towerButton: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    marginRight: 12,
    minWidth: 120,
    alignItems: 'center',
  },
  towerButtonSelected: {
    backgroundColor: '#F97316',
    borderColor: '#EA580C',
  },
  towerButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  towerButtonTextSelected: {
    color: '#FFFFFF',
  },
  towerButtonSubtext: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  towerButtonSubtextSelected: {
    color: '#FFFFFF',
    opacity: 0.9,
  },
  floorButton: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#FBBF24',
    marginRight: 10,
    minWidth: 100,
    alignItems: 'center',
  },
  floorButtonSelected: {
    backgroundColor: '#F97316',
    borderColor: '#EA580C',
  },
  floorButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
  },
  floorButtonTextSelected: {
    color: '#FFFFFF',
  },
  floorButtonSubtext: {
    fontSize: 11,
    color: '#A16207',
    marginTop: 4,
  },
  floorButtonSubtextSelected: {
    color: '#FFFFFF',
    opacity: 0.9,
  },
  flatCard: {
    marginBottom: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  flatInfo: {
    flex: 1,
    marginLeft: 4,
  },
  flatNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  flatAddress: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 2,
  },
  orderId: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FBBF24',
  },
  statusBadgeCompleted: {
    backgroundColor: '#ECFDF3',
    borderColor: '#4ADE80',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  statusTextCompleted: {
    color: '#166534',
  },
  instructionBox: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FBBF24',
    alignItems: 'center',
  },
  instructionText: {
    fontSize: 14,
    color: '#92400E',
    fontWeight: '600',
    textAlign: 'center',
  },
  selectedApartmentInfo: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  selectedApartmentLabel: {
    fontSize: 12,
    color: '#1E40AF',
    fontWeight: '600',
    marginBottom: 4,
  },
  selectedApartmentName: {
    fontSize: 16,
    color: '#1E40AF',
    fontWeight: '700',
    marginBottom: 2,
  },
  selectedApartmentCity: {
    fontSize: 12,
    color: '#3B82F6',
  },
  deliveryStatsContainer: {
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FBBF24',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#92400E',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 16,
    color: '#92400E',
    fontWeight: '700',
  },
  statValueRemaining: {
    color: '#DC2626',
    fontSize: 18,
  },
  missedBadge: {
    marginLeft: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignSelf: 'flex-start',
  },
  missedBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  sliderInstruction: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  sliderContainer: {
    width: '100%',
    marginTop: 8,
    marginBottom: 8,
  },
  sliderTrack: {
    width: '100%',
    height: 60,
    backgroundColor: '#E5E7EB',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
    // Ensure touch events work
    pointerEvents: 'box-none',
  },
  cashButton: {
    position: 'absolute',
    width: 140,
    height: 55,
    backgroundColor: '#16A34A',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
  },
  
  cashButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  
  sliderThumb: {
    position: 'absolute',
    width: 120,
    height: 50,
    backgroundColor: '#16A34A',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
    left: '50%',
    marginLeft: -60, // Half of thumb width (120/2) to center it initially
    minWidth: 120,
    minHeight: 50,
    // Ensure it's touchable
    pointerEvents: 'auto',
  },
  sliderThumbText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  paymentButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
    gap: 16,
  },
  paymentCancelButton: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
  },
  paymentConfirmButton: {
    flex: 1,
    backgroundColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
  },
  paymentButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  sliderLabelLeft: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
  },
  sliderLabelRight: {
    fontSize: 12,
    color: '#16A34A',
    fontWeight: '600',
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
});

