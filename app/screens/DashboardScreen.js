import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import { COLORS } from '../constants/theme';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchApartmentComplexes, fetchOrders } from '../services/deliveryService';
import { TUTORIAL_STORAGE_KEY } from '../utils/dashboardConstants';
import { matchesTimeSlot, safeLower } from '../utils/dashboardHelpers';

import ApartmentSelector from '../components/dashboard/ApartmentSelector';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import StatsOverview from '../components/dashboard/StatsOverview';
import TimeSlotSelector from '../components/dashboard/TimeSlotSelector';
import TutorialModal from '../components/dashboard/TutorialModal';
import LegalContentModal from '../components/LegalContentModal';

export default function DashboardScreen() {
  const route = useRoute();
  const { t } = useLanguage();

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
    const code = e?.code || e?.error?.code || null;
    if (code === '42501') return 'Access restricted. Please check partner permissions.';
    return e?.message || String(e);
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setOrdersError(null);
      const response = await fetchOrders({});

      // ✅ FIXED: Removed double-mapping. Trust the transform from deliveryService.js
      let finalOrders = [];
      if (Array.isArray(response)) finalOrders = response;
      else if (response && Array.isArray(response.data)) finalOrders = response.data;
      else if (response && response.error) throw response.error;

      setSupabaseDeliveries(finalOrders);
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
      if (Array.isArray(response)) complexes = response;
      else if (response && Array.isArray(response.data)) complexes = response.data;
      setApartmentComplexes(complexes);
    } catch (error) {
      setApartmentsError(getFriendlyErrorMessage(error));
      setApartmentComplexes([]);
    }
  }, [getFriendlyErrorMessage]);

  const loadData = useCallback(async () => {
    await Promise.all([loadApartmentComplexes(), loadOrders()]);
  }, [loadApartmentComplexes, loadOrders]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const seen = await AsyncStorage.getItem(TUTORIAL_STORAGE_KEY);
        if (!mounted || seen === '1') return;
        setTutorialStep(0);
        setTutorialVisible(true);
      } catch {}
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => { loadData(); }, [loadData, route?.params?.refreshAt]);
  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData();
  }, [loadData]);

  const closeTutorial = useCallback(async () => {
    setTutorialVisible(false);
    setTutorialStep(0);
    try { await AsyncStorage.setItem(TUTORIAL_STORAGE_KEY, '1'); } catch {}
  }, []);

  const openLegal = useCallback((type) => {
    if (type === 'privacy') {
      setLegalTitle(t('privacy', 'legal'));
      setLegalContent(t('privacy_content', 'content') || '');
    } else if (type === 'refund') {
      setLegalTitle(t('refund', 'legal'));
      setLegalContent(t('refund_content', 'content') || '');
    } else return;
    setLegalModalVisible(true);
  }, [t]);

  // --- MEMOIZED DATA ---
  const filteredOrders = useMemo(() => {
    if (!supabaseDeliveries || !Array.isArray(supabaseDeliveries)) return [];
    
    return supabaseDeliveries.filter((order) => {
      if (!order) return false;
      
      const matchesSlot = selectedTimeSlot ? matchesTimeSlot(order.delivery_slot, selectedTimeSlot) : true;
      
      // ✅ FIXED: Safely check apartment matches by unboxing object payloads and forcing String comparision
      let matchesApartment = true;
      if (selectedApartmentId) {
        const targetId = typeof selectedApartmentId === 'object' ? (selectedApartmentId.complex_id || selectedApartmentId.id) : selectedApartmentId;
        matchesApartment = String(order.complex_id) === String(targetId);
      }

      return matchesSlot && matchesApartment;
    });
  }, [supabaseDeliveries, selectedTimeSlot, selectedApartmentId]);

  const apartmentOrderCounts = useMemo(() => {
    const counts = new Map();
    if (!Array.isArray(supabaseDeliveries)) return counts;
    const list = selectedTimeSlot ? supabaseDeliveries.filter((o) => matchesTimeSlot(o?.delivery_slot, selectedTimeSlot)) : supabaseDeliveries;
    for (const order of list) {
      if (!order || !order.complex_id) continue;
      // ✅ FIXED: Use strict string keys so lookups don't fail
      const key = String(order.complex_id);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [supabaseDeliveries, selectedTimeSlot]);

  const stats = useMemo(() => {
    const ordersList = filteredOrders || [];
    const delivered = ordersList.filter((o) => safeLower(o?.status) === 'delivered').length || 0;
    const prepaid = ordersList.filter((o) => {
      const s = safeLower(o?.status);
      return s !== 'delivered' && s !== 'cancelled' && (o.is_prepaid === true || safeLower(o.payment_status) === 'paid');
    }).length || 0;
    const pending = ordersList.filter((o) => {
      const s = safeLower(o?.status);
      return s !== 'delivered' && s !== 'cancelled' && !(o.is_prepaid === true || safeLower(o.payment_status) === 'paid');
    }).length || 0;
    return { total: prepaid + pending + delivered, prepaid, pending, delivered };
  }, [filteredOrders]);

  const averagePartnerRating = useMemo(() => {
    const ordersList = filteredOrders || [];
    let sum = 0, count = 0;
    for (const order of ordersList) {
      if (safeLower(order?.status) !== 'delivered') continue;
      const r = order?.rating == null ? null : Number(order.rating);
      if (Number.isFinite(r)) { sum += r; count += 1; }
    }
    return count > 0 ? sum / count : null;
  }, [filteredOrders]);

  // --- RENDER ---
  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      
      <DashboardHeader onOpenTutorial={() => { setTutorialStep(0); setTutorialVisible(true); }} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={COLORS.primaryGreen} colors={[COLORS.primaryGreen, COLORS.carrotOrange]} />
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

        <TimeSlotSelector selectedTimeSlot={selectedTimeSlot} onSelectSlot={setSelectedTimeSlot} />
        
        <ApartmentSelector 
          complexes={apartmentComplexes} 
          selectedId={selectedApartmentId} 
          onSelect={setSelectedApartmentId}
          counts={apartmentOrderCounts}
          isLoading={isLoading}
        />

        <StatsOverview 
          stats={stats}
          reviewsCount={filteredOrders.filter(o => o?.rating != null || o?.feedback_comment).length}
          averageRating={averagePartnerRating}
          selectedTimeSlot={selectedTimeSlot}
          selectedApartmentId={selectedApartmentId}
          apartmentComplexes={apartmentComplexes}
        />

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerLinks}>
            <TouchableOpacity onPress={() => openLegal('privacy')}><Text style={styles.footerLink}>{t('privacy', 'labels')}</Text></TouchableOpacity>
            <Text style={styles.footerDot}>•</Text>
            <TouchableOpacity onPress={() => openLegal('refund')}><Text style={styles.footerLink}>{t('refunds', 'labels')}</Text></TouchableOpacity>
          </View>
          <Image source={require('../assets/images/YY_transparent (2).png')} style={styles.footerLogo} resizeMode="contain" />
        </View>
      </ScrollView>

      <TutorialModal visible={tutorialVisible} onClose={closeTutorial} step={tutorialStep} setStep={setTutorialStep} />
      
      <LegalContentModal visible={legalModalVisible} onClose={() => setLegalModalVisible(false)} title={legalTitle} content={legalContent} />
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: COLORS.background },
  scrollView: { flex: 1, marginTop: -15, zIndex: 1 },
  scrollContent: { paddingTop: 28, paddingBottom: 40 },
  footer: { alignItems: 'center', paddingVertical: 20 },
  footerLinks: { flexDirection: 'row', alignItems: 'center' },
  footerLink: { color: '#000000ff', fontWeight: '600', fontSize: 16 },
  footerDot: { color: '#000000ff', marginHorizontal: 10 },
  footerLogo: { marginTop: -10, width: 200, height: 150, opacity: 0.9 },
  errorBanner: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 20, backgroundColor: '#FFEBEE', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#FFCDD2' },
  errorBannerTitle: { color: '#D32F2F', fontWeight: '700', fontSize: 13 },
  errorBannerText: { color: '#B71C1C', fontSize: 12, marginTop: 2 },
});