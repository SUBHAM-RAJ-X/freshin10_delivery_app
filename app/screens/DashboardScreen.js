import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LegalContentModal from '../components/LegalContentModal';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchApartmentComplexes, fetchOrders } from '../services/deliveryService';

// --- FRESH VEGETABLE THEME CONSTANTS ---
const COLORS = {
  primaryGreen: '#43A047',
  darkGreen: '#1B5E20',
  carrotOrange: '#FB8C00',
  tomatoRed: '#E53935',
  darkText: '#1A1A1A',
  softGrey: '#9E9E9E',
  background: '#FFFDF7',
  white: '#FFFFFF',
  cardShadow: 'rgba(67, 160, 71, 0.2)',
};

// --- HELPER FUNCTIONS ---
const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const TUTORIAL_STORAGE_KEY = '@freshin10_tutorial_seen_v1';

const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '04:00 PM - 06:00 PM',
];

const getTutorialSteps = (t) => [
  { title: t('tutorial.step1.title', 'tutorial'), body: t('tutorial.step1.description', 'tutorial') },
  { title: t('tutorial.step2.title', 'tutorial'), body: t('tutorial.step2.description', 'tutorial') },
  { title: t('tutorial.step3.title', 'tutorial'), body: t('tutorial.step3.description', 'tutorial') },
  { title: t('tutorial.step4.title', 'tutorial'), body: t('tutorial.step4.description', 'tutorial') },
];

const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeSlotKey = (value) => {
  if (value == null) return '';
  return String(value).toLowerCase().replace(/\./g, '').replace(/\s+/g, '').replace(/:00/g, '');
};

const SLOT_ALIASES = {
  '8-10': '08:00 AM - 10:00 AM',
  '08-10': '08:00 AM - 10:00 AM',
  '8am-10am': '08:00 AM - 10:00 AM',
  '08am-10am': '08:00 AM - 10:00 AM',
  '10-12': '10:00 AM - 12:00 PM',
  '10am-12pm': '10:00 AM - 12:00 PM',
  '12-2': '12:00 PM - 02:00 PM',
  '12-02': '12:00 PM - 02:00 PM',
  '12pm-2pm': '12:00 PM - 02:00 PM',
  '2-4': '02:00 PM - 04:00 PM',
  '02-04': '02:00 PM - 04:00 PM',
  '2pm-4pm': '02:00 PM - 04:00 PM',
  '4-6': '04:00 PM - 06:00 PM',
  '04-06': '04:00 PM - 06:00 PM',
  '4pm-6pm': '04:00 PM - 06:00 PM',
};

const canonicalizeTimeSlot = (slot) => {
  const key = normalizeSlotKey(slot);
  if (!key) return '';
  const direct = TIME_SLOTS.find((s) => normalizeSlotKey(s) === key);
  if (direct) return direct;
  return SLOT_ALIASES[key] || String(slot).trim();
};

// Updated Match Logic (Syncs with DB 'Morning 8-12' format)
const matchesTimeSlot = (deliverySlot, timeSlot) => {
  try {
    if (!timeSlot) return true;
    if (!deliverySlot) return false;

    const dbValue = String(deliverySlot).trim();
    const uiValue = String(timeSlot).trim();

    if (dbValue === 'Morning 8-12') return uiValue === '08:00 AM - 10:00 AM' || uiValue === '10:00 AM - 12:00 PM';
    if (dbValue === 'Afternoon 12-4') return uiValue === '12:00 PM - 02:00 PM' || uiValue === '02:00 PM - 04:00 PM';
    if (dbValue === 'Evening 4-8') return uiValue === '04:00 PM - 06:00 PM' || uiValue === '06:00 PM - 08:00 PM';

    const deliveryCanonical = canonicalizeTimeSlot(deliverySlot);
    const selectedCanonical = canonicalizeTimeSlot(timeSlot);
    return normalizeSlotKey(deliveryCanonical) === normalizeSlotKey(selectedCanonical);
  } catch (error) {
    console.error('Error in matchesTimeSlot:', error);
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
  const [legalTitle, setLegalTitle] = useState('');
  const [legalContent, setLegalContent] = useState('');

  const getFriendlyErrorMessage = useCallback((e) => {
    const code = e?.code || e?.error?.code || e?.cause?.code || null;
    if (code === '42501') return 'Access restricted. Please check partner permissions.';
    return e?.message || String(e);
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);

      // Fetching all orders (God Mode enabled in service)
      console.log("Fetching orders...");
      const response = await fetchOrders({});

      let rawList = [];
      if (Array.isArray(response)) {
        rawList = response;
      } else if (response && Array.isArray(response.data)) {
        rawList = response.data;
      } else if (response && response.error) {
        throw response.error;
      }

      console.log("Orders fetched count:", rawList.length);

      const transformed = rawList.map((order) => {
        const joinedAddress = normalizeAddress(order?.addresses);
        const jsonAddress = order?.delivery_address;

        // Priority: Order > Joined > JSON
        const complexId = order?.complex_id || joinedAddress?.complex_id || jsonAddress?.complex_id || null;

        const apartmentName = order?.apartment_complexes?.name
          || joinedAddress?.apartment_complexes?.name
          || joinedAddress?.building_name
          || jsonAddress?.building_name
          || t('unknownBuilding', 'labels');

        return {
          ...order,
          id: order.order_id,
          complex_id: complexId, // IMPORTANT: Used for grouping
          building_name: apartmentName,
          is_prepaid: !!order.is_prepaid,
          status: order.status || 'pending',
          payment_status: order.payment_status
        };
      });
      setSupabaseDeliveries(transformed);
    } catch (error) {
      console.error("Load Orders Error:", error);
      setOrdersError(getFriendlyErrorMessage(error));
      setSupabaseDeliveries([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [getFriendlyErrorMessage]);

  const loadApartmentComplexes = useCallback(async () => {
    try {
      setApartmentsError(null);
      const response = await fetchApartmentComplexes();

      let complexes = [];
      if (Array.isArray(response)) {
        complexes = response;
      } else if (response && Array.isArray(response.data)) {
        complexes = response.data;
      }

      setApartmentComplexes(complexes);
    } catch (error) {
      console.error("Load Apartments Error:", error);
      setApartmentsError(getFriendlyErrorMessage(error));
      setApartmentComplexes([]);
    }
  }, [getFriendlyErrorMessage]);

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
    } catch {}
  }, []);

  const openTutorial = useCallback(() => {
    setTutorialStep(0);
    setTutorialVisible(true);
  }, []);

  const openLegal = useCallback((type) => {
    if (type === 'privacy') {
      setLegalTitle(t('privacy', 'legal'));
      setLegalContent(t('privacy_content', 'content') || '');
    } else if (type === 'refund') {
      setLegalTitle(t('refund', 'legal'));
      setLegalContent(t('refund_content', 'content') || '');
    } else {
      return;
    }
    setLegalModalVisible(true);
  }, [t]);

  const closeLegal = useCallback(() => {
    setLegalModalVisible(false);
    setLegalTitle('');
    setLegalContent('');
  }, []);

  const filteredOrders = useMemo(() => {
    if (!supabaseDeliveries || !Array.isArray(supabaseDeliveries)) {
      return [];
    }
    const selectedApartment = selectedApartmentId
      ? apartmentComplexes.find((c) => c?.complex_id === selectedApartmentId)
      : null;
    return supabaseDeliveries.filter((order) => {
      if (!order) return false;
      const complexId = order.complex_id; // Using the transformed property

      const matchesSlot = selectedTimeSlot ? matchesTimeSlot(order.delivery_slot, selectedTimeSlot) : true;
      const matchesApartment = selectedApartmentId
        ? complexId === selectedApartmentId
        : true;
      return matchesSlot && matchesApartment;
    });
  }, [supabaseDeliveries, selectedTimeSlot, selectedApartmentId, apartmentComplexes]);

  const apartmentOrderCounts = useMemo(() => {
    const counts = new Map();
    if (!Array.isArray(supabaseDeliveries)) return counts;

    // Filter list only by Time Slot (counts should show for all apartments)
    const list = selectedTimeSlot
      ? supabaseDeliveries.filter((o) => matchesTimeSlot(o?.delivery_slot, selectedTimeSlot))
      : supabaseDeliveries;

    for (const order of list) {
      if (!order) continue;

      // FIX: Use the calculated `complex_id` from loadOrders.
      // Do NOT recalculate from address here to avoid mismatch.
      const complexId = order.complex_id;

      if (!complexId) continue;
      counts.set(complexId, (counts.get(complexId) || 0) + 1);
    }
    return counts;
  }, [supabaseDeliveries, selectedTimeSlot]);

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
        if (s === 'delivered' || s === 'cancelled') return false;
        return order.is_prepaid === true || order.payment_status === 'paid';
      }).length || 0;

    const pending =
      ordersList.filter((order) => {
        if (!order) return false;
        const s = safeLower(order.status);
        if (s === 'delivered' || s === 'cancelled') return false;
        const isPrepaid = order.is_prepaid === true || order.payment_status === 'paid';
        return !isPrepaid;
      }).length || 0;

    const total = prepaid + pending + delivered;
    return {
      total: total || 0,
      prepaid: prepaid || 0,
      pending: pending || 0,
      delivered: delivered || 0,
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

  const loadData = useCallback(async () => {
    await Promise.all([
      loadCompletedDeliveries(),
      loadApartmentComplexes(),
      loadOrders(),
    ]);
  }, [loadCompletedDeliveries, loadApartmentComplexes, loadOrders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const refreshAt = route?.params?.refreshAt ?? null;
    if (!refreshAt) return;
    loadData();
  }, [loadData, route?.params?.refreshAt]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData();
  }, [loadData]);

  // --- NAVIGATION HELPER: Passes apartmentComplexes ---
  const navigateToOrders = (filterType, filterValue) => {
    navigation?.navigate('Orders', {
      filterType,
      filter: filterValue,
      selectedTimeSlot,
      selectedApartmentId,
      apartmentComplexes: apartmentComplexes
    });
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      {/* Header with Background Image and Organic Curve */}
      <View style={styles.headerContainer}>
        <ImageBackground
          source={require('../assets/images/Delivery_guy_dashboard_image.jpeg')}
          style={styles.headerImageBackground}
          resizeMode="cover"
        >
          <View style={styles.headerOverlay}>
            <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
              <View style={styles.headerContent}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Image
                      source={require('../../app/assets/images/freshin10_logo-bg_removed.png')}
                      style={styles.logodashboard}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.headerSubText}>{t('deliveryPartnerDashboard', 'labels')}</Text>
                </View>
                <View style={styles.headerActions}>
                  <TouchableOpacity
                    style={styles.languagePill}
                    onPress={toggleLanguage}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.languageText}>{isKannada ? 'EN' : 'KN'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.iconCircle}
                    onPress={openTutorial}
                    activeOpacity={0.8}
                  >
                    <Icon name="help-circle-outline" size={24} color={COLORS.primaryGreen} />
                  </TouchableOpacity>
                </View>
              </View>
            </SafeAreaView>
          </View>
        </ImageBackground>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primaryGreen}
            colors={[COLORS.primaryGreen, COLORS.carrotOrange]}
          />
        }
        showsVerticalScrollIndicator={false}
      >

        {/* Error Banner */}
        {(ordersError || apartmentsError) && (
          <View style={styles.errorBanner}>
            <Icon name="alert-circle" size={20} color={COLORS.tomatoRed} style={{ marginRight: 8 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.errorBannerTitle}>{t('attentionNeeded', 'labels')}</Text>
              <Text style={styles.errorBannerText}>{ordersError || apartmentsError}</Text>
            </View>
          </View>
        )}
        {/* Dashboard Grid */}

        {/* Time Slot Selection */}
        <View style={styles.sectionContainer}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 20, marginBottom: 12 }}>
            <Icon name="clock-time-four-outline" size={18} color={COLORS.darkText} style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>{t('deliveryTime', 'labels')}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
            <TouchableOpacity
              style={[styles.chip, !selectedTimeSlot && styles.chipActive]}
              onPress={() => setSelectedTimeSlot(null)}
            >
              <Text style={[styles.chipText, !selectedTimeSlot && styles.chipTextActive]}>{t('allDay', 'labels')}</Text>
            </TouchableOpacity>
            {TIME_SLOTS.map((slot) => {
              const isSelected = selectedTimeSlot === slot;
              return (
                <TouchableOpacity
                  key={slot}
                  style={[styles.chip, isSelected && styles.chipActive]}
                  onPress={() => setSelectedTimeSlot(isSelected ? null : slot)}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{slot}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Apartment Selection */}
        <View style={styles.sectionContainer}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 20, marginBottom: 12 }}>
            <Icon name="map-marker-radius-outline" size={18} color={COLORS.darkText} style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>{t('apartment', 'labels')}</Text>
          </View>
          {isLoading && apartmentComplexes.length === 0 ? (
            <ActivityIndicator size="small" color={COLORS.primaryGreen} style={{ alignSelf: 'flex-start', marginLeft: 16 }} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
              <TouchableOpacity
                style={[styles.apartmentCard, !selectedApartmentId && styles.apartmentCardActive]}
                onPress={() => setSelectedApartmentId(null)}
              >
                <View style={[styles.apartmentIconBox, !selectedApartmentId && styles.apartmentIconBoxActive]}>
                  <Icon name="city-variant-outline" size={20} color={!selectedApartmentId ? COLORS.white : COLORS.primaryGreen} />
                </View>
                <Text style={[styles.apartmentName, !selectedApartmentId && styles.apartmentNameActive]} numberOfLines={1}>{t('all', 'labels')}</Text>
              </TouchableOpacity>

              {apartmentComplexes.map((apt) => {
                const isSelected = selectedApartmentId === apt.complex_id;
                const orderCount = apartmentOrderCounts.get(apt.complex_id) || 0;
                return (
                  <TouchableOpacity
                    key={apt.complex_id}
                    style={[styles.apartmentCard, isSelected && styles.apartmentCardActive]}
                    onPress={() => setSelectedApartmentId(isSelected ? null : apt.complex_id)}
                  >
                    <View style={[styles.apartmentIconBox, isSelected && styles.apartmentIconBoxActive]}>
                      <Icon name="home-city-outline" size={20} color={isSelected ? COLORS.white : COLORS.primaryGreen} />
                    </View>
                    <Text style={[styles.apartmentName, isSelected && styles.apartmentNameActive]} numberOfLines={1}>{apt.name}</Text>
                    <Text style={[styles.apartmentCount, isSelected && styles.apartmentCountActive]}>{orderCount}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          )}
        </View>

        {/* Dashboard Grid */}
        <View style={styles.gridContainer}>

          <Text style={[styles.sectionTitle, { marginLeft: 0 }]}>{t('todayOverview', 'labels')}</Text>

          <View style={styles.row}>
            {/* Total Orders */}
            <TouchableOpacity
              style={[styles.card, styles.cardGreen]}
              activeOpacity={0.9}
              onPress={() => navigateToOrders('active', 'active')}
            >
              <View style={styles.cardHeader}>
                <View style={styles.iconCircleWhite}>
                  <Icon name="basket" size={22} color={COLORS.primaryGreen} />
                </View>
                <Text style={styles.cardValueWhite}>{(stats?.prepaid ?? 0) + (stats?.pending ?? 0)}</Text>
              </View>
              <Text style={styles.cardLabelWhite}>{t('totalOrders', 'labels')}</Text>
              <Icon name="chevron-right" size={18} color="rgba(255,255,255,0.8)" style={styles.cardArrow} />
            </TouchableOpacity>

            {/* Pending */}
            <TouchableOpacity
              style={[styles.card, styles.cardOrange]}
              activeOpacity={0.9}
              onPress={() => navigateToOrders('pending', 'pending')}
            >
              <View style={styles.cardHeader}>
                <View style={styles.iconCircleWhite}>
                  <Icon name="truck-fast" size={22} color={COLORS.carrotOrange} />
                </View>
                <Text style={styles.cardValueWhite}>{stats?.pending ?? 0}</Text>
              </View>
              <Text style={styles.cardLabelWhite}>{t('pending', 'labels')}</Text>
              <Icon name="chevron-right" size={18} color="rgba(255,255,255,0.8)" style={styles.cardArrow} />
            </TouchableOpacity>
          </View>

          <View style={styles.row}>
            {/* Delivered */}
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => navigateToOrders('delivered', 'delivered')}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.iconCircle, { backgroundColor: '#E8F5E9' }]}>
                  <Icon name="shopping" size={22} color={COLORS.primaryGreen} />
                </View>
                <Text style={styles.cardValue}>{stats?.delivered ?? 0}</Text>
              </View>
              <Text style={styles.cardLabel}>{t('delivered', 'labels')}</Text>
            </TouchableOpacity>

            {/* Prepaid */}
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => navigateToOrders('total', 'prepaid')}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.iconCircle, { backgroundColor: '#FFF3E0' }]}>
                  <Icon name="cash-multiple" size={22} color={COLORS.carrotOrange} />
                </View>
                <Text style={styles.cardValue}>{stats?.prepaid ?? 0}</Text>
              </View>
              <Text style={styles.cardLabel}>{t('prepaid', 'labels')}</Text>
            </TouchableOpacity>
          </View>

          {/* Review Card */}
          <TouchableOpacity
            style={[styles.card, styles.fullWidthCard]}
            activeOpacity={0.9}
            onPress={() => navigation?.navigate('Reviews', { selectedTimeSlot, selectedApartmentId })}
          >
            <View style={styles.rowCentered}>
              <View style={[styles.iconCircle, { backgroundColor: '#FFF8E1', marginRight: 12 }]}>
                <Icon name="star-face" size={22} color={COLORS.carrotOrange} />
              </View>
              <View>
                <Text style={styles.cardLabel}>{t('customerFeedback', 'labels')}</Text>
                <Text style={styles.cardSubText}>{reviews.length} {t('reviewsCollected', 'labels')}</Text>
              </View>
            </View>

            <View style={styles.ratingBox}>
              <Text style={styles.ratingText}>{averagePartnerRating == null ? '--' : averagePartnerRating.toFixed(1)}</Text>
              <Icon name="star" size={14} color={COLORS.white} style={{ marginLeft: 2 }} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerLinks}>
            <TouchableOpacity onPress={() => openLegal('privacy')}><Text style={styles.footerLink}>{t('privacy', 'labels')}</Text></TouchableOpacity>
            <Text style={styles.footerDot}>•</Text>
            <TouchableOpacity onPress={() => openLegal('refund')}><Text style={styles.footerLink}>{t('refunds', 'labels')}</Text></TouchableOpacity>
          </View>
          <Image
            source={require('../assets/images/YY_transparent (2).png')}
            style={styles.footerLogo}
            resizeMode="contain"
          />
        </View>

      </ScrollView>

      {/* Tutorial Modal */}
      <Modal visible={tutorialVisible} transparent animationType="fade" onRequestClose={closeTutorial}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderDecor} />
            <Text style={styles.modalTitle}>{getTutorialSteps(t)[tutorialStep]?.title}</Text>
            <Text style={styles.modalBody}>{getTutorialSteps(t)[tutorialStep]?.body}</Text>

            <View style={styles.modalProgressContainer}>
              {getTutorialSteps(t).map((_, idx) => (
                <View key={idx} style={[styles.progressDot, idx === tutorialStep && styles.progressDotActive]} />
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.btnSecondary} onPress={closeTutorial}>
                <Text style={styles.btnSecondaryText}>{t('skip', 'buttons')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={async () => {
                  const steps = getTutorialSteps(t);
                  if (tutorialStep >= steps.length - 1) {
                    await closeTutorial();
                  } else {
                    setTutorialStep(s => s + 1);
                  }
                }}
              >
                <Text style={styles.btnPrimaryText}>
                  {tutorialStep >= getTutorialSteps(t).length - 1 ? t('done', 'buttons') : t('next', 'buttons')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <LegalContentModal
        visible={legalModalVisible}
        onClose={closeLegal}
        title={legalTitle}
        content={legalContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: COLORS.background, 
  },
  headerContainer: {
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden', 
    elevation: 4,
    shadowColor: '#1B5E20',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    zIndex: 10,
    backgroundColor: COLORS.primaryGreen, 
  },
  headerImageBackground: {
    width: '100%',
    minHeight: 180, 
  },
  headerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(178, 206, 183, 0.45)', 
    paddingBottom: 24,
  },
  headerSafeArea: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  headerSubText: {
    fontSize: 14,
    color: 'rgba(0, 0, 0, 0.95)',
    marginTop: 2,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  languagePill: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  languageText: {
    color: COLORS.black,
    fontWeight: '700',
    fontSize: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  scrollView: {
    flex: 1,
    marginTop: -15, 
    zIndex: 1,
  },
  scrollContent: {
    paddingTop: 28,
    paddingBottom: 40,
  },
  sectionContainer: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.darkText,
    marginBottom: 0, 
  },
  horizontalList: {
    paddingHorizontal: 20,
    paddingRight: 10,
  },
  chip: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 25, 
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  chipActive: {
    backgroundColor: COLORS.primaryGreen,
    borderColor: COLORS.primaryGreen,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.softGrey,
  },
  chipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  apartmentCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 14,
    marginRight: 12,
    width: 110,
    height: 105,
    justifyContent: 'space-between',
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  apartmentCardActive: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.primaryGreen,
  },
  apartmentIconBox: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: '#F1F8E9', 
    alignItems: 'center',
    justifyContent: 'center',
  },
  apartmentIconBoxActive: {
    backgroundColor: COLORS.primaryGreen,
  },
  apartmentName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.darkText,
    marginTop: 8,
  },
  apartmentNameActive: {
    color: COLORS.primaryGreen,
  },
  apartmentCount: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.darkText,
  },
  apartmentCountActive: {
    color: COLORS.primaryGreen,
  },
  gridContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 14, 
    marginBottom: 14,
  },
  rowCentered: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 24, 
    padding: 18,
    minHeight: 140,
    justifyContent: 'space-between',
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  fullWidthCard: {
    minHeight: 85,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  cardGreen: {
    backgroundColor: COLORS.primaryGreen,
  },
  cardOrange: {
    backgroundColor: COLORS.carrotOrange,
  },
  cardHeader: {
    alignItems: 'flex-start',
  },
  iconCircleWhite: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardValue: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.darkText,
    marginTop: 8,
  },
  cardValueWhite: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 8,
    marginLeft: 4,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
  },
  cardLabelWhite: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.95)',
  },
  cardArrow: {
    position: 'absolute',
    bottom: 18,
    right: 18,
  },
  cardSubText: {
    fontSize: 12,
    color: '#9E9E9E',
    marginTop: 2,
  },
  ratingBox: {
    backgroundColor: COLORS.carrotOrange,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  
  // --- PACKING BANNER ---
  packingBanner: {
    backgroundColor: COLORS.darkGreen, 
    borderRadius: 20,
    marginBottom: 24, 
    overflow: 'hidden',
    elevation: 6,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  packingBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
  },
  packingIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)', 
    alignItems: 'center',
    justifyContent: 'center',
  },
  packingTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 2,
  },
  packingSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },

  footer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerLink: {
    color: '#000000ff',
    fontWeight: '600',
    fontSize: 16,
  },
  footerDot: {
    color: '#000000ff',
    marginHorizontal: 10,
  },
  footerLogo: {
    marginTop: -10,
    width: 200,
    height: 150,
    opacity: 0.9,
  },
  errorBanner: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#FFEBEE',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },
  errorBannerTitle: {
    color: '#D32F2F',
    fontWeight: '700',
    fontSize: 13,
  },
  errorBannerText: {
    color: '#B71C1C',
    fontSize: 12,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
  },
  modalHeaderDecor: {
    width: 40,
    height: 5,
    backgroundColor: '#F5F5F5',
    borderRadius: 3,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.darkText,
    textAlign: 'center',
    marginBottom: 10,
  },
  modalBody: {
    fontSize: 15,
    color: '#757575',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  modalProgressContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 28,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E0E0E0',
  },
  progressDotActive: {
    backgroundColor: COLORS.carrotOrange,
    width: 24,
  },
  modalActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  btnSecondary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  btnSecondaryText: {
    fontWeight: '700',
    color: '#757575',
  },
  btnPrimary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.carrotOrange,
    alignItems: 'center',
    shadowColor: COLORS.carrotOrange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnPrimaryText: {
    fontWeight: '800',
    color: COLORS.white,
  },
  logodashboard: {
    width: 90,
    height: 100,
  }
});