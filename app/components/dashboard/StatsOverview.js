import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { useLanguage } from '../../contexts/LanguageContext';
import { COLORS } from '../../constants/theme';

export default function StatsOverview({ 
  stats, 
  reviewsCount, 
  averageRating, 
  selectedTimeSlot, 
  selectedApartmentId,
  apartmentComplexes
}) {
  const { t } = useLanguage();
  const navigation = useNavigation();

  const navigateToOrders = (filterType, filterValue) => {
    navigation?.navigate('Orders', {
      filterType,
      filter: filterValue,
      selectedTimeSlot,
      selectedApartmentId,
      apartmentComplexes
    });
  };

  return (
    <View style={styles.gridContainer}>
      <Text style={styles.sectionTitle}>{t('todayOverview', 'labels')}</Text>

      <View style={styles.row}>
        {/* Total Orders */}
        <TouchableOpacity style={[styles.card, styles.cardGreen]} activeOpacity={0.9} onPress={() => navigateToOrders('active', 'active')}>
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
        <TouchableOpacity style={[styles.card, styles.cardOrange]} activeOpacity={0.9} onPress={() => navigateToOrders('pending', 'pending')}>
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
        <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => navigateToOrders('delivered', 'delivered')}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: '#E8F5E9' }]}>
              <Icon name="shopping" size={22} color={COLORS.primaryGreen} />
            </View>
            <Text style={styles.cardValue}>{stats?.delivered ?? 0}</Text>
          </View>
          <Text style={styles.cardLabel}>{t('delivered', 'labels')}</Text>
        </TouchableOpacity>

        {/* Prepaid */}
        <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => navigateToOrders('total', 'prepaid')}>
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
            <Text style={styles.cardSubText}>{reviewsCount} {t('reviewsCollected', 'labels')}</Text>
          </View>
        </View>

        <View style={styles.ratingBox}>
          <Text style={styles.ratingText}>{averageRating == null ? '--' : averageRating.toFixed(1)}</Text>
          <Icon name="star" size={14} color={COLORS.white} style={{ marginLeft: 2 }} />
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: { paddingHorizontal: 20, marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.darkText, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  rowCentered: { flexDirection: 'row', alignItems: 'center' },
  card: {
    flex: 1, backgroundColor: COLORS.white, borderRadius: 24, padding: 18, minHeight: 140,
    justifyContent: 'space-between', shadowColor: COLORS.cardShadow, elevation: 4,
  },
  fullWidthCard: { minHeight: 85, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  cardGreen: { backgroundColor: COLORS.primaryGreen },
  cardOrange: { backgroundColor: COLORS.carrotOrange },
  cardHeader: { alignItems: 'flex-start' },
  iconCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  iconCircleWhite: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  cardValue: { fontSize: 26, fontWeight: '800', color: COLORS.darkText, marginTop: 8 },
  cardValueWhite: { fontSize: 26, fontWeight: '800', color: COLORS.white, marginTop: 8, marginLeft: 4 },
  cardLabel: { fontSize: 14, fontWeight: '600', color: '#757575' },
  cardLabelWhite: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.95)' },
  cardSubText: { fontSize: 12, color: '#9E9E9E', marginTop: 2 },
  cardArrow: { position: 'absolute', bottom: 18, right: 18 },
  ratingBox: { backgroundColor: COLORS.carrotOrange, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  ratingText: { color: COLORS.white, fontWeight: '800', fontSize: 13 },
});