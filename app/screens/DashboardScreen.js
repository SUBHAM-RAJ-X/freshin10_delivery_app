import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { fetchApartmentComplexes, fetchDeliveries } from '../services/deliveryService';

const COMPLETED_STORAGE_KEY = '@freshin10_completed_deliveries';
const SELECTED_APARTMENT_KEY = '@freshin10_selected_apartment';

export default function DashboardScreen() {
  const navigation = useNavigation();
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  const [apartmentComplexes, setApartmentComplexes] = useState([]);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [allDeliveries, setAllDeliveries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Helper function to match delivery to apartment complex
  const matchesApartmentComplex = (delivery, apartment) => {
    if (!apartment || !delivery) return false;
    const buildingName = (delivery.building_name || '').toLowerCase().trim();
    const apartmentName = (apartment.name || '').toLowerCase().trim();
    if (!buildingName || !apartmentName) return false;
    if (buildingName === apartmentName) return true;
    if (apartmentName.length >= 3 && buildingName.includes(apartmentName)) return true;
    if (buildingName.length >= 3 && apartmentName.includes(buildingName)) return true;
    return false;
  };

  // Calculate apartment-specific stats
  const getApartmentStats = () => {
    let deliveries = allDeliveries;
    
    // Filter by selected apartment if one is selected
    if (selectedApartment) {
      deliveries = allDeliveries.filter((d) => matchesApartmentComplex(d, selectedApartment));
    }
    
    const total = deliveries.length;
    const completed = deliveries.filter((d) => completedDeliveries.includes(d.id)).length;
    const pending = total - completed;
    const onTime = deliveries.filter((d) => 
      completedDeliveries.includes(d.id) && d.rating != null
    ).length;
    const onTimePercentage = completed > 0 ? Math.round((onTime / completed) * 100) : 0;
    
    return { total, completed, pending, onTimePercentage };
  };

  const stats = getApartmentStats();

  // Load data on mount and when screen comes into focus
  useEffect(() => {
    loadData();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    await Promise.all([
      loadCompletedDeliveries(),
      loadApartmentComplexes(),
      loadSelectedApartment(),
      loadDeliveries(),
    ]);
  };

  const loadCompletedDeliveries = async () => {
    try {
      const stored = await AsyncStorage.getItem(COMPLETED_STORAGE_KEY);
      if (stored) {
        const completed = JSON.parse(stored);
        setCompletedDeliveries(completed);
      } else {
        setCompletedDeliveries([]);
      }
    } catch (error) {
      console.error('Error loading completed deliveries:', error);
      setCompletedDeliveries([]);
    }
  };

  const loadDeliveries = async () => {
    try {
      setIsLoading(true);
      const deliveries = await fetchDeliveries();
      if (deliveries && deliveries.length > 0) {
        setAllDeliveries(deliveries);
      } else {
        // Fallback to demo data if no deliveries from Supabase
        setAllDeliveries([
          {
            id: 'ORD-1001',
            customer: 'Amit Verma',
            building_name: 'DLF Westend Heights',
            tower: 'A',
            floor: 5,
            flat: '502',
          },
          {
            id: 'ORD-1002',
            customer: 'Priya Sharma',
            building_name: 'DLF Westend Heights',
            tower: 'A',
            floor: 3,
            flat: '301',
          },
          {
            id: 'ORD-1003',
            customer: 'Rajesh Kumar',
            building_name: 'Prestige Song of the South',
            tower: 'B',
            floor: 2,
            flat: '201',
          },
        ]);
      }
    } catch (error) {
      console.error('Error loading deliveries:', error);
      // Use demo data on error
      setAllDeliveries([
        {
          id: 'ORD-1001',
          customer: 'Amit Verma',
          building_name: 'DLF Westend Heights',
          tower: 'A',
          floor: 5,
          flat: '502',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const loadApartmentComplexes = async () => {
    try {
      const complexes = await fetchApartmentComplexes();
      if (complexes && complexes.length > 0) {
        setApartmentComplexes(complexes);
      }
    } catch (error) {
      console.error('Error loading apartment complexes:', error);
    }
  };

  const loadSelectedApartment = async () => {
    try {
      const stored = await AsyncStorage.getItem(SELECTED_APARTMENT_KEY);
      if (stored) {
        setSelectedApartment(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error loading selected apartment:', error);
    }
  };

  const handleApartmentSelect = async (apartment) => {
    try {
      setSelectedApartment(apartment);
      await AsyncStorage.setItem(SELECTED_APARTMENT_KEY, JSON.stringify(apartment));
      // Stats will automatically recalculate due to state change
    } catch (error) {
      console.error('Error saving selected apartment:', error);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome, Partner 👋</Text>
        <Text style={styles.subText}>Here is your performance for today.</Text>
      </View>

      {/* Apartment Complex Selection */}
      {apartmentComplexes.length > 0 && (
        <View style={styles.apartmentSection}>
          <Text style={styles.apartmentSectionTitle}>Select Apartment Complex</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.apartmentScroll}>
            {apartmentComplexes.map((apartment) => {
              const isSelected = selectedApartment?.complex_id === apartment.complex_id;
              return (
                <TouchableOpacity
                  key={apartment.complex_id}
                  style={[
                    styles.apartmentCard,
                    isSelected && styles.apartmentCardSelected,
                  ]}
                  onPress={() => handleApartmentSelect(apartment)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.apartmentName, isSelected && styles.apartmentNameSelected]}>
                    {apartment.name}
                  </Text>
                  {apartment.city && (
                    <Text style={[styles.apartmentCity, isSelected && styles.apartmentCitySelected]}>
                      {apartment.city}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <View style={styles.cardsRow}>
        <TouchableOpacity
          style={[styles.card, styles.cardOrange]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'total',
              count: stats.total,
              selectedApartment: selectedApartment,
            })
          }
        >
          <Text style={styles.cardLabel}>Total Deliveries</Text>
          <Text style={styles.cardValue}>{stats.total}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.card, styles.cardGreen]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'completed',
              count: stats.completed,
              selectedApartment: selectedApartment,
            })
          }
        >
          <Text style={styles.cardLabel}>Completed</Text>
          <Text style={styles.cardValue}>{stats.completed}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardsRow}>
        <TouchableOpacity
          style={[styles.card, styles.cardYellow]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'pending',
              count: stats.pending,
              selectedApartment: selectedApartment,
            })
          }
        >
          <Text style={styles.cardLabel}>Pending</Text>
          <Text style={styles.cardValue}>{stats.pending}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.card, styles.cardDark]}
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('Orders', {
              filter: 'onTime',
              percentage: stats.onTimePercentage,
              selectedApartment: selectedApartment,
            })
          }
        >
          <Text style={styles.cardLabel}>On-time %</Text>
          <Text style={styles.cardValue}>{stats.onTimePercentage}%</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footerNote}>
        <Text style={styles.footerText}>
          This is demo data. Later, these stats will be calculated from your
          real orders and delivery timestamps.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: '#FFFBEB', // very light warm yellow
  },
  header: {
    marginBottom: 16,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  subText: {
    marginTop: 4,
    fontSize: 14,
    color: '#4B5563',
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  card: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 14,
  },
  cardLabel: {
    fontSize: 13,
    color: '#111827',
    opacity: 0.8,
  },
  cardValue: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  cardOrange: {
    backgroundColor: '#FDBA74',
  },
  cardGreen: {
    backgroundColor: '#BBF7D0',
  },
  cardYellow: {
    backgroundColor: '#FDE68A',
  },
  cardDark: {
    backgroundColor: '#F97316',
  },
  footerNote: {
    marginTop: 24,
  },
  footerText: {
    fontSize: 12,
    color: '#6B7280',
  },
  apartmentSection: {
    marginBottom: 20,
  },
  apartmentSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  apartmentScroll: {
    marginHorizontal: -4,
  },
  apartmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    minWidth: 140,
  },
  apartmentCardSelected: {
    backgroundColor: '#DBEAFE',
    borderColor: '#3B82F6',
  },
  apartmentName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  apartmentNameSelected: {
    color: '#1E40AF',
  },
  apartmentCity: {
    fontSize: 12,
    color: '#6B7280',
  },
  apartmentCitySelected: {
    color: '#3B82F6',
  },
});