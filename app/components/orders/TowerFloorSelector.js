import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useLanguage } from '../../contexts/LanguageContext';

export default function TowerFloorSelector({ 
  selectedApartmentName, 
  towers, 
  selectedTower, 
  onSelectTower, 
  floors, 
  selectedFloor, 
  onSelectFloor 
}) {
  const { t } = useLanguage();

  return (
    <View style={styles.towerSelectorContainer}>
      <Text style={styles.towerSelectorTitle}>
        {selectedApartmentName ? `${t('selectTower', 'labels')} • ${selectedApartmentName}` : t('selectTower', 'labels')}
      </Text>
      
      {/* Tower List */}
      <FlatList
        data={towers}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(t) => `tower-chip-${t}`}
        contentContainerStyle={styles.towerChipsContent}
        renderItem={({ item: tower }) => {
          const isSelected = selectedTower === tower;
          return (
            <TouchableOpacity
              style={[styles.towerChip, isSelected && styles.towerChipSelected]}
              onPress={() => onSelectTower(tower)}
              activeOpacity={0.8}
            >
              <Text style={[styles.towerChipText, isSelected && styles.towerChipTextSelected]}>
                {tower === 'N/A' ? 'N/A' : `${t('tower', 'labels')} ${tower}`}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Floor List */}
      {selectedTower && (
        <>
          <Text style={styles.towerSelectorTitle}>{t('floor', 'labels')}</Text>
          <FlatList
            data={floors}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(f) => `floor-chip-${String(f)}`}
            contentContainerStyle={styles.towerChipsContent}
            renderItem={({ item: floor }) => {
              const isSelected = selectedFloor === floor;
              return (
                <TouchableOpacity
                  style={[styles.towerChip, isSelected && styles.towerChipSelected]}
                  onPress={() => onSelectFloor(isSelected ? null : floor)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.towerChipText, isSelected && styles.towerChipTextSelected]}>
                    {floor === 'na' ? 'N/A' : `${t('floor', 'labels')} ${floor}`}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  towerSelectorContainer: { marginTop: 14 },
  towerSelectorTitle: { fontSize: 13, fontWeight: '800', color: '#111827', marginBottom: 10 },
  towerChipsContent: { paddingRight: 6 },
  towerChip: {
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', marginRight: 10,
  },
  towerChipSelected: { backgroundColor: '#111827', borderColor: '#111827' },
  towerChipText: { fontSize: 13, fontWeight: '800', color: '#111827' },
  towerChipTextSelected: { color: '#FFFFFF' },
});