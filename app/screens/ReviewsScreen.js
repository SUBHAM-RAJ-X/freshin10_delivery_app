import { Ionicons } from '@expo/vector-icons'; // Assuming Expo or similar for icons
import { useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchApartmentComplexes, fetchOrders } from '../services/deliveryService';

const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '02:00 PM - 04:00 PM',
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

const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

const matchesTimeSlot = (slotValue, selectedSlot) => {
  if (!selectedSlot) return true;
  if (!slotValue) return false;
  return String(slotValue).trim().toLowerCase() === String(selectedSlot).trim().toLowerCase();
};

const toNumberOrNull = (v) => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export default function ReviewsScreen() {
  const route = useRoute();
  const params = route.params || {};

  const selectedTimeSlot = params.selectedTimeSlot || null;
  const selectedApartmentId = params.selectedApartmentId || null;

  const [orders, setOrders] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [ordersError, setOrdersError] = useState(null);
  const [apartmentsError, setApartmentsError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const getFriendlyErrorMessage = useCallback((e) => {
    const code = e?.code || e?.error?.code || e?.cause?.code || null;
    if (code === '42501') {
      return 'Access restricted. Please check partner permissions.';
    }
    return e?.message || String(e);
  }, []);

  const selectedApartment = useMemo(() => {
    if (!selectedApartmentId) return null;
    return apartmentComplexes.find((c) => c?.complex_id === selectedApartmentId) || null;
  }, [apartmentComplexes, selectedApartmentId]);

  const loadApartmentComplexes = useCallback(async () => {
    try {
      setApartmentsError(null);
      const complexes = await fetchApartmentComplexes();
      setApartmentComplexes(Array.isArray(complexes) ? complexes : []);
    } catch (e) {
      console.error('❌ ReviewsScreen: loadApartmentComplexes failed:', e);
      setApartmentsError(getFriendlyErrorMessage(e));
      setApartmentComplexes([]);
    }
  }, [getFriendlyErrorMessage]);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);

      const today = getTodayDate();
      const slotToUse = TIME_SLOTS.includes(selectedTimeSlot) ? selectedTimeSlot : selectedTimeSlot;

      const result = await fetchOrders({
        deliveryDate: today,
        deliverySlot: slotToUse,
        apartmentComplexId: selectedApartmentId,
      });

      const list = Array.isArray(result) ? result : [];
      setOrders(list);
    } catch (e) {
      console.error('❌ ReviewsScreen: loadOrders failed:', e);
      setOrdersError(getFriendlyErrorMessage(e));
      setOrders([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [getFriendlyErrorMessage, selectedApartmentId, selectedTimeSlot]);

  useEffect(() => {
    loadApartmentComplexes();
  }, [loadApartmentComplexes]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadOrders();
  }, [loadOrders]);

  const reviews = useMemo(() => {
    let list = Array.isArray(orders) ? orders : [];

    if (selectedApartmentId) {
      list = list.filter((o) => {
        const addr = normalizeAddress(o?.addresses);
        const complexId = addr?.complex_id ?? null;
        return complexId === selectedApartmentId;
      });
    }

    if (selectedTimeSlot) {
      list = list.filter((o) => matchesTimeSlot(o?.delivery_slot, selectedTimeSlot));
    }

    list = list.filter((o) => o?.rating != null || o?.feedback_comment);

    list.sort((a, b) => {
      const aAddr = normalizeAddress(a?.addresses);
      const bAddr = normalizeAddress(b?.addresses);
      const aFlat = String(aAddr?.room_number || '');
      const bFlat = String(bAddr?.room_number || '');
      return aFlat.localeCompare(bFlat, undefined, { numeric: true, sensitivity: 'base' });
    });

    return list;
  }, [orders, selectedApartmentId, selectedTimeSlot]);

  const averagePartnerRating = useMemo(() => {
    const deliveredWithRating = (orders || []).filter((o) => {
      const s = safeLower(o?.status);
      return s === 'delivered' && o?.rating != null;
    });

    let sum = 0;
    let count = 0;
    for (const o of deliveredWithRating) {
      const n = Number(o?.rating);
      if (!Number.isFinite(n) || n <= 0) continue;
      sum += n;
      count += 1;
    }

    if (count === 0) return null;
    return Math.round((sum / count) * 10) / 10;
  }, [orders]);

  const header = useMemo(() => {
    return (
      <View style={styles.headerContainer}>
        <Text style={styles.title}>Ratings & Reviews</Text>

        <View style={styles.statusCard}>
          <View style={styles.cardRow}>
            <View style={styles.iconCircle}>
               <Ionicons name="time" size={24} color="#4b6344" />
            </View>
            <View style={styles.cardTextContent}>
               <Text style={styles.averageRatingLabel}>Average Partner Rating</Text>
               <Text style={styles.averageRatingValue}>
                 {averagePartnerRating != null ? `${averagePartnerRating} ⭐` : '—'}
               </Text>
            </View>
          </View>
          
          <View style={styles.cardDivider} />
          
          <View style={styles.infoRow}>
            <Text style={styles.filterTextLabel}>Time Slot: </Text>
            <Text style={styles.filterTextValue}>{selectedTimeSlot || 'All'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="business" size={14} color="#4b6344" style={{marginRight: 4}} />
            <Text style={styles.filterTextValue}>{selectedApartment?.name || 'All Apartments'}</Text>
          </View>
        </View>

        {(ordersError || apartmentsError) && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerTitle}>Data Load Error</Text>
            {ordersError ? <Text style={styles.errorBannerText}>Orders: {ordersError}</Text> : null}
            {apartmentsError ? <Text style={styles.errorBannerText}>Apartments: {apartmentsError}</Text> : null}
          </View>
        )}

        {isLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#4b6344" />
            <Text style={styles.loadingText}>Loading reviews...</Text>
          </View>
        )}
      </View>
    );
  }, [apartmentsError, averagePartnerRating, isLoading, ordersError, selectedApartment, selectedTimeSlot]);

  const renderItem = useCallback(({ item }) => {
    const address = normalizeAddress(item?.addresses);
    const tower = address?.tower || 'Unknown';
    const floor = address?.floor_number ?? 'Unknown';
    const flat = address?.room_number || '';
    const ratingRaw = toNumberOrNull(item?.rating);
    const rating = ratingRaw == null ? null : Math.max(1, Math.min(5, Math.round(ratingRaw)));

    return (
      <View style={styles.reviewCard}>
        <View style={styles.reviewHeader}>
            <Text style={styles.reviewPrimary}>
              {flat ? `Flat ${flat}` : 'Flat'}  •  Tower {tower}  •  Floor {floor}
            </Text>
            {rating != null ? <Text style={styles.reviewRating}>⭐ {rating}/5</Text> : null}
        </View>
        <Text style={styles.reviewComment}>{item?.feedback_comment || 'Customer left a review.'}</Text>
      </View>
    );
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <FlatList
        data={reviews}
        keyExtractor={(item) => String(item?.order_id || Math.random().toString(36))}
        renderItem={renderItem}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#4b6344" />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          !isLoading && (
            <View style={styles.emptyContainer}>
              <Ionicons name="clipboard-outline" size={80} color="#cbd5e1" />
              <Text style={styles.emptyText}>No reviews found.</Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f3f4f1', // Light grey-green background from image
  },
  listContent: {
    paddingBottom: 24,
  },
  headerContainer: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#e7f0e5', // Light green curved header background
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1a2f1a', // Dark green text
    marginBottom: 16,
  },
  statusCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    backgroundColor: '#d7e5d3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardTextContent: {
    flex: 1,
  },
  averageRatingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4b6344',
  },
  averageRatingValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1a2f1a',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f1',
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  filterTextLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  filterTextValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1a2f1a',
  },
  reviewCard: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  reviewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
  },
  reviewPrimary: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
  },
  reviewRating: {
    fontSize: 14,
    fontWeight: '800',
    color: '#166534',
  },
  reviewComment: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    justifyContent: 'center',
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#4b6344',
  },
  emptyContainer: {
    marginTop: 60,
    alignItems: 'center',
    opacity: 0.6,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
  errorBanner: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#991b1b',
  },
  errorBannerText: {
    fontSize: 12,
    color: '#b91c1c',
  },
});