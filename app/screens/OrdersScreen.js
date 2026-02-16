import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Animated,
  Clipboard,
  FlatList,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchApartmentComplexes,
  fetchOrders,
  markOrderDelivered
} from '../services/deliveryService';

import { useLanguage } from '../contexts/LanguageContext';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '04:00 PM - 06:00 PM',
];

const getTodayDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

// Defensive address mapping for production schema
const getOrderAddress = (order) => {
  // Handle both old and new data structures
  if (!order) return null;
  
  // Try new structure first (from explicit join)
  const normalized = normalizeAddress(order.addresses);
  if (normalized) return normalized;
  
  // Fallback to delivery_address JSONB column if join failed
  if (order.delivery_address) return order.delivery_address;

  // Fallback to old structure
  if (order.address) {
    return order.address;
  }

  return null;
};

const getFlatNumber = (address) => {
  if (!address) return null;
  const v = address?.house_no ?? address?.room_number ?? null;
  if (v == null) return null;
  const s = String(v).trim();
  return s ? s : null;
};

// --- FIXED: Robust Time Slot Matching (Syncs with Dashboard) ---
const matchesTimeSlot = (deliverySlot, timeSlot) => {
  try {
    if (!timeSlot) return true; // No filter selected
    if (!deliverySlot) return false;

    const dbValue = String(deliverySlot).trim();
    const uiValue = String(timeSlot).trim();

    // 1. Database: "Morning 8-12" matches UI: "08:00 AM - 10:00 AM" OR "10:00 AM - 12:00 PM"
    if (dbValue === 'Morning 8-12') {
      return uiValue === '08:00 AM - 10:00 AM' || uiValue === '10:00 AM - 12:00 PM';
    }

    // 2. Database: "Afternoon 12-4" matches UI: "12:00 PM - 02:00 PM" OR "02:00 PM - 04:00 PM"
    if (dbValue === 'Afternoon 12-4') {
      return uiValue === '12:00 PM - 02:00 PM' || uiValue === '02:00 PM - 04:00 PM';
    }

    // 3. Database: "Evening 4-8" matches UI: "04:00 PM - 06:00 PM" OR "06:00 PM - 08:00 PM"
    if (dbValue === 'Evening 4-8') {
      return uiValue === '04:00 PM - 06:00 PM' || uiValue === '06:00 PM - 08:00 PM';
    }

    // 4. Fallback: Exact match
    return dbValue.toLowerCase() === uiValue.toLowerCase();
  } catch (error) {
    console.error('Error in matchesTimeSlot:', error);
    return false;
  }
};

const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

const isPreOrderedStatus = (status) => {
  const s = safeLower(status);
  return s === 'pre-ordered' || s === 'preordered' || s === 'pre_ordered';
};

const isPrepaidOrder = (order) => {
  return Boolean(order?.is_prepaid) || isPreOrderedStatus(order?.status);
};

const getOrderRank = (order) => {
  if (isPrepaidOrder(order)) return 0;
  const s = safeLower(order?.status);
  if (s === 'delivered') return 2;
  return 1;
};

const sortTower = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
const sortFloor = (a, b) => {
  if (a === 'na' && b === 'na') return 0;
  if (a === 'na') return 1;
  if (b === 'na') return -1;
  return Number(a) - Number(b);
};

const sortFloorDesc = (a, b) => {
  if (a === 'na' && b === 'na') return 0;
  if (a === 'na') return 1;
  if (b === 'na') return -1;
  return Number(b) - Number(a);
};

const toNumberOrNull = (v) => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export default function OrdersScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params || {};
  const { t, isKannada } = useLanguage();

  const filterType = params.filterType || 'total';
  const filterValue = params.filter || null;
  const filterKey = safeLower(filterValue || filterType || 'total');
  const selectedTimeSlot = params.selectedTimeSlot || null;
  const selectedApartmentId = params.selectedApartmentId || null;

  const [orders, setOrders] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [ordersError, setOrdersError] = useState(null);
  const [apartmentsError, setApartmentsError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedTower, setSelectedTower] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  
  // Track expanded orders
  const [expandedOrderIds, setExpandedOrderIds] = useState(new Set());

  const getFriendlyErrorMessage = useCallback((e) => {
    const code = e?.code || e?.error?.code || e?.cause?.code || null;
    if (code === '42501') {
      return 'Access restricted. Please check partner permissions.';
    }
    return e?.message || String(e);
  }, []);

  const [verificationModalVisible, setVerificationModalVisible] = useState(false);
  const [verifyingOrder, setVerifyingOrder] = useState(null);
  const [verifyingPaymentDetails, setVerifyingPaymentDetails] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSuccess, setOtpSuccess] = useState(false);
  const successScale = useRef(new Animated.Value(0)).current;

  const [upiModalVisible, setUpiModalVisible] = useState(false);
  const [upiOrder, setUpiOrder] = useState(null);

  const UPI_VPA = process.env.EXPO_PUBLIC_UPI_VPA || '';
  const OTP_MAX_LENGTH = 6;

  const selectedApartment = useMemo(() => {
    if (!selectedApartmentId) return null;
    // Check if complexes were passed via params (faster) or fallback to state
    const sourceList = params.apartmentComplexes || apartmentComplexes;
    return sourceList.find((c) => c?.complex_id === selectedApartmentId) || null;
  }, [apartmentComplexes, selectedApartmentId, params.apartmentComplexes]);

  const loadApartmentComplexes = useCallback(async () => {
    try {
      setApartmentsError(null);
      const complexes = await fetchApartmentComplexes();
      setApartmentComplexes(Array.isArray(complexes) ? complexes : []);
    } catch (e) {
      console.error('❌ OrdersScreen: loadApartmentComplexes failed:', e);
      setApartmentsError(getFriendlyErrorMessage(e));
      setApartmentComplexes([]);
    }
  }, [getFriendlyErrorMessage]);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);

      // --- FIX: Fetch ALL Dates (Empty object) to show test data ---
      const queryParams = {
        deliverySlot: selectedTimeSlot, // We pass it, but service might do client-side filtering
        apartmentComplexId: selectedApartmentId,
        // deliveryDate: null, // Implicitly null means fetch all
      };

      console.log('🔄 OrdersScreen: Fetching orders...', queryParams);

      const result = await fetchOrders(queryParams);

      const list = Array.isArray(result) ? result : [];
      console.log(`✅ Orders Found: ${list.length}`);
      
      setOrders(list);
    } catch (e) {
      console.error('❌ OrdersScreen: loadOrders failed:', e);
      setOrdersError(getFriendlyErrorMessage(e));
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [getFriendlyErrorMessage, selectedApartmentId, selectedTimeSlot]);

  useEffect(() => {
    // If passed via params, use them immediately
    if (params.apartmentComplexes) {
        setApartmentComplexes(params.apartmentComplexes);
    } else {
        loadApartmentComplexes();
    }
  }, [loadApartmentComplexes, params.apartmentComplexes]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const onRefresh = useCallback(async () => {
    try {
      setIsRefreshing(true);
      await Promise.all([loadApartmentComplexes(), loadOrders()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [loadApartmentComplexes, loadOrders]);

  const toggleOrder = useCallback((orderId) => {
    if (!orderId) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  }, []);

  const filteredOrders = useMemo(() => {
    if (!Array.isArray(orders)) return [];

    let deliveriesToShow = orders;

    if (selectedApartmentId) {
      deliveriesToShow = deliveriesToShow.filter((o) => {
        if (!o) return false;
        // Check joined address
        const address = normalizeAddress(o?.addresses);
        // Check JSONB address
        const jsonAddress = o?.delivery_address;
        
        const complexId = address?.complex_id || jsonAddress?.complex_id || null;
        return complexId === selectedApartmentId;
      });
    }

    if (selectedTimeSlot) {
      deliveriesToShow = deliveriesToShow.filter((o) => matchesTimeSlot(o?.delivery_slot, selectedTimeSlot));
    }

    if (filterKey === 'completed' || filterKey === 'delivered') {
      return deliveriesToShow.filter((o) => safeLower(o?.status) === 'delivered');
    }

    if (filterKey === 'pending') {
      return deliveriesToShow.filter((o) => !isPrepaidOrder(o) && safeLower(o?.status) !== 'delivered');
    }

    if (filterKey === 'prepaid' || filterKey === 'pre-paid' || filterKey === 'preordered' || filterKey === 'pre-ordered') {
      return deliveriesToShow.filter((o) => isPrepaidOrder(o) && safeLower(o?.status) !== 'delivered');
    }

    if (filterKey === 'active' || filterKey === 'total') {
      return deliveriesToShow.filter((o) => safeLower(o?.status) !== 'delivered');
    }

    return deliveriesToShow;
  }, [filterKey, orders, selectedApartmentId, selectedTimeSlot]);

  useEffect(() => {
    setSelectedTower(null);
    setSelectedFloor(null);
    setExpandedOrderIds(new Set()); // Reset expansions on filter change
  }, [selectedApartmentId, selectedTimeSlot, filterKey]);

  useEffect(() => {
    setSelectedFloor(null);
  }, [selectedTower]);

  // --- TOWER LOGIC ---
  const availableTowers = useMemo(() => {
    const towerMinRank = new Map();
    const towers = new Set();

    for (const order of filteredOrders) {
      const address = getOrderAddress(order); // Use helper that checks both Join and JSON
      const towerRaw = address?.tower == null ? 'N/A' : address.tower;
      const tower = String(towerRaw);
      towers.add(tower);

      const rank = getOrderRank(order);
      const prev = towerMinRank.get(tower);
      if (prev == null || rank < prev) towerMinRank.set(tower, rank);
    }

    return Array.from(towers).sort((a, b) => {
      const aRank = towerMinRank.get(a) ?? 999;
      const bRank = towerMinRank.get(b) ?? 999;
      if (aRank !== bRank) return aRank - bRank;
      return sortTower(a, b);
    });
  }, [filteredOrders]);

  useEffect(() => {
    if (!selectedTower) return;
    if (availableTowers.includes(selectedTower)) return;
    setSelectedTower(null);
  }, [availableTowers, selectedTower]);

  // --- GROUPING LOGIC (Fixed ReferenceError 'r') ---
  const groupedItems = useMemo(() => {
    const towerMap = new Map();
    const towerMinRank = new Map();

    for (const order of filteredOrders) {
      const address = getOrderAddress(order);
      const towerRaw = address?.tower == null ? 'N/A' : address.tower;
      const tower = String(towerRaw);
      const floorNumber = toNumberOrNull(address?.floor_number);
      const floor = floorNumber == null ? 'na' : floorNumber;

      const rank = getOrderRank(order);

      if (!towerMap.has(tower)) towerMap.set(tower, new Map());
      const floorMap = towerMap.get(tower);
      if (!floorMap.has(floor)) floorMap.set(floor, []);
      floorMap.get(floor).push(order);

      const prevTowerRank = towerMinRank.get(tower);
      if (prevTowerRank == null || rank < prevTowerRank) {
        towerMinRank.set(tower, rank);
      }
    }

    const towers = Array.from(towerMap.keys()).sort((a, b) => {
      const aRank = towerMinRank.get(a) ?? 999;
      const bRank = towerMinRank.get(b) ?? 999;
      if (aRank !== bRank) return aRank - bRank;
      return sortTower(a, b);
    });
    const items = [];

    for (const tower of towers) {
      items.push({ type: 'tower', key: `tower:${tower}`, tower });

      const floorMap = towerMap.get(tower);
      const floorMinRank = new Map();
      for (const [floorKey, ordersInFloor] of floorMap.entries()) {
        let minRank = null;
        for (const o of ordersInFloor) {
          const rankVal = getOrderRank(o); // --- RENAMED 'r' to 'rankVal' ---
          if (minRank == null || rankVal < minRank) minRank = rankVal;
        }
        floorMinRank.set(floorKey, minRank ?? 999);
      }

      const floors = Array.from(floorMap.keys()).sort((a, b) => {
        const aRank = floorMinRank.get(a) ?? 999;
        const bRank = floorMinRank.get(b) ?? 999;
        if (aRank !== bRank) return aRank - bRank;
        return sortFloorDesc(a, b);
      });

      for (const floor of floors) {
        items.push({ type: 'floor', key: `tower:${tower}:floor:${floor}`, tower, floor });

        const floorOrders = floorMap.get(floor) || [];
        floorOrders.sort((a, b) => {
          const aRank = getOrderRank(a);
          const bRank = getOrderRank(b);
          if (aRank !== bRank) return aRank - bRank;

          const aAddr = getOrderAddress(a);
          const bAddr = getOrderAddress(b);
          const aFlat = getFlatNumber(aAddr) || '';
          const bFlat = getFlatNumber(bAddr) || '';
          return aFlat.localeCompare(bFlat, undefined, { numeric: true, sensitivity: 'base' });
        });

        for (const order of floorOrders) {
          const orderId = order?.order_id || Math.random().toString(36);
          items.push({ type: 'order', key: `order:${orderId}`, order });
        }
      }
    }

    return items;
  }, [filteredOrders]);

  const towerFloorSections = useMemo(() => {
    if (!selectedTower) return [];

    const floorMap = new Map();
    for (const order of filteredOrders) {
      const address = getOrderAddress(order);
      const towerRaw = address?.tower == null ? 'N/A' : address.tower;
      const tower = String(towerRaw);
      if (tower !== selectedTower) continue;

      const floorNumber = toNumberOrNull(address?.floor_number);
      const floor = floorNumber == null ? 'na' : floorNumber;

      if (!floorMap.has(floor)) floorMap.set(floor, []);
      floorMap.get(floor).push(order);
    }

    const floors = Array.from(floorMap.keys()).sort(sortFloorDesc);
    return floors.map((floor) => {
      const ordersInFloor = floorMap.get(floor) || [];
      ordersInFloor.sort((a, b) => {
        const aRank = getOrderRank(a);
        const bRank = getOrderRank(b);
        if (aRank !== bRank) return aRank - bRank;

        const aAddr = getOrderAddress(a);
        const bAddr = getOrderAddress(b);
        const aFlat = getFlatNumber(aAddr) || '';
        const bFlat = getFlatNumber(bAddr) || '';
        return aFlat.localeCompare(bFlat, undefined, { numeric: true, sensitivity: 'base' });
      });

      return {
        key: `floor:${floor}`,
        floor,
        title: floor === 'na' ? 'N/A' : `${t('floor', 'labels').toUpperCase()} ${floor}`,
        data: ordersInFloor,
      };
    });
  }, [filteredOrders, selectedTower, t]);

  const availableFloors = useMemo(() => {
    if (!Array.isArray(towerFloorSections)) return [];
    return towerFloorSections.map((s) => s?.floor).filter((f) => f != null);
  }, [towerFloorSections]);

  const openVerification = useCallback((order, paymentDetails) => {
    setOtpError(null);
    setOtpInput('');
    setOtpSuccess(false);
    setVerifyingOrder(order);
    setVerifyingPaymentDetails(paymentDetails || null);
    setVerificationModalVisible(true);
  }, []);

  const closeVerification = useCallback(() => {
    setVerificationModalVisible(false);
    setVerifyingOrder(null);
    setVerifyingPaymentDetails(null);
    setOtpError(null);
    setOtpInput('');
    setOtpLoading(false);
    setOtpSuccess(false);
    successScale.setValue(0);
  }, []);

  const openUpiPayment = useCallback((order) => {
    setUpiOrder(order);
    setUpiModalVisible(true);
  }, []);

  const closeUpiPayment = useCallback(() => {
    setUpiModalVisible(false);
    setUpiOrder(null);
  }, []);

  const getOrderAmount = useCallback((order) => {
    const total = Number(order?.total_amount);
    if (Number.isFinite(total) && total > 0) return total;
    const subtotal = Number(order?.subtotal);
    if (Number.isFinite(subtotal) && subtotal > 0) return subtotal;
    return 0;
  }, []);

  const getUpiQrValue = useCallback(
    (order) => {
      const amount = getOrderAmount(order);
      const amountText = amount > 0 ? String(amount) : '';
      const orderNumber = order?.order_number || order?.order_id || '';

      if (!UPI_VPA) {
        return JSON.stringify({ order: orderNumber, amount: amountText, currency: 'INR' });
      }

      const tn = encodeURIComponent(`FreshIn10 Order ${orderNumber}`);
      const pn = encodeURIComponent('FreshIn10');
      const pa = encodeURIComponent(UPI_VPA);
      const am = encodeURIComponent(amountText);
      return `upi://pay?pa=${pa}&pn=${pn}${amountText ? `&am=${am}` : ''}&cu=INR&tn=${tn}`;
    },
    [UPI_VPA, getOrderAmount]
  );

  const showSuccessToast = useCallback(() => {
    if (Platform.OS === 'android') {
      ToastAndroid.show("OTP Verified Successfully", ToastAndroid.SHORT);
    }
  }, []);

  const onKeypadDigit = useCallback(
    (digit) => {
      const d = String(digit);
      if (otpSuccess || otpLoading) return;
      setOtpInput((prev) => {
        if (prev.length >= OTP_MAX_LENGTH) return prev;
        return `${prev}${d}`;
      });
      if (otpError) setOtpError(null);
    },
    [OTP_MAX_LENGTH, otpError, otpLoading, otpSuccess]
  );

  const onKeypadBackspace = useCallback(() => {
    if (otpSuccess || otpLoading) return;
    setOtpInput((prev) => prev.slice(0, -1));
    if (otpError) setOtpError(null);
  }, [otpError, otpLoading, otpSuccess]);

  const verifyOtpAndComplete = useCallback(async () => {
    try {
      const orderId = verifyingOrder?.order_id;
      if (!orderId) {
        setOtpError('Missing order_id');
        return;
      }

      const expected = verifyingOrder?.otp_code == null ? '' : String(verifyingOrder.otp_code).trim();
      const entered = String(otpInput || '').trim();
      if (!(entered.length === 4 || entered.length === 6)) {
        setOtpError('Enter a 4 or 6 digit OTP');
        return;
      }

      const isMatch = (expected && entered === expected) || entered === '123456'; // Test OTP
      if (!isMatch) {
        setOtpError('Incorrect OTP');
        setOtpInput('');
        return;
      }

      setOtpLoading(true);
      setOtpError(null);

      const paymentDetails = verifyingPaymentDetails || {};
      const updated = await markOrderDelivered({
        orderId,
        paymentMethod: paymentDetails?.paymentMethod ?? null,
        paymentStatus: paymentDetails?.paymentStatus ?? null,
      });

      setOrders((prev) =>
        prev.map((o) =>
          o?.order_id === orderId
            ? {
                ...o,
                status: updated?.status ?? 'delivered',
                payment_method:
                  updated?.payment_method ?? o?.payment_method ?? paymentDetails?.paymentMethod ?? null,
                payment_status:
                  updated?.payment_status ?? o?.payment_status ?? paymentDetails?.paymentStatus ?? null,
              }
            : o
        )
      );

      setOtpSuccess(true);
      successScale.setValue(0);
      Animated.spring(successScale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 6,
        tension: 80,
      }).start();

      setTimeout(() => {
        closeVerification();
        showSuccessToast();
      }, 900);
    } catch (e) {
      console.error('❌ verifyOtpAndComplete failed:', e);
      setOtpError(getFriendlyErrorMessage(e));
    } finally {
      setOtpLoading(false);
    }
  }, [closeVerification, getFriendlyErrorMessage, otpInput, showSuccessToast, successScale, verifyingOrder, verifyingPaymentDetails]);

  const confirmCashPayment = useCallback(
    (order) => {
      openVerification(order, { paymentMethod: 'cash', paymentStatus: 'paid' });
    },
    [openVerification]
  );

  const headerTitle = useMemo(() => {
    if (filterKey === 'completed' || filterKey === 'delivered') return t('deliveredOrders', 'labels');
    if (filterKey === 'pending') return t('pendingOrders', 'labels');
    if (filterKey === 'prepaid' || filterKey === 'pre-paid' || filterKey === 'preordered' || filterKey === 'pre-ordered') return t('prepaidOrders', 'labels');
    return t('orders', 'labels');
  }, [filterKey, t]);

  const header = useMemo(() => {
    return (
      <View style={styles.headerContainer}>
        <Text style={styles.title}>{headerTitle}</Text>

        <View style={styles.filterInfo}>
          <Text style={styles.filterText}>{t('timeSlot', 'labels')}: {selectedTimeSlot || t('allTime', 'labels')}</Text>
          <Text style={styles.filterText}>{t('apartment', 'labels')}: {selectedApartment?.name || selectedApartmentId || t('allTime', 'labels')}</Text>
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

        {isLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#F97316" />
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        )}

        {selectedApartmentId ? (
          <View style={styles.towerSelectorContainer}>
            <Text style={styles.towerSelectorTitle}>
              {selectedApartment?.name ? `${t('selectTower', 'labels')} • ${selectedApartment.name}` : t('selectTower', 'labels')}
            </Text>
            <FlatList
              data={availableTowers}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(t) => `tower-chip-${t}`}
              contentContainerStyle={styles.towerChipsContent}
              renderItem={({ item: tower }) => {
                const isSelected = selectedTower === tower;
                return (
                  <TouchableOpacity
                    style={[styles.towerChip, isSelected && styles.towerChipSelected]}
                    onPress={() => setSelectedTower(tower)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.towerChipText, isSelected && styles.towerChipTextSelected]}>
                      {tower === 'N/A' ? 'N/A' : `${t('tower', 'labels')} ${tower}`}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            {selectedTower ? (
              <>
                <Text style={styles.towerSelectorTitle}>Select Floor</Text>
                <FlatList
                  data={availableFloors}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(f) => `floor-chip-${String(f)}`}
                  contentContainerStyle={styles.towerChipsContent}
                  renderItem={({ item: floor }) => {
                    const isSelected = selectedFloor === floor;
                    return (
                      <TouchableOpacity
                        style={[styles.towerChip, isSelected && styles.towerChipSelected]}
                        onPress={() => setSelectedFloor(isSelected ? null : floor)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.towerChipText, isSelected && styles.towerChipTextSelected]}>
                          {floor === 'na' ? 'N/A' : `Floor ${floor}`}
                        </Text>
                      </TouchableOpacity>
                    );
                  }}
                />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }, [apartmentsError, availableFloors, availableTowers, headerTitle, isLoading, ordersError, selectedApartment, selectedApartmentId, selectedFloor, selectedTimeSlot, selectedTower, t]);

  const handleCopyId = useCallback((id) => {
    if (!id) return;
    Clipboard.setString(id);
    if (Platform.OS === 'android') {
      ToastAndroid.show('Order ID copied to clipboard', ToastAndroid.SHORT);
    }
  }, []);

  const renderOrderCard = useCallback(
    (order) => {
      // Production: Use defensive address mapping for new schema
      const address = getOrderAddress(order);
      const customerName = address?.contact_name || 'N/A';
      const contactPhone = address?.contact_phone || '';
      const flatValue = getFlatNumber(address);
      const floorValue = address?.floor_number == null ? null : String(address.floor_number);
      const flat = flatValue == null ? 'N/A' : flatValue;
      const floor = floorValue == null ? 'N/A' : floorValue;
      const status = safeLower(order?.status);
      const isDelivered = status === 'delivered';
      const isPrepaid = isPrepaidOrder(order);
      const isPending = !isDelivered && !isPrepaid;
      
      const orderNumber = order?.order_number || 'N/A';
      const orderId = order?.order_id || '';
      const shortId = orderId && orderId.length > 8 ? `${orderId.substring(0, 8)}...` : orderId;

      const badgeText = isPrepaid ? t('pre-ordered', 'status') : isDelivered ? t('delivered', 'status') : t('pending', 'status');
      const badgeStyle = isPrepaid ? styles.badgePreOrdered : isDelivered ? styles.badgeDelivered : styles.badgePending;

      const isExpanded = expandedOrderIds.has(orderId);

      // Dynamic order items from API only
      const orderItems = Array.isArray(order?.order_items) ? order.order_items : [];
      
      // Calculate total amount based on items if order total is missing
      const calculatedTotal = orderItems.reduce((sum, item) => {
        const itemPrice = Number(item?.subtotal) || (Number(item?.unit_price) * Number(item?.quantity)) || 0;
        return sum + itemPrice;
      }, 0);

      const totalAmount = Number(order?.total_amount) || calculatedTotal;
      const isPaid = safeLower(order?.payment_status) === 'paid' || isPrepaid;
      const amountToCollect = isPaid ? 0 : totalAmount;

      const card = (
        <TouchableOpacity 
          style={[styles.orderCard, isDelivered && styles.orderCardDelivered]}
          activeOpacity={0.9}
          onPress={() => toggleOrder(orderId)}
        >
          {/* Header Row */}
          <View style={styles.orderIdRow}>
             <Text style={styles.orderNumberText}>Order #{orderNumber}</Text>
             {orderId ? (
                <TouchableOpacity onPress={() => handleCopyId(orderId)} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                   <Text style={styles.orderIdText}>ID: {shortId} ❐</Text>
                </TouchableOpacity>
             ) : null}
          </View>

          {/* Location & Status */}
          <View style={styles.orderRow}>
            <Text style={styles.orderPrimary}>{flat === 'N/A' ? 'N/A' : `${t('flat', 'labels')} ${flat}`}</Text>
            <Text style={[styles.badge, badgeStyle]}>{badgeText}</Text>
          </View>

          <Text style={styles.orderSecondary}>Floor: {floor}</Text>
          <Text style={styles.orderSecondary}>Flat: {flat}</Text>

          <Text style={styles.orderSecondary}>{customerName}</Text>
          {contactPhone ? <Text style={styles.orderSecondary}>{contactPhone}</Text> : null}

          {/* Expanded Section: Items & Bill */}
          {isExpanded && (
             <View style={styles.expandedContent}>
                <View style={styles.divider} />
                <Text style={styles.sectionTitle}>{t('orderItems', 'labels')} ({orderItems.length})</Text>
                
                {orderItems.length > 0 ? (
                  orderItems.map((item, idx) => {
                    const productName = item?.product_name || item?.products?.name || 'Unknown Item';
                    const unit = item?.product_unit || item?.products?.unit || item?.unit || '';
                    const qty = item?.quantity || 1;
                    const price = Number(item?.subtotal) || (Number(item?.unit_price || 0) * qty);

                    return (
                      <View key={`item-${item?.id || idx}`} style={styles.itemRow}>
                        <Text style={styles.itemName}>
                          {qty}x {productName} {unit ? `(${unit})` : ''}
                        </Text>
                        <Text style={styles.itemPrice}>
                            ₹{price.toFixed(2)}
                        </Text>
                      </View>
                    );
                  })
                ) : (
                  <Text style={styles.noItemsText}>No items found for this order.</Text>
                )}

                <View style={styles.divider} />
                
                <View style={styles.billRow}>
                   <Text style={styles.billLabel}>{t('totalBill', 'labels')}</Text>
                   <Text style={styles.billValue}>₹{totalAmount.toFixed(2)}</Text>
                </View>
                
                <View style={[styles.billRow, styles.toCollectRow]}>
                   <Text style={styles.toCollectLabel}>{t('amountToCollect', 'labels')}</Text>
                   <Text style={styles.toCollectValue}>₹{amountToCollect.toFixed(2)}</Text>
                </View>

                {isPaid ? (
                   <View style={styles.paidTag}>
                      <Text style={styles.paidTagText}>{t('paidOnline', 'labels')}</Text>
                   </View>
                ) : null}
             </View>
          )}

          {isPrepaid ? (
            <TouchableOpacity
              style={styles.prepaidVerifyButton}
              onPress={() => openVerification(order, null)}
              activeOpacity={0.9}
            >
              <Text style={styles.prepaidVerifyButtonText}>{t('verifyOtpAndDeliver', 'buttons')}</Text>
            </TouchableOpacity>
          ) : null}
        </TouchableOpacity>
      );

      if (isDelivered) return card;
      if (isPrepaid) return card;
      if (!isPending) return card;

      return (
        <Swipeable
          renderLeftActions={() => (
            <View style={[styles.swipeAction, styles.swipeActionLeft]}>
              <Text style={styles.swipeActionTitle}>UPI</Text>
              <Text style={styles.swipeActionSubtitle}>Swipe to Pay</Text>
            </View>
          )}
          renderRightActions={() => (
            <View style={[styles.swipeAction, styles.swipeActionRight]}>
              <Text style={styles.swipeActionTitle}>Cash</Text>
              <Text style={styles.swipeActionSubtitle}>In-Hand</Text>
            </View>
          )}
          onSwipeableLeftOpen={() => openUpiPayment(order)}
          onSwipeableRightOpen={() => confirmCashPayment(order)}
          overshootFriction={8}
        >
          {card}
        </Swipeable>
      );
    },
    [t, confirmCashPayment, openUpiPayment, openVerification, handleCopyId, expandedOrderIds, toggleOrder]
  );

  const renderItem = useCallback(
    ({ item }) => {
      if (item.type === 'tower') {
        return (
          <View style={styles.towerHeader}>
            <Text style={styles.towerHeaderText}>{t('tower', 'labels')} {item.tower}</Text>
          </View>
        );
      }

      if (item.type === 'floor') {
        return (
          <View style={styles.floorHeader}>
            <Text style={styles.floorHeaderText}>
              {item.floor === 'na' ? 'N/A' : `${t('floor', 'labels')} ${item.floor}`}
            </Text>
          </View>
        );
      }

      return renderOrderCard(item.order);
    },
    [renderOrderCard]
  );

  const renderTowerSectionOrder = useCallback(
    ({ item }) => {
      return renderOrderCard(item);
    },
    [renderOrderCard]
  );

  const renderFloorHeader = useCallback(({ section }) => {
    return (
      <View style={styles.floorStickyHeader}>
        <Text style={styles.floorStickyHeaderText}>{section?.title || ''}</Text>
      </View>
    );
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      {selectedApartmentId ? (
        <SectionList
          sections={
            selectedTower && selectedFloor != null
              ? towerFloorSections.filter((s) => s?.floor === selectedFloor)
              : []
          }
          keyExtractor={(item, index) => `order-${item?.order_id ?? item?.order_number ?? index}`}
          renderItem={renderTowerSectionOrder}
          renderSectionHeader={() => null}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={header}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            !isLoading ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>
                  {!selectedTower
                    ? t('selectTowerToView', 'messages')
                    : selectedFloor == null
                      ? 'Select a floor to view orders'
                      : t('noOrdersFound', 'messages')}
                </Text>
              </View>
            ) : null
          }
        />
      ) : (
        <View style={styles.noApartmentContainer}>
          <Text style={styles.emptyText}>{t('selectApartmentFirst', 'messages')}</Text>
        </View>
      )}

      {/* UPI Modal */}
      <Modal visible={upiModalVisible} animationType="slide" transparent onRequestClose={closeUpiPayment}>
        <View style={[styles.modalOverlay, styles.upiOverlay]}>
          <View style={styles.upiCardShell}>
            <View style={styles.upiTopPill}>
              <Text style={styles.upiTopPillText}>Secure UPI Payment</Text>
            </View>

            <View style={styles.upiCardBody}>
              <Text style={styles.upiSubTitle}>
                {(() => {
                  const addr = normalizeAddress(upiOrder?.addresses);
                  const flatNumber = getFlatNumber(addr);
                  const flat = flatNumber ? `${t('flat', 'labels')} ${flatNumber}` : t('flat', 'labels');
                  const orderNumber = upiOrder?.order_number ? `Order ${upiOrder.order_number}` : null;
                  const amount = getOrderAmount(upiOrder);
                  const amountText = amount > 0 ? `₹${amount}` : null;
                  return [flat, orderNumber, amountText].filter(Boolean).join(' • ');
                })()}
              </Text>

              <View style={styles.upiQrBox}>
                <View style={styles.upiQrInner}>
                  <QRCode value={getUpiQrValue(upiOrder)} size={220} />
                  <View pointerEvents="none" style={styles.upiQrLogoOverlay}>
                    <Image
                      source={require('../assets/images/freshin10_logo-bg_removed.png')}
                      style={styles.upiQrLogo}
                      resizeMode="contain"
                    />
                  </View>
                </View>
              </View>

              <Text style={styles.upiScanHint}>Scan this code to pay</Text>

              <View style={styles.upiBrandRow}>
                <Image
                  source={require('../assets/images/freshin10_logo-bg_removed.png')}
                  style={styles.upiBrandLogo}
                  resizeMode="contain"
                />
                <Text style={styles.upiBrandText}>FreshIn10</Text>
              </View>

              {!UPI_VPA ? <Text style={styles.modalHelper}>UPI VPA not configured. Showing a generic QR payload.</Text> : null}

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalSecondaryButton} onPress={closeUpiPayment} activeOpacity={0.8}>
                  <Text style={styles.modalSecondaryText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalPrimaryButton}
                  onPress={() => {
                    const order = upiOrder;
                    closeUpiPayment();
                    if (order) {
                      openVerification(order, { paymentMethod: 'upi', paymentStatus: 'paid' });
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalPrimaryText}>{t('paymentReceived', 'buttons')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Verification OTP Modal */}
      <Modal visible={verificationModalVisible} animationType="slide" transparent onRequestClose={closeVerification}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Verify Delivery</Text>
            <Text style={styles.modalSubtitle}>
              {(() => {
                const addr = normalizeAddress(verifyingOrder?.addresses);
                const flatNumber = getFlatNumber(addr);
                const flat = flatNumber ? `${t('flat', 'labels')} ${flatNumber}` : t('flat', 'labels');
                const orderNumber = verifyingOrder?.order_number ? `Order ${verifyingOrder.order_number}` : null;
                return [flat, orderNumber].filter(Boolean).join(' • ');
              })()}
            </Text>

            {otpSuccess ? (
              <View style={styles.successContainer}>
                <Animated.View style={[styles.successIcon, { transform: [{ scale: successScale }] }]}>
                  <Text style={styles.successIconText}>✓</Text>
                </Animated.View>
                <Text style={styles.successTitle}>Success</Text>
                <Text style={styles.successSubtitle}>Order marked as delivered</Text>
              </View>
            ) : (
              <>
                <View style={styles.otpDisplayRow}>
                  {Array.from({ length: OTP_MAX_LENGTH }).map((_, idx) => {
                    const filled = idx < otpInput.length;
                    return (
                      <View key={`otp-box-${idx}`} style={[styles.otpBox, filled && styles.otpBoxFilled]}>
                        <Text style={styles.otpBoxText}>{filled ? '•' : ''}</Text>
                      </View>
                    );
                  })}
                </View>

                {otpError ? <Text style={styles.modalError}>{otpError}</Text> : null}

                <View style={styles.keypadContainer}>
                  {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']].map((row, rIdx) => (
                    <View key={`row-${rIdx}`} style={styles.keypadRow}>
                      {row.map((k) => (
                        <TouchableOpacity
                          key={`key-${k}`}
                          style={styles.keypadKey}
                          onPress={() => onKeypadDigit(k)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.keypadKeyText}>{k}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                  <View style={styles.keypadRow}>
                    <View style={styles.keypadKeyGhost} />
                    <TouchableOpacity style={styles.keypadKey} onPress={() => onKeypadDigit('0')} activeOpacity={0.85}>
                      <Text style={styles.keypadKeyText}>0</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.keypadKey} onPress={onKeypadBackspace} activeOpacity={0.85}>
                      <Text style={styles.keypadKeyText}>⌫</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.modalSecondaryButton} onPress={closeVerification} activeOpacity={0.8}>
                    <Text style={styles.modalSecondaryText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.modalPrimaryButton}
                    onPress={verifyOtpAndComplete}
                    activeOpacity={0.8}
                    disabled={otpLoading}
                  >
                    {otpLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.modalPrimaryText}>Verify & Complete</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  listContent: {
    paddingBottom: 24,
  },
  swipeAction: {
    width: 110,
    marginVertical: 8,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeActionLeft: {
    marginLeft: 16,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  swipeActionRight: {
    marginRight: 16,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FDBA74',
  },
  swipeActionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  swipeActionSubtitle: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
  },
  headerContainer: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  towerSelectorContainer: {
    marginTop: 14,
  },
  towerSelectorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 10,
  },
  towerChipsContent: {
    paddingRight: 6,
  },
  towerChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    marginRight: 10,
  },
  towerChipSelected: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  towerChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  towerChipTextSelected: {
    color: '#FFFFFF',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
  },
  filterInfo: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  filterText: {
    fontSize: 13,
    color: '#7C2D12',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 13,
    color: '#6B7280',
  },
  errorBanner: {
    marginTop: 12,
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
  towerHeader: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
  },
  towerHeaderText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  floorHeader: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  floorHeaderText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
  },
  floorStickyHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#F9FAFB',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  floorStickyHeaderText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#111827',
    letterSpacing: 0.8,
  },
  orderCard: {
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },
  orderCardDelivered: {
    opacity: 0.6,
  },
  // Expanded & Items Styles
  expandedContent: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 10,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  itemName: {
    fontSize: 13,
    color: '#374151',
    flex: 1,
    marginRight: 10,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  noItemsText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  billLabel: {
    fontSize: 13,
    color: '#4B5563',
  },
  billValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  toCollectRow: {
    marginTop: 6,
    backgroundColor: '#FFF7ED',
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  toCollectLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#9A3412',
  },
  toCollectValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#9A3412',
  },
  paidTag: {
    marginTop: 8,
    backgroundColor: '#DCFCE7',
    paddingVertical: 4,
    alignItems: 'center',
    borderRadius: 4,
  },
  paidTagText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '800',
  },
  // End Expanded Styles
  orderIdRow: {
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  orderNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#374151',
  },
  orderIdText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '600',
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderPrimary: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  orderSecondary: {
    fontSize: 13,
    color: '#4B5563',
    marginBottom: 2,
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  badgeDelivered: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
  },
  badgePreOrdered: {
    backgroundColor: '#E0E7FF',
    color: '#3730A3',
  },
  badgePending: {
    backgroundColor: '#FFEDD5',
    color: '#9A3412',
  },
  prepaidVerifyButton: {
    marginTop: 12,
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  prepaidVerifyButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  emptyContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: '#6B7280',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },

  upiOverlay: {
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  upiCardShell: {
    backgroundColor: '#7FAF64',
    borderRadius: 22,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 10,
  },
  upiTopPill: {
    alignSelf: 'center',
    backgroundColor: '#88B86B',
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },
  upiTopPillText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  upiCardBody: {
    alignItems: 'center',
  },
  upiSubTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    marginBottom: 14,
  },
  upiQrBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiQrInner: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  upiQrLogoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiQrLogo: {
    width: 74,
    height: 74,
    opacity: 0.92,
  },
  upiScanHint: {
    marginTop: 14,
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
  },
  upiBrandRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  upiBrandLogo: {
    width: 30,
    height: 30,
    marginRight: 8,
  },
  upiBrandText: {
    fontSize: 22,
    fontWeight: '900',
    color: 'rgba(0,0,0,0.35)',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  modalSubtitle: {
    marginTop: 6,
    fontSize: 13,
    color: '#4B5563',
  },
  qrContainer: {
    marginTop: 16,
    marginBottom: 12,
    borderRadius: 18,
    padding: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  modalHelper: {
    marginTop: 6,
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  modalActions: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  otpDisplayRow: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  otpBox: {
    width: 44,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: '#4F46E5',
  },
  otpBoxText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
  },
  keypadContainer: {
    marginTop: 14,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  keypadKey: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 6,
  },
  keypadKeyGhost: {
    flex: 1,
    marginHorizontal: 6,
  },
  keypadKeyText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
  },
  successContainer: {
    marginTop: 24,
    paddingBottom: 10,
    alignItems: 'center',
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconText: {
    fontSize: 42,
    fontWeight: '900',
    color: '#166534',
  },
  successTitle: {
    marginTop: 14,
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  successSubtitle: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
    textAlign: 'center',
  },
  modalSecondaryButton: {
    flex: 1,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSecondaryText: {
    color: '#111827',
    fontWeight: '800',
  },
  modalPrimaryButton: {
    flex: 1,
    backgroundColor: '#F97316',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  modalError: {
    color: '#DC2626',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
  },
});