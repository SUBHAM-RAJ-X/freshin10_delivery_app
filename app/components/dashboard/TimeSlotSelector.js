import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useLanguage } from '../../contexts/LanguageContext';
import { COLORS } from '../../constants/theme';
import { TIME_SLOTS } from '../../utils/dashboardConstants';

export default function TimeSlotSelector({ selectedTimeSlot, onSelectSlot }) {
  const { t } = useLanguage();

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.titleRow}>
        <Icon name="clock-time-four-outline" size={18} color={COLORS.darkText} style={{ marginRight: 6 }} />
        <Text style={styles.sectionTitle}>{t('deliveryTime', 'labels')}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
        <TouchableOpacity
          style={[styles.chip, !selectedTimeSlot && styles.chipActive]}
          onPress={() => onSelectSlot(null)}
        >
          <Text style={[styles.chipText, !selectedTimeSlot && styles.chipTextActive]}>{t('allDay', 'labels')}</Text>
        </TouchableOpacity>
        {TIME_SLOTS.map((slot) => {
          const isSelected = selectedTimeSlot === slot;
          return (
            <TouchableOpacity
              key={slot}
              style={[styles.chip, isSelected && styles.chipActive]}
              onPress={() => onSelectSlot(isSelected ? null : slot)}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>{slot}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: { marginBottom: 28 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 20, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.darkText },
  horizontalList: { paddingHorizontal: 20, paddingRight: 10 },
  chip: {
    backgroundColor: COLORS.white, paddingHorizontal: 18, paddingVertical: 12,
    borderRadius: 25, marginRight: 10, borderWidth: 1, borderColor: '#E0E0E0',
    elevation: 1,
  },
  chipActive: { backgroundColor: COLORS.primaryGreen, borderColor: COLORS.primaryGreen },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.softGrey },
  chipTextActive: { color: COLORS.white, fontWeight: '700' },
});