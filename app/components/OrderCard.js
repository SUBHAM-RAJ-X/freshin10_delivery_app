import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const COLORS = {
  freshIn10Green: '#1DB954',
  lightOrange: '#FFE4B5',
  darkOrange: '#FF8C00',
  darkText: '#1A1A1A',
  lightGrey: '#9E9E9E',
  white: '#FFFFFF',
  background: '#F8F9FA',
};

export default function OrderCard({ order, onPress }) {
  const flatNumber = order?.flat_number || order?.unit_number || 'N/A';
  const floorNumber = order?.floor_number || 'N/A';
  const customerName = order?.customer_name || order?.name || 'Unknown';
  const phoneNumber = order?.phone_number || order?.phone || 'N/A';
  const orderId = order?.order_id || order?.id || 'N/A';
  const status = order?.status || 'PENDING';

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      {/* Order ID Header */}
      <Text style={styles.orderId}>Order {orderId}</Text>
      
      <View style={styles.cardContent}>
        {/* Left Side - Flat and Floor Info */}
        <View style={styles.leftContent}>
          <Text style={styles.flatNumber}>Flat {flatNumber}</Text>
          <Text style={styles.floorNumber}>Floor {floorNumber}</Text>
          <Text style={styles.customerName}>{customerName}</Text>
        </View>
        
        {/* Right Side - Status and Phone */}
        <View style={styles.rightContent}>
          <View style={[styles.statusBadge, styles.pendingBadge]}>
            <Text style={styles.statusText}>PENDING</Text>
          </View>
          <View style={styles.phoneContainer}>
            <Icon name="phone" size={16} color={COLORS.lightGrey} />
            <Text style={styles.phoneNumber}>{phoneNumber}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  orderId: {
    fontSize: 12,
    color: COLORS.lightGrey,
    marginBottom: 12,
    fontWeight: '500',
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  leftContent: {
    flex: 1,
  },
  flatNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.darkText,
    marginBottom: 4,
  },
  floorNumber: {
    fontSize: 14,
    color: COLORS.lightGrey,
    marginBottom: 8,
    fontWeight: '500',
  },
  customerName: {
    fontSize: 14,
    color: COLORS.darkText,
    fontWeight: '600',
  },
  rightContent: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 8,
  },
  pendingBadge: {
    backgroundColor: COLORS.lightOrange,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.darkOrange,
  },
  phoneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phoneNumber: {
    fontSize: 13,
    color: COLORS.lightGrey,
    fontWeight: '500',
  },
});

