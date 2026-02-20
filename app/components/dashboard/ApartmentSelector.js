import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useLanguage } from '../../contexts/LanguageContext';
import { COLORS } from '../../constants/theme';

export default function ApartmentSelector({ 
  complexes, 
  selectedId, 
  onSelect, 
  counts, 
  isLoading 
}) {
  const { t } = useLanguage();

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.titleRow}>
        <Icon name="map-marker-radius-outline" size={18} color={COLORS.darkText} style={{ marginRight: 6 }} />
        <Text style={styles.sectionTitle}>{t('apartment', 'labels')}</Text>
      </View>
      {isLoading && complexes.length === 0 ? (
        <ActivityIndicator size="small" color={COLORS.primaryGreen} style={{ alignSelf: 'flex-start', marginLeft: 16 }} />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
          <TouchableOpacity
            style={[styles.apartmentCard, !selectedId && styles.apartmentCardActive]}
            onPress={() => onSelect(null)}
          >
            <View style={[styles.apartmentIconBox, !selectedId && styles.apartmentIconBoxActive]}>
              <Icon name="city-variant-outline" size={20} color={!selectedId ? COLORS.white : COLORS.primaryGreen} />
            </View>
            <Text style={[styles.apartmentName, !selectedId && styles.apartmentNameActive]} numberOfLines={1}>{t('all', 'labels')}</Text>
          </TouchableOpacity>

          {complexes.map((apt) => {
            const isSelected = selectedId === apt.complex_id;
            const orderCount = counts.get(apt.complex_id) || 0;
            return (
              <TouchableOpacity
                key={apt.complex_id}
                style={[styles.apartmentCard, isSelected && styles.apartmentCardActive]}
                onPress={() => onSelect(isSelected ? null : apt.complex_id)}
              >
                <View style={[styles.apartmentIconBox, isSelected && styles.apartmentIconBoxActive]}>
                  <Icon name="home-city-outline" size={20} color={isSelected ? COLORS.white : COLORS.primaryGreen} />
                </View>
                <Text style={[styles.apartmentName, isSelected && styles.apartmentNameActive]} numberOfLines={1}>{apt.name}</Text>
                {/* <Text style={[styles.apartmentCount, isSelected && styles.apartmentCountActive]}>{orderCount}</Text> */}
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: { marginBottom: 28 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 20, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.darkText },
  horizontalList: { paddingHorizontal: 20, paddingRight: 10 },
  apartmentCard: {
    backgroundColor: COLORS.white, borderRadius: 20, padding: 14, marginRight: 12,
    width: 110, height: 105, justifyContent: 'space-between', shadowColor: COLORS.cardShadow,
    elevation: 3, borderWidth: 1, borderColor: 'transparent',
  },
  apartmentCardActive: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.primaryGreen },
  apartmentIconBox: { width: 38, height: 38, borderRadius: 14, backgroundColor: '#F1F8E9', alignItems: 'center', justifyContent: 'center' },
  apartmentIconBoxActive: { backgroundColor: COLORS.primaryGreen },
  apartmentName: { fontSize: 13, fontWeight: '700', color: COLORS.darkText, marginTop: 8 },
  apartmentNameActive: { color: COLORS.primaryGreen },
  apartmentCount: { fontSize: 22, fontWeight: '800', color: COLORS.darkText },
  apartmentCountActive: { color: COLORS.primaryGreen },
});