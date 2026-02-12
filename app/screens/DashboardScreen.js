import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchApartmentComplexes, fetchOrders, PARTNER_ID } from '../services/deliveryService';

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

const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const TUTORIAL_STORAGE_KEY = '@freshin10_tutorial_seen_v1';

// Time slot constants
const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
];

const getTutorialSteps = (t) => [
  {
    title: t('tutorial.step1.title', 'tutorial'),
    body: t('tutorial.step1.description', 'tutorial'),
  },
  {
    title: t('tutorial.step2.title', 'tutorial'),
    body: t('tutorial.step2.description', 'tutorial'),
  },
  {
    title: t('tutorial.step3.title', 'tutorial'),
    body: t('tutorial.step3.description', 'tutorial'),
  },
  {
    title: t('tutorial.step4.title', 'tutorial'),
    body: t('tutorial.step4.description', 'tutorial'),
  },
];

// Helper function to get today's date in YYYY-MM-DD format
const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeSlotKey = (value) => {
  if (value == null) return '';
  return String(value)
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, '')
    .replace(/:00/g, '');
};

const SLOT_ALIASES = {
  '8-10': '08:00 AM - 10:00 AM',
  '08-10': '08:00 AM - 10:00 AM',
  '8am-10am': '08:00 AM - 10:00 AM',
  '08am-10am': '08:00 AM - 10:00 AM',
  '8:00am-10:00am': '08:00 AM - 10:00 AM',
  '08:00am-10:00am': '08:00 AM - 10:00 AM',
  '10-12': '10:00 AM - 12:00 PM',
  '10am-12pm': '10:00 AM - 12:00 PM',
  '10:00am-12:00pm': '10:00 AM - 12:00 PM',
  '12-2': '12:00 PM - 02:00 PM',
  '12-02': '12:00 PM - 02:00 PM',
  '12pm-2pm': '12:00 PM - 02:00 PM',
  '12:00pm-2:00pm': '12:00 PM - 02:00 PM',
  '2-4': '02:00 PM - 04:00 PM',
  '02-04': '02:00 PM - 04:00 PM',
  '2pm-4pm': '02:00 PM - 04:00 PM',
  '2:00pm-4:00pm': '02:00 PM - 04:00 PM',
  '4-6': '04:00 PM - 06:00 PM',
  '04-06': '04:00 PM - 06:00 PM',
  '4pm-6pm': '04:00 PM - 06:00 PM',
  '4:00pm-6:00pm': '04:00 PM - 06:00 PM',
};

const canonicalizeTimeSlot = (slot) => {
  const key = normalizeSlotKey(slot);
  if (!key) return '';
  const direct = TIME_SLOTS.find((s) => normalizeSlotKey(s) === key);
  if (direct) return direct;
  return SLOT_ALIASES[key] || String(slot).trim();
};

// Helper function to check if delivery slot matches time slot
const matchesTimeSlot = (deliverySlot, timeSlot) => {
  try {
    if (!timeSlot) return true;
    if (!deliverySlot) return false;

    const deliveryCanonical = canonicalizeTimeSlot(deliverySlot);
    const selectedCanonical = canonicalizeTimeSlot(timeSlot);

    return normalizeSlotKey(deliveryCanonical) === normalizeSlotKey(selectedCanonical);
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

const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

export default function DashboardScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t, toggleLanguage, isKannada } = useLanguage();
  
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);

  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [supabaseDeliveries, setSupabaseDeliveries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [ordersError, setOrdersError] = useState(null);
  const [apartmentsError, setApartmentsError] = useState(null);

  const [tutorialVisible, setTutorialVisible] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [legalSlug, setLegalSlug] = useState(null);
  const [legalLoading, setLegalLoading] = useState(false);
  const [legalError, setLegalError] = useState(null);
  const [legalContent, setLegalContent] = useState(null);

  const getFriendlyErrorMessage = useCallback((e) => {
    const code = e?.code || e?.error?.code || e?.cause?.code || null;
    if (code === '42501') {
      return 'Access restricted. Please check partner permissions.';
    }
    return e?.message || String(e);
  }, []);

  // Fetch orders for today
  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);
      const today = getTodayDate();
      console.log('🔄 Dashboard: Fetching orders...', {
        partnerId: PARTNER_ID,
        deliveryDate: today,
      });

      const result = await fetchOrders({ deliveryDate: today });
      const list = Array.isArray(result) ? result : [];

      const transformed = list.map((order) => {
        const address = normalizeAddress(order?.addresses);
        return {
          ...order,
          id: order?.order_id ?? null,
          complex_id: address?.complex_id ?? null,
          building_name:
            address?.apartment_complexes?.name ??
            address?.building_name ??
            order?.building_name ??
            null,
        };
      });

      console.table(
        transformed.map((o) => ({
          ID: o?.id ?? null,
          ComplexID: o?.complex_id ?? null,
          Slot: o?.delivery_slot ?? null,
          Status: o?.status ?? null,
          Rating: o?.rating ?? null,
        }))
      );

      console.log('✅ Dashboard: Loaded orders:', transformed.length);
      setSupabaseDeliveries(transformed);
    } catch (error) {
      console.error('❌ Error in loadOrders:', error);
      setOrdersError(getFriendlyErrorMessage(error));
      setSupabaseDeliveries([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [getFriendlyErrorMessage]);

  // Load apartment complexes
  const loadApartmentComplexes = useCallback(async () => {
    try {
      setApartmentsError(null);
      const complexes = await fetchApartmentComplexes();
      setApartmentComplexes(complexes || []);
      console.log('✅ Loaded apartment complexes:', complexes?.length || 0);
    } catch (error) {
      console.error('❌ Error loading apartment complexes:', error);
      setApartmentsError(getFriendlyErrorMessage(error));
      setApartmentComplexes([]);
    }
  }, [getFriendlyErrorMessage]);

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

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const seen = await AsyncStorage.getItem(TUTORIAL_STORAGE_KEY);
        if (!mounted) return;
        if (seen === '1') return;
        setTutorialStep(0);
        setTutorialVisible(true);
      } catch {
        if (!mounted) return;
        setTutorialStep(0);
        setTutorialVisible(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const closeTutorial = useCallback(async () => {
    setTutorialVisible(false);
    setTutorialStep(0);
    try {
      await AsyncStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const openTutorial = useCallback(() => {
    setTutorialStep(0);
    setTutorialVisible(true);
  }, []);

  const openLegal = useCallback((slug) => {
    setLegalModalVisible(true);
    setLegalSlug(slug);
    setLegalLoading(false);
    setLegalError(null);
    // Use frontend translations instead of fetching from Supabase
    setLegalContent({
      title: t(slug === 'privacy-policy' ? 'privacy' : 'refund', 'legal'),
      content: t(slug === 'privacy-policy' ? 'privacy' : 'refund', 'legal'),
    });
  }, [t]);

  const closeLegal = useCallback(() => {
    setLegalModalVisible(false);
    setLegalSlug(null);
    setLegalLoading(false);
    setLegalError(null);
    setLegalContent(null);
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

      const complexId = order?.complex_id ?? normalizeAddress(order?.addresses)?.complex_id ?? null;

      if (__DEV__ && selectedTimeSlot) {
        console.log('Slot Debug:', {
          dbSlot: order?.delivery_slot,
          selectedSlot: selectedTimeSlot,
          dbCanonical: canonicalizeTimeSlot(order?.delivery_slot),
          selectedCanonical: canonicalizeTimeSlot(selectedTimeSlot),
        });
      }

      const matchesSlot = selectedTimeSlot ? matchesTimeSlot(order.delivery_slot, selectedTimeSlot) : true;
      
      const matchesApartment = selectedApartmentId
        ? complexId === selectedApartmentId
        : true;
      
      return matchesSlot && matchesApartment;
    });
  }, [supabaseDeliveries, selectedTimeSlot, selectedApartmentId, apartmentComplexes]);

  // Calculate stats from filtered orders
  const stats = useMemo(() => {
    const ordersList = filteredOrders || [];
    const delivered =
      ordersList.filter((order) => {
        if (!order) return false;
        return String(order.status || '').toLowerCase() === 'delivered';
      }).length || 0;

    const prepaid =
      ordersList.filter((order) => {
        if (!order) return false;
        const s = safeLower(order.status);
        const isPrepaid = Boolean(order?.is_prepaid) || s === 'pre-ordered' || s === 'preordered' || s === 'pre_ordered';
        return isPrepaid && s !== 'delivered';
      }).length || 0;

    const pending =
      ordersList.filter((order) => {
        if (!order) return false;
        const s = safeLower(order.status);
        const isPrepaid = Boolean(order?.is_prepaid) || s === 'pre-ordered' || s === 'preordered' || s === 'pre_ordered';
        return !isPrepaid && s !== 'delivered';
      }).length || 0;

    const total = prepaid + pending + delivered;

    // On-time calculation - if rating exists, consider it on-time
    const onTime =
      ordersList.filter((order) => {
        if (!order) return false;
        const isDelivered = String(order.status || '').toLowerCase() === 'delivered';
        return isDelivered && order.rating != null;
      }).length || 0;
    const onTimePercentage = delivered > 0 ? Math.round((onTime / delivered) * 100) : 0;
    
    return { 
      total: total || 0,
      prepaid: prepaid || 0,
      pending: pending || 0,
      delivered: delivered || 0,
      onTimePercentage: onTimePercentage || 0 
    };
  }, [filteredOrders]);

  const reviews = useMemo(() => {
    const ordersList = filteredOrders || [];
    return ordersList.filter((order) => order?.rating != null || order?.feedback_comment);
  }, [filteredOrders]);

  const averagePartnerRating = useMemo(() => {
    const ordersList = filteredOrders || [];
    let sum = 0;
    let count = 0;
    for (const order of ordersList) {
      if (!order) continue;
      if (String(order.status || '').toLowerCase() !== 'delivered') continue;
      const r = order?.rating == null ? null : Number(order.rating);
      if (!Number.isFinite(r)) continue;
      sum += r;
      count += 1;
    }
    return count > 0 ? sum / count : null;
  }, [filteredOrders]);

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

  useEffect(() => {
    const refreshAt = route?.params?.refreshAt ?? null;
    if (!refreshAt) return;
    loadData();
  }, [loadData, route?.params?.refreshAt]);

  useEffect(() => {
    const markDeliveredOrderId = route?.params?.markDeliveredOrderId ?? null;
    if (!markDeliveredOrderId) return;

    setSupabaseDeliveries((prev) => {
      if (!Array.isArray(prev)) return prev;
      return prev.map((o) => {
        const id = o?.order_id ?? o?.id ?? null;
        if (id !== markDeliveredOrderId) return o;
        return {
          ...o,
          status: 'delivered',
        };
      });
    });
  }, [route?.params?.markDeliveredOrderId]);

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
          <View style={styles.headerRow}>
            <View style={styles.headerTextBlock}>
              <Text style={styles.greeting}>Welcome, Partner 👋</Text>
              <Text style={styles.subText}>Here is your performance for today.</Text>
            </View>
            <View style={styles.headerButtonsRow}>
              <TouchableOpacity 
                style={styles.languageToggleHeaderButton} 
                onPress={toggleLanguage} 
                activeOpacity={0.8}
              >
                <Text style={styles.languageToggleHeaderText}>
                  {isKannada ? 'English' : 'ಕನ್ನಡ'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.helpButton} onPress={openTutorial} activeOpacity={0.8}>
                <Icon name="hand-heart" size={24} color="#158932ff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {(ordersError || apartmentsError) && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerTitle}>Data Load Error</Text>
            {ordersError ? <Text style={styles.errorBannerText}>Orders: {ordersError}</Text> : null}
            {apartmentsError ? (
              <Text style={styles.errorBannerText}>Apartments: {apartmentsError}</Text>
            ) : null}
          </View>
        )}


        {/* Time Slot Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Delivery Time Slot</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalScrollContent}
          >
            <TouchableOpacity
              key="all-time"
              style={[styles.timeSlotCard, !selectedTimeSlot && styles.timeSlotCardSelected]}
              onPress={() => setSelectedTimeSlot(null)}
              activeOpacity={0.7}
            >
              <Text style={[styles.timeSlotText, !selectedTimeSlot && styles.timeSlotTextSelected]}>
                All Time
              </Text>
            </TouchableOpacity>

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
          <Text style={styles.sectionTitle}>{t('apartment', 'labels')}</Text>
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
                  All Apartments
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
              style={[styles.statCard, styles.statCardDark]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'active',
                    filter: 'active',
                    selectedTimeSlot,
                    selectedApartmentId,
                    hideTopSummary: true,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>Total</Text>
              <Text style={styles.statValue}>{(stats?.prepaid ?? 0) + (stats?.pending ?? 0)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statCard, styles.statCardIndigo]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'total',
                    filter: 'prepaid',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.statLabel, styles.statTextLight]}>Pre-paid</Text>
              <Text style={[styles.statValue, styles.statTextLight]}>{stats?.prepaid ?? 0}</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[styles.statCard, styles.statCardOrange]}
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
              style={[styles.statCard, styles.statCardGreen]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Orders', {
                    filterType: 'delivered',
                    filter: 'delivered',
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.statLabel}>Delivered</Text>
              <Text style={styles.statValue}>{stats?.delivered ?? 0}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <TouchableOpacity
              style={[styles.statCard, styles.statCardBlue]}
              onPress={() => {
                if (navigation) {
                  navigation.navigate('Reviews', {
                    selectedTimeSlot,
                    selectedApartmentId,
                  });
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.statLabel, styles.statTextLight]}>Reviews</Text>
              <Text style={[styles.statValue, styles.statTextLight]}>{reviews.length}</Text>
              <Text style={[styles.statSubValue, styles.statTextLight]}>
                Avg Rating: {averagePartnerRating == null ? '--' : averagePartnerRating.toFixed(1)}
              </Text>
            </TouchableOpacity>

            <View style={[styles.statCard, { opacity: 0 }]} />
          </View>
          <View style={styles.footer}>
            <View style={styles.footerLinksRow}>
              <TouchableOpacity onPress={() => openLegal('privacy-policy')} activeOpacity={0.8}>
                <Text style={styles.footerLinkText}>Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={styles.footerSeparator}>•</Text>
              <TouchableOpacity onPress={() => openLegal('refund-instructions')} activeOpacity={0.8}>
                <Text style={styles.footerLinkText}>Refund Instructions</Text>
              </TouchableOpacity>
              <Text style={styles.footerSeparator}>•</Text>
              <TouchableOpacity onPress={() => openLegal('delivery-guidelines')} activeOpacity={0.8}>
                <Text style={styles.footerLinkText}>Delivery Guidelines</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.languageButtonContainer}>
              <TouchableOpacity 
                style={styles.languageButton} 
                onPress={toggleLanguage} 
                activeOpacity={0.8}
              >
                <Text style={styles.languageButtonText}>
                  {isKannada ? 'English' : 'ಕನ್ನಡ (Kannada)'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
        </ScrollView>

        <Modal visible={tutorialVisible} transparent animationType="fade" onRequestClose={closeTutorial}>
          <View style={styles.modalOverlay2}>
            <View style={styles.modalCard2}>
              <Text style={styles.modalTitle2}>{getTutorialSteps(t)[tutorialStep]?.title || ''}</Text>
              <Text style={styles.modalBody2}>{getTutorialSteps(t)[tutorialStep]?.body || ''}</Text>

              <View style={styles.modalProgressRow}>
                <Text style={styles.modalProgressText}>
                  {tutorialStep + 1} / {getTutorialSteps(t).length}
                </Text>
              </View>

              <View style={styles.modalActions2}>
                <TouchableOpacity style={styles.modalSecondaryBtn} onPress={closeTutorial} activeOpacity={0.85}>
                  <Text style={styles.modalSecondaryText}>{t('skip', 'buttons')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={async () => {
                    const steps = getTutorialSteps(t);
                    const isLast = tutorialStep >= steps.length - 1;
                    if (isLast) {
                      await closeTutorial();
                      return;
                    }
                    setTutorialStep((s) => Math.min(s + 1, steps.length - 1));
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalPrimaryText}>
                    {tutorialStep >= getTutorialSteps(t).length - 1 ? t('done', 'buttons') : t('next', 'buttons')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={legalModalVisible} transparent animationType="slide" onRequestClose={closeLegal}>
          <View style={styles.modalOverlay2}>
            <View style={styles.legalCard}>
              <View style={styles.legalHeaderRow}>
                <Text style={styles.legalTitleText}>{legalContent?.title || legalSlug || ''}</Text>
                <TouchableOpacity onPress={closeLegal} activeOpacity={0.85}>
                  <Text style={styles.legalCloseText}>Close</Text>
                </TouchableOpacity>
              </View>

              {legalLoading ? (
                <View style={styles.legalLoadingRow}>
                  <ActivityIndicator size="small" color="#3B82F6" />
                  <Text style={styles.legalLoadingText}>Loading...</Text>
                </View>
              ) : legalError ? (
                <Text style={styles.legalErrorText}>{legalError}</Text>
              ) : (
                <ScrollView style={styles.legalBodyScroll} contentContainerStyle={styles.legalBodyContent}>
                  <Text style={styles.legalBodyText}>{legalContent?.content || legalContent?.body || ''}</Text>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageToggleHeaderButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 17,
    backgroundColor: '#F97316',
    borderWidth: 1,
    borderColor: '#EA580C',
  },
  languageToggleHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  helpButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  helpButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    marginTop: -1,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
    marginBottom: 4,
  },
  errorBannerText: {
    fontSize: 12,
    color: '#991B1B',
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
  statCardBlue: {
    backgroundColor: '#3B82F6',
  },
  statCardIndigo: {
    backgroundColor: '#4F46E5',
  },
  statCardDark: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  statTextLight: {
    color: '#FFFFFF',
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
  statSubValue: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.9,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  footerLinksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  footerSeparator: {
    marginHorizontal: 10,
    fontSize: 12,
    fontWeight: '900',
    color: '#9CA3AF',
  },
  languageButtonContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  languageButton: {
    backgroundColor: '#F97316',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#EA580C',
  },
  languageButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  modalOverlay2: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard2: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  modalTitle2: {
    fontSize: 16,
    fontWeight: '900',
    color: '#111827',
  },
  modalBody2: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    lineHeight: 19,
  },
  modalProgressRow: {
    marginTop: 14,
  },
  modalProgressText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6B7280',
  },
  modalActionsRow: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalSecondaryBtn: {
    flex: 1,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSecondaryText: {
    fontWeight: '800',
    color: '#111827',
  },
  modalPrimaryBtn: {
    flex: 1,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalPrimaryText: {
    fontWeight: '900',
    color: '#FFFFFF',
  },
  legalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    maxHeight: '85%',
  },
  legalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  legalTitleText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
    color: '#111827',
    paddingRight: 12,
  },
  legalCloseText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#3B82F6',
  },
  legalLoadingRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  legalLoadingText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
  },
  legalErrorText: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  legalBodyScroll: {
    marginTop: 12,
  },
  legalBodyContent: {
    paddingBottom: 10,
  },
  legalBodyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    lineHeight: 19,
  },
});
