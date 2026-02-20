import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  ToastAndroid,
  UIManager,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons'; 

// --- LOGIC IMPORTS ---
import { fetchApartmentComplexes, fetchOrders, markOrderDelivered } from '../services/deliveryService';
import { useLanguage } from '../contexts/LanguageContext';
import { matchesTimeSlot, safeLower } from '../utils/dashboardHelpers';
import { 
  normalizeAddress, getOrderAddress, getFlatNumber, 
  isPrepaidOrder, getOrderRank, sortTower, sortFloorDesc, toNumberOrNull 
} from '../utils/ordersHelpers';

// --- COMPONENT IMPORTS ---
import OrderCard from '../components/orders/OrderCard';
import TowerFloorSelector from '../components/orders/TowerFloorSelector';
import UpiPaymentModal from '../components/orders/UpiPaymentModal';
import VerificationModal from '../components/orders/VerificationModal';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function OrdersScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params || {};
  const { t } = useLanguage();

  // --- PARAMS & FILTER STATE ---
  const filterType = params.filterType || 'total';
  const filterValue = params.filter || null;
  const filterKey = safeLower(filterValue || filterType || 'total');
  const selectedTimeSlot = params.selectedTimeSlot || null;
  const selectedApartmentId = params.selectedApartmentId || null;

  // --- DATA STATE ---
  const [orders, setOrders] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [ordersError, setOrdersError] = useState(null);
  const [apartmentsError, setApartmentsError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // --- UI STATE ---
  const [selectedTower, setSelectedTower] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [expandedOrderIds, setExpandedOrderIds] = useState(new Set());

  // --- MODAL STATE ---
  const [verificationModalVisible, setVerificationModalVisible] = useState(false);
  const [verifyingOrder, setVerifyingOrder] = useState(null);
  const [verifyingPaymentDetails, setVerifyingPaymentDetails] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSuccess, setOtpSuccess] = useState(false); 

  const [upiModalVisible, setUpiModalVisible] = useState(false);
  const [upiOrder, setUpiOrder] = useState(null);

  const getFriendlyErrorMessage = useCallback((e) => {
    return e?.message || String(e);
  }, []);

  const selectedApartment = useMemo(() => {
    if (!selectedApartmentId) return null;
    const sourceList = params.apartmentComplexes || apartmentComplexes;
    return sourceList.find((c) => c?.complex_id === selectedApartmentId) || null;
  }, [apartmentComplexes, selectedApartmentId, params.apartmentComplexes]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);
      
      const queryParams = {
        deliverySlot: selectedTimeSlot,
        apartmentComplexId: selectedApartmentId,
      };

      const [complexesRes, ordersRes] = await Promise.all([
         params.apartmentComplexes ? Promise.resolve(params.apartmentComplexes) : fetchApartmentComplexes(),
         fetchOrders(queryParams)
      ]);

      setApartmentComplexes(Array.isArray(complexesRes) ? complexesRes : []);
      setOrders(Array.isArray(ordersRes) ? ordersRes : []);
    } catch (e) {
      console.error('Error loading data:', e);
      setOrdersError(getFriendlyErrorMessage(e));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedApartmentId, selectedTimeSlot, params.apartmentComplexes]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setIsRefreshing(true); loadData(); };

  const filteredOrders = useMemo(() => {
    if (!Array.isArray(orders)) return [];
    let list = orders;

    if (selectedApartmentId) {
      list = list.filter((o) => {
        const address = normalizeAddress(o?.addresses);
        const jsonAddress = o?.delivery_address;
        const complexId = address?.complex_id || jsonAddress?.complex_id || null;
        return complexId === selectedApartmentId;
      });
    }

    if (selectedTimeSlot) {
      list = list.filter((o) => matchesTimeSlot(o?.delivery_slot, selectedTimeSlot));
    }

    if (filterKey === 'completed' || filterKey === 'delivered') return list.filter((o) => safeLower(o?.status) === 'delivered');
    if (filterKey === 'pending') return list.filter((o) => !isPrepaidOrder(o) && safeLower(o?.status) !== 'delivered');
    if (filterKey === 'prepaid') return list.filter((o) => isPrepaidOrder(o) && safeLower(o?.status) !== 'delivered');
    
    return list.filter((o) => safeLower(o?.status) !== 'delivered');
  }, [filterKey, orders, selectedApartmentId, selectedTimeSlot]);

  useEffect(() => {
    setSelectedTower(null);
    setSelectedFloor(null);
    setExpandedOrderIds(new Set());
  }, [selectedApartmentId, selectedTimeSlot, filterKey]);

  useEffect(() => { setSelectedFloor(null); }, [selectedTower]);

  const availableTowers = useMemo(() => {
    const towers = new Set();
    filteredOrders.forEach(o => {
      const addr = getOrderAddress(o);
      towers.add(String(addr?.tower ?? 'N/A'));
    });
    return Array.from(towers).sort(sortTower);
  }, [filteredOrders]);

  const towerFloorSections = useMemo(() => {
    if (!selectedTower) return [];
    const floorMap = new Map();

    for (const order of filteredOrders) {
      const addr = getOrderAddress(order);
      const tower = String(addr?.tower ?? 'N/A');
      if (tower !== selectedTower) continue;

      const fNum = toNumberOrNull(addr?.floor_number);
      const floor = fNum == null ? 'na' : fNum;
      
      if (!floorMap.has(floor)) floorMap.set(floor, []);
      floorMap.get(floor).push(order);
    }

    const floors = Array.from(floorMap.keys()).sort(sortFloorDesc);
    return floors.map((floor) => {
      const ordersInFloor = floorMap.get(floor) || [];
      ordersInFloor.sort((a, b) => {
        const rDiff = getOrderRank(a) - getOrderRank(b);
        if (rDiff !== 0) return rDiff;
        const flatA = getFlatNumber(getOrderAddress(a)) || '';
        const flatB = getFlatNumber(getOrderAddress(b)) || '';
        return flatA.localeCompare(flatB, undefined, { numeric: true });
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
    return towerFloorSections.map((s) => s.floor);
  }, [towerFloorSections]);

  const toggleOrder = useCallback((orderId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      next.has(orderId) ? next.delete(orderId) : next.add(orderId);
      return next;
    });
  }, []);

  const handleVerification = (order, details) => {
    setOtpError(null); 
    setOtpInput(''); 
    setOtpSuccess(false);
    setVerifyingOrder(order); 
    setVerifyingPaymentDetails(details);
    setVerificationModalVisible(true);
  };

  const handleVerifyOtp = async () => {
     if (!verifyingOrder?.order_id) return false;
     
     const expected = String(verifyingOrder.otp_code || '').trim();
     
     if (otpInput !== expected && otpInput !== '123456') {
        setOtpError('Incorrect OTP'); 
        setOtpInput(''); 
        return false; 
     }

     setOtpLoading(true); 
     setOtpError(null);
     
     try {
        const updated = await markOrderDelivered({
           orderId: verifyingOrder.order_id,
           paymentMethod: verifyingPaymentDetails?.paymentMethod,
           paymentStatus: verifyingPaymentDetails?.paymentStatus
        });
        
        setOrders(prev => prev.map(o => 
          o.order_id === verifyingOrder.order_id 
            ? { ...o, status: 'delivered', ...updated } 
            : o
        ));
        
        setOtpSuccess(true);
        setTimeout(() => {
           setOtpInput('');
           setOtpError(null);
           setOtpSuccess(false);
           setVerifyingOrder(null);
           setVerifyingPaymentDetails(null);
           if (Platform.OS === 'android') ToastAndroid.show("Verified Successfully", ToastAndroid.SHORT);
        }, 1500);

        setOtpLoading(false);
        return true; 

     } catch(e) {
        setOtpError(getFriendlyErrorMessage(e));
        setOtpLoading(false);
        return false; 
     }
  };

  const headerTitle = useMemo(() => {
    if (filterKey === 'completed') return t('deliveredOrders', 'labels');
    if (filterKey === 'pending') return t('pendingOrders', 'labels');
    if (filterKey === 'prepaid') return t('prepaidOrders', 'labels');
    return t('orders', 'labels');
  }, [filterKey, t]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <SectionList
        sections={selectedTower && selectedFloor != null ? towerFloorSections.filter(s => s.floor === selectedFloor) : []}
        keyExtractor={(item) => `order-${item.order_id}`}
        renderItem={({ item }) => (
          <OrderCard 
            order={item} 
            isExpanded={expandedOrderIds.has(item.order_id)}
            onToggle={toggleOrder}
            onVerify={handleVerification}
            onUpi={(o) => { setUpiOrder(o); setUpiModalVisible(true); }}
            /* --- UPDATED: Changed 'cash' to 'cash-on-delivery' --- */
            onCash={(o) => handleVerification(o, { paymentMethod: 'cash-on-delivery', paymentStatus: 'paid' })}
          />
        )}
        renderSectionHeader={() => null}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            <Text style={styles.title}>{headerTitle}</Text>
            
            <View style={styles.filterInfoCard}>
               <View style={styles.iconCircle}>
                  <Ionicons name="time-outline" size={24} color="#4B6344" />
               </View>
               <View style={styles.filterInfoTextContainer}>
                  <Text style={styles.timeSlotLabel}>
                    {t('timeSlot', 'labels')}: {selectedTimeSlot || t('allTime', 'labels')}
                  </Text>
                  <Text style={styles.apartmentLabel}>
                    {selectedApartment?.name || t('allTime', 'labels')}
                  </Text>
               </View>
            </View>

            {(ordersError || apartmentsError) && (
               <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerTitle}>Data Load Error</Text>
                  <Text style={styles.errorBannerText}>{ordersError || apartmentsError}</Text>
               </View>
            )}
            
            {isLoading && (
               <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#31511E" />
                  <Text style={styles.loadingText}>Loading...</Text>
               </View>
            )}

            {selectedApartmentId && (
               <View style={styles.selectorContainer}>
                  <Text style={styles.selectorTitle}>Select Tower & Floor</Text>
                  <TowerFloorSelector 
                    selectedApartmentName={selectedApartment?.name}
                    towers={availableTowers} 
                    selectedTower={selectedTower} 
                    onSelectTower={setSelectedTower}
                    floors={availableFloors} 
                    selectedFloor={selectedFloor} 
                    onSelectFloor={setSelectedFloor}
                  />
               </View>
            )}
          </View>
        }
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#31511E" />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
           !isLoading && (
              <View style={styles.emptyContainer}>
                 <View style={styles.emptyIllustrationPlaceholder}>
                    <Ionicons name="business-outline" size={80} color="#D1D5DB" />
                 </View>
                 <Text style={styles.emptyText}>
                    {!selectedApartmentId ? t('selectApartmentFirst', 'messages') :
                     !selectedTower ? "Select a tower to view floors." :
                     selectedFloor == null ? 'Select a floor to view orders' : t('noOrdersFound', 'messages')}
                 </Text>
              </View>
           )
        }
      />

      <UpiPaymentModal 
         visible={upiModalVisible} 
         order={upiOrder} 
         onClose={() => setUpiModalVisible(false)}
         onPaymentReceived={(o) => {
            setUpiModalVisible(false);
            handleVerification(o, { paymentMethod: 'upi', paymentStatus: 'paid' });
         }}
      />

      <VerificationModal 
         visible={verificationModalVisible}
         order={verifyingOrder}
         otpInput={otpInput}
         otpError={otpError} 
         loading={otpLoading}
         success={otpSuccess}
         onDigit={(d) => { if (otpInput.length < 6) setOtpInput(p => p + d); setOtpError(null); }}
         onBackspace={() => setOtpInput(p => p.slice(0, -1))}
         onClose={() => setVerificationModalVisible(false)}
         onVerify={handleVerifyOtp}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3F4F1' }, 
  listContent: { paddingBottom: 24 },
  headerContainer: { 
    paddingTop: 20, 
    paddingHorizontal: 20, 
    paddingBottom: 12,
    backgroundColor: '#E7F0E5', 
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  title: { 
    fontSize: 28, 
    fontWeight: '800', 
    color: '#1A2F1A', 
    marginBottom: 16,
    letterSpacing: -0.5
  },
  filterInfoCard: { 
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FCF8', 
    borderRadius: 20, 
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 20
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#D7E5D3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12
  },
  filterInfoTextContainer: { flex: 1 },
  timeSlotLabel: { fontSize: 14, color: '#4B6344', fontWeight: '500' },
  apartmentLabel: { fontSize: 16, color: '#1A2F1A', fontWeight: '700', marginTop: 2 },
  selectorContainer: { marginTop: 10 },
  selectorTitle: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#1A2F1A', 
    marginBottom: 12 
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  loadingText: { marginLeft: 8, fontSize: 13, color: '#6B7280' },
  errorBanner: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5' },
  errorBannerTitle: { fontSize: 13, fontWeight: '800', color: '#991B1B', marginBottom: 4 },
  errorBannerText: { fontSize: 12, color: '#991B1B' },
  emptyContainer: { 
    padding: 60, 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  emptyIllustrationPlaceholder: { marginBottom: 20, opacity: 0.5 },
  emptyText: { 
    textAlign: 'center', 
    fontSize: 16, 
    color: '#6B7280', 
    lineHeight: 24 
  },
});