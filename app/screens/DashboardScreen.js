import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { fetchApartmentComplexes } from '../services/deliveryService';
import { supabase } from '../services/supabase';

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
const PARTNER_ID = 'a3635b2a-3860-4290-a7cf-d6a6d08aee66';

// Time slot constants
const TIME_SLOTS = [
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
];

// Helper function to get today's date in YYYY-MM-DD format
const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper function to check if delivery slot matches time slot
const matchesTimeSlot = (deliverySlot, timeSlot) => {
  try {
    if (!deliverySlot || !timeSlot || typeof deliverySlot !== 'string' || typeof timeSlot !== 'string') {
      return false;
    }
    if (deliverySlot === timeSlot) return true;
    
    // Extract hours from time slot (e.g., "10:00 AM - 12:00 PM" -> 10, 12)
    const match = timeSlot.match(/(\d+):\d+\s*(AM|PM)\s*-\s*(\d+):\d+\s*(AM|PM)/);
    if (!match || match.length < 5) return false;
    
    let startHour = parseInt(match[1], 10);
    let endHour = parseInt(match[3], 10);
    
    if (isNaN(startHour) || isNaN(endHour)) return false;
    
    // Convert to 24-hour format
    if (match[2] === 'PM' && startHour !== 12) startHour += 12;
    if (match[4] === 'PM' && endHour !== 12) endHour += 12;
    if (match[2] === 'AM' && startHour === 12) startHour = 0;
    if (match[4] === 'AM' && endHour === 12) endHour = 0;
    
    // Check delivery_slot field
    if (deliverySlot.includes('Morning') || deliverySlot.includes('8-12')) {
      return startHour === 10 && endHour === 12;
    }
    if (deliverySlot.includes('Afternoon') || deliverySlot.includes('12-4')) {
      return (startHour === 12 && endHour === 14) || (startHour === 14 && endHour === 16);
    }
    if (deliverySlot.includes('Evening') || deliverySlot.includes('4-8')) {
      return (startHour === 14 && endHour === 16) || (startHour === 16 && endHour === 18);
    }
    
    // Check if delivery slot matches format like "10-12"
    const slotMatch = deliverySlot.match(/(\d+)-(\d+)/);
    if (slotMatch && slotMatch.length >= 3) {
      const slotStart = parseInt(slotMatch[1], 10);
      const slotEnd = parseInt(slotMatch[2], 10);
      if (!isNaN(slotStart) && !isNaN(slotEnd)) {
        return slotStart === startHour && slotEnd === endHour;
      }
    }
    
    return false;
  } catch (error) {
    console.error('Error in matchesTimeSlot:', error);
    return false;
  }
};

// Helper function to match delivery to apartment complex
const matchesApartmentComplex = (delivery, apartment) => {
  try {
    if (!apartment || !delivery || typeof apartment !== 'object' || typeof delivery !== 'object') {
      return false;
    }
    
    const buildingName = (delivery.building_name || '').toString().toLowerCase().trim();
    const apartmentName = (apartment.name || '').toString().toLowerCase().trim();
    
    if (!buildingName || !apartmentName || buildingName.length === 0 || apartmentName.length === 0) {
      return false;
    }
    
    // Exact match
    if (buildingName === apartmentName) return true;
    
    // Flexible matching with includes
    if (apartmentName.length >= 2 && buildingName.includes(apartmentName)) return true;
    if (buildingName.length >= 2 && apartmentName.includes(buildingName)) return true;
    
    return false;
  } catch (error) {
    console.error('Error in matchesApartmentComplex:', error);
    return false;
  }
};

export default function DashboardScreen() {
  const navigation = useNavigation();
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);

  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [supabaseDeliveries, setSupabaseDeliveries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch orders for today
  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      const today = getTodayDate();
      
      console.log('🔄 Fetching orders for partner:', PARTNER_ID, 'on date:', today);
      
      const { data, error } = await supabase
        .from('orders')
        .select('*, addresses(*)')
        .eq('delivery_partner_id', PARTNER_ID)
        .eq('delivery_date', today)
        .in('status', ['pending', 'confirmed', 'processing', 'delivered']);
      
      if (error) {
        console.error('❌ Error fetching orders:', error);
        setSupabaseDeliveries([]);
        return;
      }
      
      // Transform orders to include address data
      const transformedOrders = (data || []).map((order) => {
        // Handle addresses as array or object
        const addressData = Array.isArray(order.addresses) 
          ? (order.addresses.length > 0 ? order.addresses[0] : null)
          : (order.addresses || null);
        
        return {
          id: order.order_id || order.id || `order-${Date.now()}`,
          order_id: order.order_id || order.id,
          order_number: order.order_number || null,
          customer: order.recipient_name || addressData?.contact_name || 'Unknown Customer',
          delivery_slot: order.delivery_slot || null,
          delivery_date: order.delivery_date || null,
          status: order.status || 'pending',
          rating: order.rating || null,
          complex_id: addressData?.complex_id || null,
          // Address details
          building_name: addressData?.building_name || null,
          tower: addressData?.tower || null,
          floor_number: addressData?.floor_number || null,
          room_number: addressData?.room_number || null,
          city: addressData?.city || null,
          pincode: addressData?.pincode || null,
          // Full address object for navigation
          address: addressData || {},
        };
      });
      
      console.log('✅ Loaded orders:', transformedOrders.length);
      setSupabaseDeliveries(transformedOrders);
    } catch (error) {
      console.error('❌ Error in loadOrders:', error);
      setSupabaseDeliveries([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Load apartment complexes
  const loadApartmentComplexes = useCallback(async () => {
    try {
      const complexes = await fetchApartmentComplexes();
      setApartmentComplexes(complexes || []);
      console.log('✅ Loaded apartment complexes:', complexes?.length || 0);
    } catch (error) {
      console.error('❌ Error loading apartment complexes:', error);
      setApartmentComplexes([]);
    }
  }, []);

  // Load completed deliveries from AsyncStorage
  const loadCompletedDeliveries = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(COMPLETED_STORAGE_KEY);
      if (stored) {
        const completed = JSON.parse(stored);
        setCompletedDeliveries(Array.isArray(completed) ? completed : []);
      } else {
        setCompletedDeliveries([]);
      }
    } catch (error) {
      console.error('Error loading completed deliveries:', error);
      setCompletedDeliveries([]);
    }
  }, []);

  // Filter orders based on selected time slot and apartment
  const filteredOrders = useMemo(() => {
    if (!supabaseDeliveries || !Array.isArray(supabaseDeliveries)) {
      return [];
    }
    
    const selectedApartment = selectedApartmentId
      ? apartmentComplexes.find((c) => c?.complex_id === selectedApartmentId)
      : null;
    
    return supabaseDeliveries.filter((order) => {
      if (!order) return false;
      
      const matchesSlot = selectedTimeSlot
        ? matchesTimeSlot(order.delivery_slot, selectedTimeSlot)
        : true;
      
      const matchesApartment = selectedApartmentId
        ? (order.complex_id === selectedApartmentId || matchesApartmentComplex(order, selectedApartment))
        : true;
      
      return matchesSlot && matchesApartment;
    });
  }, [supabaseDeliveries, selectedTimeSlot, selectedApartmentId, apartmentComplexes]);

  // Calculate stats from filtered orders
  const stats = useMemo(() => {
    const ordersList = filteredOrders || [];
    const total = ordersList.length || 0;
    const completed = ordersList.filter((order) => {
      if (!order) return false;
      return completedDeliveries.includes(order.id) || 
             completedDeliveries.includes(order.order_id) || 
             order.status === 'delivered';
    }).length || 0;
    const pending = Math.max(0, total - completed);
    // On-time calculation - if rating exists, consider it on-time
    const onTime = ordersList.filter((order) => {
      if (!order) return false;
      const isCompleted = completedDeliveries.includes(order.id) || 
                         completedDeliveries.includes(order.order_id) || 
                         order.status === 'delivered';
      return isCompleted && (order.rating != null && order.rating !== undefined);
    }).length || 0;
    const onTimePercentage = completed > 0 ? Math.round((onTime / completed) * 100) : 0;
    
    return { 
      total: total || 0, 
      completed: completed || 0, 
      pending: pending || 0, 
      onTimePercentage: onTimePercentage || 0 
    };
  }, [filteredOrders, completedDeliveries]);

  // Load data function - memoized to prevent unnecessary re-renders
  const loadData = useCallback(async () => {
    await Promise.all([
      loadCompletedDeliveries(),
      loadApartmentComplexes(),
      loadOrders(),
    ]);
  }, [loadCompletedDeliveries, loadApartmentComplexes, loadOrders]);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reload data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Handle refresh
  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData();
  }, [loadData]);

  return (
    <SafeAreaView style={styles.safeArea}>

      <ImageBackground
        source={require('../assets/images/login_page_background_banner.png')}
        style={styles.background}
        resizeMode="cover"
      >
        <View pointerEvents="none" style={styles.overlay} />
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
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
        {/* Header */}

        <View style={styles.header}>
          <Text style={styles.greeting}>Welcome, Partner 👋</Text>
          <Text style={styles.subText}>Here is your performance for today.</Text>
        </View>


        {/* Time Slot Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Delivery Time Slot</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalScrollContent}
          >
            {TIME_SLOTS.map((slot) => {
              const isSelected = selectedTimeSlot === slot;

              return slot ? (
                <TouchableOpacity
                  key={slot}
                  style={[styles.timeSlotCard, isSelected && styles.timeSlotCardSelected]}
                  onPress={() => setSelectedTimeSlot(isSelected ? null : slot)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.timeSlotText, isSelected && styles.timeSlotTextSelected]}>
                    {slot}
                  </Text>
                </TouchableOpacity>
              ) : null;
            })}
          </ScrollView>
        </View>

        {/* Apartment Complex Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Apartment Complex</Text>
          {isLoading && apartmentComplexes.length === 0 ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3B82F6" />
              <Text style={styles.loadingText}>Loading apartments...</Text>
            </View>
          ) : apartmentComplexes.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.horizontalScroll}
              contentContainerStyle={styles.horizontalScrollContent}
            >
              {/* All button */}
              <TouchableOpacity
                style={[styles.apartmentCard, !selectedApartmentId && styles.apartmentCardSelected]}
                onPress={() => setSelectedApartmentId(null)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.apartmentName,
                    !selectedApartmentId && styles.apartmentNameSelected,
                  ]}
                >
                  All
                </Text>
                <Text
                  style={[
                    styles.apartmentCity,
                    !selectedApartmentId && styles.apartmentCitySelected,
                  ]}
                >
                  All Cities
                </Text>
              </TouchableOpacity>

              {apartmentComplexes.map((apartment) => {
                if (!apartment || !apartment.complex_id) return null;

                const isSelected = selectedApartmentId === apartment.complex_id;

                return (
                  <TouchableOpacity
                    key={apartment.complex_id}
                    style={[styles.apartmentCard, isSelected && styles.apartmentCardSelected]}
                    onPress={() => setSelectedApartmentId(isSelected ? null : apartment.complex_id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.apartmentName, isSelected && styles.apartmentNameSelected]}>
                      {apartment.name}
                    </Text>
                    {apartment.city && (
                      <Text
                        style={[
                          styles.apartmentCity,
                          isSelected && styles.apartmentCitySelected,
                        ]}
                      >
                        {apartment.city}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No apartment complexes found</Text>
            </View>
          )}
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[styles.statCard, styles.statCardOrange]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'total',
                    filter: 'total',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>Total Deliveries</Text>
              <Text style={styles.statValue}>{stats?.total ?? 0}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.statCard, styles.statCardGreen]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'completed',
                    filter: 'completed',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>Completed</Text>
              <Text style={styles.statValue}>{stats?.completed ?? 0}</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[styles.statCard, styles.statCardYellow]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'pending',
                    filter: 'pending',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>Pending</Text>
              <Text style={styles.statValue}>{stats?.pending ?? 0}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.statCard, styles.statCardDark]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'onTime',
                    filter: 'onTime',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>On-time %</Text>
              <Text style={styles.statValue}>{stats?.onTimePercentage ?? 0}%</Text>
            </TouchableOpacity>
          </View>
        </View>
        </ScrollView>
      </ImageBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.12)',
  },
  scrollView: {
    backgroundColor: 'transparent',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: 'transparent',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 4,
  },
  subText: {
    fontSize: 14,
    color: '#666666',
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 12,
  },
  horizontalScroll: {
    marginHorizontal: -16,
  },
  horizontalScrollContent: {
    paddingHorizontal: 16,
    paddingRight: 16,
  },
  timeSlotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minWidth: 160,
    alignItems: 'center',
  },
  timeSlotCardSelected: {
    backgroundColor: '#3B82F6', // Bright blue for selected
    borderColor: '#3B82F6',
  },
  timeSlotText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000000ff',
  },
  timeSlotTextSelected: {
    color: '#FFFFFF',
  },
  apartmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginRight: 12,
    borderWidth: 2,
    borderColor: '#E5E5E5',
    minWidth: 160,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  apartmentCardSelected: {
    backgroundColor: '#3B82F6', // Bright blue for selected
    borderColor: '#3B82F6',
  },
  apartmentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333333',
    marginBottom: 4,
  },
  apartmentNameSelected: {
    color: '#FFFFFF',
  },
  apartmentCity: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 4,
  },
  apartmentCitySelected: {
    color: '#FFFFFF', // White text when selected (Spotify-inspired)
    opacity: 0.9,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#666666',
  },
  emptyContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#808080',
  },
  statsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statCardOrange: {
    backgroundColor: '#FF6B35',
  },
  statCardGreen: {
    backgroundColor: '#10B981',
  },
  statCardYellow: {
    backgroundColor: '#F59E0B',
  },
  statCardDark: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  statLabel: {
    fontSize: 13,
    color: '#090909ff',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#000000ff',
  },
});
