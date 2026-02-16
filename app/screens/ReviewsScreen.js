import { useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchApartmentComplexes, fetchOrders, PARTNER_ID } from '../services/deliveryService';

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

      console.log('🔄 ReviewsScreen: Fetching orders...', {
        partnerId: PARTNER_ID,
        deliveryDate: today,
        deliverySlot: slotToUse,
        apartmentComplexId: selectedApartmentId,
      });

      const result = await fetchOrders({
        deliveryDate: today,
        deliverySlot: slotToUse,
        apartmentComplexId: selectedApartmentId,
      });

      const list = Array.isArray(result) ? result : [];

      console.table(
        list.map((o) => ({
          ID: o?.order_id ?? null,
          ComplexID: normalizeAddress(o?.addresses)?.complex_id ?? null,
          Slot: o?.delivery_slot ?? null,
          Status: o?.status ?? null,
          Rating: o?.rating ?? null,
        }))
      );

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
  }, [orders, selectedApartment, selectedApartmentId, selectedTimeSlot]);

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

        <View style={styles.averageRatingCard}>
          <Text style={styles.averageRatingLabel}>Average Partner Rating</Text>
          <Text style={styles.averageRatingValue}>
            {averagePartnerRating != null ? `${averagePartnerRating} ⭐` : '—'}
          </Text>
        </View>

        <View style={styles.filterInfo}>
          <Text style={styles.filterText}>Time Slot: {selectedTimeSlot || 'All'}</Text>
          <Text style={styles.filterText}>Apartment: {selectedApartment?.name || selectedApartmentId || 'All'}</Text>
        </View>

        {(ordersError || apartmentsError) && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerTitle}>Data Load Error</Text>
            {ordersError ? <Text style={styles.errorBannerText}>Orders: {ordersError}</Text> : null}
            {apartmentsError ? <Text style={styles.errorBannerText}>Apartments: {apartmentsError}</Text> : null}
          </View>
        )}

        <Text style={styles.debugText}>
          Debug: rawOrders={Array.isArray(orders) ? orders.length : 0} reviews={reviews.length}
        </Text>

        {isLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#F97316" />
            <Text style={styles.loadingText}>Loading reviews...</Text>
          </View>
        )}
      </View>
    );
  }, [apartmentsError, averagePartnerRating, isLoading, orders, ordersError, reviews.length, selectedApartment, selectedApartmentId, selectedTimeSlot]);

  const renderItem = useCallback(({ item }) => {
    const address = normalizeAddress(item?.addresses);

    const tower = address?.tower || 'Unknown';
    const floor = address?.floor_number ?? 'Unknown';
    const flat = address?.room_number || '';

    const ratingRaw = toNumberOrNull(item?.rating);
    const rating = ratingRaw == null ? null : Math.max(1, Math.min(5, Math.round(ratingRaw)));

    return (
      <View style={styles.reviewCard}>
        <Text style={styles.reviewPrimary}>
          {flat ? `Flat ${flat}` : 'Flat'}  •  Tower {tower}  •  Floor {floor}
        </Text>
        {rating != null ? <Text style={styles.reviewRating}>⭐ {rating}/5</Text> : null}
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
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No reviews found.</Text>
            </View>
          ) : null
        }
      />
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
  averageRatingCard: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: '#84d6efff',
    padding: 14,
  },
  averageRatingLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000ff',
  },
  averageRatingValue: {
    marginTop: 6,
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  headerContainer: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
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
  debugText: {
    marginTop: 10,
    fontSize: 12,
    color: '#6B7280',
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
  reviewCard: {
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },
  reviewPrimary: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
  },
  reviewRating: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 6,
  },
  reviewComment: {
    fontSize: 13,
    color: '#166534',
  },
  emptyContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: '#6B7280',
  },
});
