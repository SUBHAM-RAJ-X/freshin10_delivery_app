import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Dimensions,
    FlatList,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useLanguage } from '../contexts/LanguageContext';
import { usePacking } from '../contexts/PackingContext'; // Shared State
import { fetchOrders } from '../services/deliveryService';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;

const COLORS = {
  primaryGreen: '#43A047',
  darkGreen: '#1B5E20',
  carrotOrange: '#FB8C00',
  softGrey: '#9E9E9E',
  background: '#F3F4F6',
  white: '#FFFFFF',
  textMain: '#111827',
  textSub: '#6B7280',
  border: '#E5E7EB',
};

const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '04:00 PM - 06:00 PM',
];

const matchesTimeSlot = (deliverySlot, timeSlot) => {
  if (!timeSlot) return true;
  if (!deliverySlot) return false;
  const dbValue = String(deliverySlot).trim();
  const uiValue = String(timeSlot).trim();
  if (dbValue === 'Morning 8-12') return uiValue === '08:00 AM - 10:00 AM' || uiValue === '10:00 AM - 12:00 PM';
  if (dbValue === 'Afternoon 12-4') return uiValue === '12:00 PM - 02:00 PM' || uiValue === '02:00 PM - 04:00 PM';
  if (dbValue === 'Evening 4-8') return uiValue === '04:00 PM - 06:00 PM' || uiValue === '06:00 PM - 08:00 PM';
  return dbValue.toLowerCase() === uiValue.toLowerCase();
};

export default function BagPackingScreen() {
  const navigation = useNavigation();
  const { t } = useLanguage();
  const { markAsPacked, unmarkAsPacked, isPacked } = usePacking(); // Added isPacked here

  const [orders, setOrders] = useState([]);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checkedItems, setCheckedItems] = useState({});

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const ordersData = await fetchOrders({});
      setOrders(Array.isArray(ordersData) ? ordersData : []);
    } catch (error) {
      console.error("PackingScreen Load Error:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // --- FIX: Logic to sync Global Context moved to useEffect ---
  useEffect(() => {
    orders.forEach(order => {
      const items = order.order_items || [];
      if (items.length === 0) return;

      const isComplete = items.every((_, idx) => checkedItems[`${order.order_id}_${idx}`]);
      const alreadyMarked = isPacked(order.order_id);

      if (isComplete && !alreadyMarked) {
        markAsPacked(order.order_id);
      } else if (!isComplete && alreadyMarked) {
        unmarkAsPacked(order.order_id);
      }
    });
  }, [checkedItems, orders, markAsPacked, unmarkAsPacked, isPacked]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData();
  }, [loadData]);

  const toggleItemCheck = (orderId, itemIndex) => {
    const key = `${orderId}_${itemIndex}`;
    setCheckedItems(prev => {
      const newState = { ...prev };
      if (newState[key]) {
        delete newState[key];
      } else {
        newState[key] = true;
      }
      return newState;
    });
  };

  const isOrderFullyPacked = (order) => {
    const items = order.order_items || [];
    if (items.length === 0) return false;
    return items.every((_, idx) => checkedItems[`${order.order_id}_${idx}`]);
  };

  const renderOrderBag = ({ item: order }) => {
    const items = order.order_items || [];
    const isComplete = isOrderFullyPacked(order);
    const address = order.addresses || order.delivery_address || {};
    const flat = address.house_no || address.room_number || 'N/A';
    const tower = address.tower ? `Twr ${address.tower}` : '';
    const floor = address.floor_number ? `Flr ${address.floor_number}` : '';
    const locationStr = [tower, floor].filter(Boolean).join(' • ');

    return (
      <View style={[styles.card, isComplete && styles.cardComplete]}>
        <View style={[styles.cardHeader, isComplete && styles.cardHeaderComplete]}>
          <View>
            <Text style={[styles.flatText, isComplete && styles.textWhite]}>{flat}</Text>
            <Text style={[styles.locText, isComplete && styles.textWhiteOpacity]}>{locationStr}</Text>
          </View>
          <Icon name={isComplete ? "check-circle" : "shopping-outline"} size={24} color={isComplete ? COLORS.white : COLORS.textSub} />
        </View>

        <View style={styles.itemList}>
          {items.map((item, idx) => {
            const isChecked = checkedItems[`${order.order_id}_${idx}`];
            return (
              <TouchableOpacity 
                key={`${order.order_id}_item_${idx}`} 
                style={styles.itemRow} 
                onPress={() => toggleItemCheck(order.order_id, idx)}
              >
                <View style={{flex: 1}}>
                    <Text style={[styles.itemName, isChecked && styles.itemTextChecked]}>
                        <Text style={styles.qtyText}>{item.quantity || 1}x </Text>
                        {item.product_name || 'Item'}
                    </Text>
                </View>
                <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                    {isChecked && <Icon name="check" size={14} color={COLORS.white} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => navigation.goBack()}><Icon name="arrow-left" size={24} color={COLORS.textMain} /></TouchableOpacity>
            <Text style={styles.headerTitle}>Bag Packing</Text>
            <View style={{width: 24}} />
        </View>
      </View>

      <FlatList
        data={orders.filter(o => !selectedTimeSlot || matchesTimeSlot(o.delivery_slot, selectedTimeSlot))}
        keyExtractor={(item) => item.order_id}
        renderItem={renderOrderBag}
        numColumns={2}
        contentContainerStyle={styles.gridContent}
        columnWrapperStyle={styles.columnWrapper}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={[COLORS.primaryGreen]} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.white, padding: 16, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textMain },
  gridContent: { padding: 16 },
  columnWrapper: { justifyContent: 'space-between' },
  card: { width: CARD_WIDTH, backgroundColor: COLORS.white, borderRadius: 16, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  cardComplete: { borderColor: COLORS.primaryGreen },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#F9FAFB' },
  cardHeaderComplete: { backgroundColor: COLORS.primaryGreen },
  flatText: { fontSize: 16, fontWeight: '800', color: COLORS.textMain },
  locText: { fontSize: 11, color: COLORS.textSub },
  textWhite: { color: COLORS.white },
  textWhiteOpacity: { color: 'rgba(255,255,255,0.8)' },
  itemList: { padding: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  itemName: { fontSize: 13, color: COLORS.textMain },
  qtyText: { fontWeight: '800', color: COLORS.carrotOrange },
  itemTextChecked: { textDecorationLine: 'line-through', opacity: 0.6 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: COLORS.primaryGreen, borderColor: COLORS.primaryGreen },
});