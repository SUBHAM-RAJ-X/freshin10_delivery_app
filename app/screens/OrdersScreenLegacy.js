  import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import SlideToConfirm from '../components/SlideToConfirm';
import { fetchApartmentComplexes, fetchDeliveries, saveDeliveryProof, updateDeliveryStatus, uploadDeliveryPhoto } from '../services/deliveryService';
import { testSupabaseConnection } from '../services/supabase';

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const PHOTOS_STORAGE_KEY = '@freshin10_delivery_photos';
const MISSED_DELIVERIES_KEY = '@freshin10_missed_deliveries';
const PARTNER_ID = 'a3635b2a-3860-4290-a7cf-d6a6d08aee66';

export default function OrdersScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const params = route.params || {};

    const filterType = params.filterType || params.filter || 'total';
    const count = params.count ?? null;
    const percentage = params.percentage ?? null;
    const selectedApartmentIdFromParams = params.selectedApartmentId || null;
    const selectedTimeSlotFromParams = params.selectedTimeSlot || null;

    const hideTopSummary = !!params.hideTopSummary;

    const filter = filterType;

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
  // Note: Payment slider now uses SlideToConfirm component (no local state needed)
  // Apartment/Tower/Floor/Flat selection state
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [selectedTower, setSelectedTower] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  // Supabase data state
  const [supabaseDeliveries, setSupabaseDeliveries] = useState([]);
  const [isLoadingDeliveries, setIsLoadingDeliveries] = useState(false);
  const [useSupabaseData, setUseSupabaseData] = useState(false);

  useEffect(() => {
    if (!selectedApartmentIdFromParams) return;
    if (!Array.isArray(apartmentComplexes) || apartmentComplexes.length === 0) return;

    const match = apartmentComplexes.find((c) => c?.complex_id === selectedApartmentIdFromParams) || null;
    setSelectedApartment(match);
    setSelectedTower(null);
    setSelectedFloor(null);
  }, [selectedApartmentIdFromParams, apartmentComplexes]);

  // Transform Supabase delivery data to match app format
  const transformSupabaseDelivery = (delivery) => {
    // The fetchDeliveries function already returns data in the correct format
    // This function ensures compatibility and handles edge cases
    return {
      id: delivery.id || delivery.order_id || `ORD-${delivery.id}`,
      order_id: delivery.order_id || delivery.id,
      order_number: delivery.order_number || null,
      customer: delivery.customer_name || delivery.customer || 'Unknown Customer',
      customer_name: delivery.customer_name || delivery.customer || 'Unknown Customer',
      // Apartment details
      tower: delivery.tower || null,
      floor: delivery.floor || (delivery.floor_number ? parseInt(delivery.floor_number) : null) || null,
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
      // Status information
      status: delivery.delivery_status || delivery.status || 'pending',
      delivery_status: delivery.delivery_status || 'pending',
      order_status: delivery.order_status || 'pending',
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
  const loadDeliveriesFromSupabase = async () => {
    try {
      setIsLoadingDeliveries(true);
      console.log('🔄 OrdersScreen: Starting to load deliveries from Supabase...');
      
      const deliveries = await fetchDeliveries();
      console.log('📦 OrdersScreen: Received deliveries from fetchDeliveries:', deliveries?.length || 0);
      
      if (deliveries && deliveries.length > 0) {
        console.log('✅ OrdersScreen: Deliveries already transformed, using directly');
        console.log('📋 OrdersScreen: Sample delivery:', deliveries && deliveries.length > 0 ? deliveries[0] : null);
        // Data is already transformed in fetchDeliveries, no need to transform again
        setSupabaseDeliveries(deliveries || []);
        setUseSupabaseData(true);
        console.log('✅ OrdersScreen: Using Supabase data');
      } else {
        console.log('⚠️ OrdersScreen: No deliveries found, using demo data');
        // No data from Supabase, use demo data
        setUseSupabaseData(false);
      }
    } catch (error) {
      console.error('❌ OrdersScreen: Error loading deliveries from Supabase:', error);
      console.error('Error stack:', error.stack);
      console.error('Error details:', JSON.stringify(error, null, 2));
      // Fallback to demo data on error
      setUseSupabaseData(false);
    } finally {
      setIsLoadingDeliveries(false);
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

  // Reload when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadCompletedDeliveries();
      loadPhotos();
      loadMissedDeliveries();
      loadApartmentComplexes();
      loadDeliveriesFromSupabase();
    }, [selectedApartmentIdFromParams])
  );

  // Use Supabase data if available, otherwise use demo data
  const allDeliveries = useSupabaseData && supabaseDeliveries.length > 0 
    ? supabaseDeliveries 
    : [
        {
          id: 'ORD-1001',
          customer: 'Amit Verma',
          tower: 'A',
          floor: 15,
          flat: '1501',
          wing: 'East',
          block: '1',
          building_name: 'DLF Westend Heights',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1002',
          customer: 'Neha Singh',
          tower: 'A',
          floor: 14,
          flat: '1403',
          wing: 'East',
          block: '1',
          building_name: 'DLF Westend Heights',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1003',
          customer: 'Rahul Mehta',
          tower: 'B',
          floor: 10,
          flat: '1002',
          wing: 'Central',
          block: '2',
          rating: 5,
          review: 'Super fast, very polite. Fruits arrived perfectly fresh.',
          building_name: 'DLF Westend Heights',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1004',
          customer: 'Priya Nair',
          tower: 'C',
          floor: 8,
          flat: '803',
          wing: 'West',
          block: '3',
          rating: 4,
          review: 'On time and accurate order. Could improve packaging slightly.',
          building_name: 'Prestige Song of the South',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1005',
          customer: 'Raj Verma',
          tower: 'G',
          floor: 29,
          flat: '2901',
          wing: 'West',
          block: '6',
          building_name: 'Prestige Song of the South',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1006',
          customer: 'Raj Aditya',
          tower: 'C',
          floor: 39,
          flat: '3903',
          wing: 'North',
          block: '2',
          building_name: 'Prestige Song of the South',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1007',
          customer: 'Raj Raju',
          tower: 'G',
          floor: 40,
          flat: '4003',
          wing: 'South',
          block: '10',
          building_name: 'SNN Raj Lakeview',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1008',
          customer: 'Raj Raju panjabi',
          tower: 'A',
          floor: 10,
          flat: '1003',
          wing: 'South',
          block: '10',
          building_name: 'SNN Raj Lakeview',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1009',
          customer: 'Raj Raju Jain',
          tower: 'A',
          floor: 10,
          flat: '1004',
          wing: 'South',
          block: '10',
          building_name: 'SNN Raj Lakeview',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1010',
          customer: 'Raj Raju Marathi',
          tower: 'A',
          floor: 11,
          flat: '1103',
          wing: 'South',
          block: '10',
          building_name: 'SNN Raj Lakeview',
          city: 'Bengaluru',
        },
        {
          id: 'ORD-1011',
          customer: 'Raj Raju Gujarati',
          tower: 'D',
          floor: 1,
          flat: '103',
          wing: 'East',
          block: '50',
          building_name: 'SNN Raj Lakeview',
          city: 'Bengaluru',
        },
        {
        id: 'ORD-1012',
        customer: 'Raj Raju Gaikwad ',
        tower: 'E',
        floor: 4,
        flat: '403',
        wing: 'East',
        block: '50',
        building_name: 'DLF Westend Heights',
        city: 'Bengaluru',
      },
      {
        id: 'ORD-1013',
        customer: 'Raj Raju Kannad',
        tower: 'F',
        floor: 5,
        flat: '503',
        wing: 'East',
        block: '50',
        building_name: 'DLF Westend Heights',
        city: 'Bengaluru',
      },
      {
      id: 'ORD-1014',
      customer: 'Raj Raju Marathi',
      tower: 'G',
      floor: 6,
      flat: '601',
      wing: 'West',
      block: '10',
      building_name: 'Prestige Song of the South',
      city: 'Bengaluru',
    },
    {
      id: 'ORD-1015',
      customer: 'Raj Raju panwari',
      tower: 'G',
      floor: 6,
      flat: '602',
      wing: 'West',
      block: '10',
      building_name: 'dlf westend heights',
      city: 'Bengaluru',
    },
   ];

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
      Alert.alert(
        'Delivery Marked as Missed',
        'This delivery has been marked as missed. You will be redirected to the apartment complexes section to double-check.',
        [
          {
            text: 'OK',
            onPress: () => {
              // Navigate to Dashboard (apartment complexes section)
              navigation.navigate('Dashboard');
            },
          },
        ]
      );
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
      'Deliveries matching this filter will be shown here.';

    if (filterType === 'completed') {
      title = 'Completed Deliveries';
      description = 'Deliveries you have marked as completed.';
    } else if (filterType === 'pending') {
      title = 'Pending Deliveries';
      description = 'Deliveries still pending completion.';
    } else if (filterType === 'onTime') {
      title = 'On-time Performance';
      description = 'Deliveries completed on time with customer reviews.';
    } else if (filterType === 'total') {
      title = 'Total Deliveries';
      description = 'Mark deliveries as completed using the radio buttons. Complete them in order.';
    }

  // Helper function to strictly match delivery to apartment complex
  // Each order should belong to only one apartment complex
  // REQUIRES building_name to match - no fallback to city matching
  const matchesApartmentComplex = (delivery, apartment) => {
    if (!apartment || !delivery) return false;
    
    const buildingName = (delivery.building_name || '').toLowerCase().trim();
    const apartmentName = (apartment.name || '').toLowerCase().trim();
    
    // STRICT: Must have building_name to match
    if (!buildingName || !apartmentName) return false;
    
    // Exact match (most reliable)
    if (buildingName === apartmentName) return true;
    
    // Building name contains apartment name (e.g., "DLF Westend Heights" contains "DLF")
    // But only if apartment name is a significant part (at least 3 characters)
    if (apartmentName.length >= 3 && buildingName.includes(apartmentName)) return true;
    
    // Apartment name contains building name (e.g., "DLF Westend Heights" contains "DLF Westend")
    // But only if building name is a significant part (at least 3 characters)
    if (buildingName.length >= 3 && apartmentName.includes(buildingName)) return true;
    
    // No match - order doesn't belong to this apartment
    return false;
  };

  // Helper function to get delivery count for an apartment complex
  const getApartmentDeliveryCount = (apartment) => {
    if (!apartment) return 0;
    return allDeliveries.filter((delivery) => matchesApartmentComplex(delivery, apartment)).length;
  };

  // Filter deliveries based on completion status
  let deliveriesToShow = [];
  if (filter === 'completed') {
    deliveriesToShow = allDeliveries.filter((d) => completedDeliveries.includes(d.id));
  } else if (filter === 'pending') {
    deliveriesToShow = allDeliveries.filter((d) => !completedDeliveries.includes(d.id));
  } else if (filter === 'total') {
    deliveriesToShow = allDeliveries.filter((d) => !completedDeliveries.includes(d.id));
  } else if (filter === 'onTime') {
    deliveriesToShow = allDeliveries.filter((d) => d.rating != null && completedDeliveries.includes(d.id));
  }

  // Filter deliveries by selected apartment complex (applies to ALL filters when apartment is selected)
  if (selectedApartment) {
    deliveriesToShow = deliveriesToShow.filter((delivery) => {
      return matchesApartmentComplex(delivery, selectedApartment);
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
                  Alert.alert(
                    'Success!',
                    'OTP verified! Geotagged photo captured! Payment confirmed. Delivery marked as completed!',
                    [
                      {
                        text: 'OK',
                        onPress: () => {
                          // Stay on the same screen - UI will update automatically via state
                        },
                      },
                    ],
                  );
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
    // Handler for SlideToConfirm component - updates order status to PAID and DELIVERED
    const handleSlideToConfirmPayment = async () => {
      if (!selectedPaymentMethod || !pendingOrderId) return;

    try {
      // --- FIX: Map UI values to Database Constraints ---
      // DB accepts: 'cash-on-delivery', 'upi' (Lowercase)
      // UI uses: 'cash', 'upi'
      const dbPaymentMethod = selectedPaymentMethod === 'cash' ? 'cash-on-delivery' : 'upi';

      // Update order status to DELIVERED with payment information
      // Note: updateDeliveryStatus signature is (orderId, status, additionalData)
      const updateResult = await updateDeliveryStatus(
        pendingOrderId,
        'delivered',
        {
          payment_status: 'PAID',
          payment_method: dbPaymentMethod, // ✅ FIXED: Sends 'cash-on-delivery' or 'upi'
          notes: JSON.stringify({
            payment_method: dbPaymentMethod,
            payment_status: 'PAID',
            paid_at: new Date().toISOString(),
          }),
        }
      );

      if (updateResult) {
        // Close payment modal
        setShowPaymentModal(false);
        setSelectedPaymentMethod(null);
        
        // Show success message
        Alert.alert(
          'Payment Confirmed',
          `Payment received via ${selectedPaymentMethod === 'cash' ? 'Cash' : 'UPI'}. Order marked as DELIVERED.`,
          [
            {
              text: 'OK',
              onPress: () => {
                // Generate OTP and show OTP verification modal
                const otp = generateOtp();
                if (otp && otp.length === 6) {
                  setGeneratedOtp(otp);
                  setOtpInput('');
                  setOtpVerified(false);
                  setShowOtpModal(true);
                }
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', 'Failed to update order status. Please try again.');
      }
    } catch (error) {
      console.error('Error confirming payment:', error);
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
    const isCompleted = completedDeliveries.includes(item.id);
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
          {filterType === 'total' && (
            <View style={styles.radioSection}>
              <TouchableOpacity
                style={[
                  styles.radioButton,
                  isCompleted && styles.radioButtonChecked,
                  !canMarkComplete && !isCompleted && styles.radioButtonDisabled,
                ]}
                onPress={() => {
                  if (canMarkComplete) {
                    handleMarkCompleted(item?.id, index);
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
          {filterType === 'pending' && (
            <View style={styles.radioSection}>
              <TouchableOpacity
                style={[
                  styles.radioButtonMissed,
                  isMissed && styles.radioButtonMissedChecked,
                ]}
                onPress={() => {
                  if (isMissed) {
                    removeMissedDelivery(item?.id);
                  } else {
                    handleMarkAsMissed(item?.id);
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
          <Text style={styles.customerName}>{item?.customer}</Text>
          <Text style={styles.addressText}>{address}</Text>
          <View style={styles.orderMetaRow}>
            <Text style={styles.orderIdText}>Order: {item?.order_number || item?.id}</Text>
            {isMissed && (
              <View style={styles.missedBadge}>
                <Text style={styles.missedBadgeText}>MISSED</Text>
              </View>
            )}
          </View>
          {filterType === 'onTime' && showReview && (
            <View style={styles.reviewSection}>
              <Text style={styles.reviewText}>
                ⭐ {item?.rating}/5 — {item?.review || 'Customer left a review.'}
              </Text>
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
                onPress={() => handleCapturePhoto(item?.id)}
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

        {/* Floor Selection - Show only when tower is selected (and apartment if apartments exist) */}
        {((apartmentComplexes.length === 0 || selectedApartment) && selectedTower) && (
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
              const isCompleted = completedDeliveries.includes(delivery.id);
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
                          {isCompleted ? '✓ Delivered' : '⏳ Pending'}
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

  return (
    <View style={styles.container}>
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
      {!isLoadingDeliveries && !useSupabaseData && (
        <Text style={styles.dataSourceText}>📱 Using demo data</Text>
      )}
      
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
        if (filter === 'total' && !hideTopSummary) {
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
                <Text style={{ color: '#FFFFFF', marginTop: 2, fontSize: 12 }}>
                  Complex: {selectedApartmentIdFromParams ? (apartmentComplexes.find((c) => c?.complex_id === selectedApartmentIdFromParams)?.name || selectedApartmentIdFromParams) : 'All'}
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

      {filter === 'total' ? (
        renderTowerFloorFlatSelection()
      ) : (
        <FlatList
          data={deliveriesToShow}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => renderItem({ item, index })}
          contentContainerStyle={styles.listContent}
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

            {/* SlideToConfirm Component for Payment Confirmation */}
            {selectedPaymentMethod && (
              <View style={{ marginTop: 20 }} pointerEvents="auto">
                <SlideToConfirm
                  onConfirm={handleSlideToConfirmPayment}
                  onCancel={() => {
                    setShowPaymentModal(false);
                    setSelectedPaymentMethod(null);
                    setPendingOrderId(null);
                  }}
                  disabled={!selectedPaymentMethod || !pendingOrderId}
                  label={selectedPaymentMethod === 'cash' ? '💵 CASH' : '📱 UPI'}
                  confirmText="Confirm Payment →"
                  cancelText="← Cancel"
                />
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
              Payment received via {selectedPaymentMethod === 'cash' ? 'Cash 💵' : 'UPI 📱'}. Please enter the 6-digit OTP received by the customer to confirm delivery.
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
});

