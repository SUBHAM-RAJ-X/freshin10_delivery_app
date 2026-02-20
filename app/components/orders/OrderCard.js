import React from 'react';
import { View, Text, TouchableOpacity, Clipboard, ToastAndroid, Platform, StyleSheet } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useLanguage } from '../../contexts/LanguageContext';
// We use the helper to get address, but we prioritize the flattened props first
import { getOrderAddress, getFlatNumber, isPrepaidOrder, safeLower } from '../../utils/orderUtils';

export default function OrderCard({ 
  order, // ✅ Correct prop name matches OrdersScreen
  isExpanded, 
  onToggle, 
  onVerify, 
  onUpi, 
  onCash 
}) {
  const { t } = useLanguage();

  const handleCopyId = (id) => {
    if (!id) return;
    Clipboard.setString(id);
    if (Platform.OS === 'android') {
      ToastAndroid.show('Order ID copied', ToastAndroid.SHORT);
    }
  };

  // 1. SAFE DATA EXTRACTION
  // Prioritize "flattened" data from the service, fallback to nested address logic
  const orderId = order?.id || order?.order_id || '';
  const orderNumber = order?.order_number || 'N/A';
  const shortId = orderId && orderId.length > 8 ? `${orderId.substring(0, 8)}...` : orderId;
  
  // Address Details
  const flat = order?.flat || getFlatNumber(getOrderAddress(order)) || 'N/A';
  const floor = order?.floor != null ? String(order.floor) : 'N/A';
  const customerName = order?.customer || getOrderAddress(order)?.contact_name || 'Customer';
  const contactPhone = getOrderAddress(order)?.contact_phone || '';

  // Status & Badges
  const status = safeLower(order?.status);
  const isDelivered = status === 'delivered';
  const isPrepaid = isPrepaidOrder(order);
  const isPending = !isDelivered && !isPrepaid;

  const badgeText = isPrepaid ? t('pre-ordered', 'status') : isDelivered ? t('delivered', 'status') : t('pending', 'status');
  const badgeStyle = isPrepaid ? styles.badgePreOrdered : isDelivered ? styles.badgeDelivered : styles.badgePending;

  // Items & Totals
  const orderItems = Array.isArray(order?.order_items) ? order.order_items : [];
  const totalAmount = Number(order?.total_amount || 0);
  const isPaid = safeLower(order?.payment_status) === 'paid' || isPrepaid;
  const amountToCollect = isPaid ? 0 : totalAmount;

  // --- RENDER CONTENT ---
  const CardContent = (
    <TouchableOpacity 
      style={[styles.orderCard, isDelivered && styles.orderCardDelivered]}
      activeOpacity={0.9}
      onPress={() => onToggle(orderId)}
    >
      {/* Header: Order # and ID */}
      <View style={styles.orderIdRow}>
         <Text style={styles.orderNumberText}>Order #{orderNumber}</Text>
         {orderId ? (
            <TouchableOpacity onPress={() => handleCopyId(orderId)} hitSlop={10}>
               <Text style={styles.orderIdText}>ID: {shortId} ❐</Text>
            </TouchableOpacity>
         ) : null}
      </View>

      {/* Main Info: Flat & Status */}
      <View style={styles.orderRow}>
        <Text style={styles.orderPrimary}>
          {flat === 'N/A' ? 'Flat N/A' : `${t('flat', 'labels')} ${flat}`}
        </Text>
        <Text style={[styles.badge, badgeStyle]}>{badgeText}</Text>
      </View>

      {/* Secondary Info */}
      <Text style={styles.orderSecondary}>Floor: {floor}</Text>
      <Text style={styles.orderSecondary}>{customerName}</Text>
      {contactPhone ? <Text style={styles.orderSecondary}>{contactPhone}</Text> : null}

      {/* Expanded Details */}
      {isExpanded && (
         <View style={styles.expandedContent}>
            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>{t('orderItems', 'labels')} ({orderItems.length})</Text>
            
            {orderItems.length > 0 ? (
              orderItems.map((item, idx) => {
                const pName = item?.product_name || item?.products?.name || 'Item';
                const qty = item?.quantity || 1;
                const price = Number(item?.subtotal || 0);
                return (
                  <View key={idx} style={styles.itemRow}>
                    <Text style={styles.itemName}>{qty}x {pName}</Text>
                    <Text style={styles.itemPrice}>₹{price.toFixed(2)}</Text>
                  </View>
                );
              })
            ) : <Text style={styles.noItemsText}>No items found.</Text>}

            <View style={styles.divider} />
            <View style={styles.billRow}>
               <Text style={styles.billLabel}>{t('totalBill', 'labels')}</Text>
               <Text style={styles.billValue}>₹{totalAmount.toFixed(2)}</Text>
            </View>
            <View style={[styles.billRow, styles.toCollectRow]}>
               <Text style={styles.toCollectLabel}>{t('amountToCollect', 'labels')}</Text>
               <Text style={styles.toCollectValue}>₹{amountToCollect.toFixed(2)}</Text>
            </View>
         </View>
      )}

      {/* Prepaid Verification Button */}
      {isPrepaid && (
        <TouchableOpacity style={styles.prepaidVerifyButton} onPress={() => onVerify(order, null)}>
          <Text style={styles.prepaidVerifyButtonText}>{t('verifyOtpAndDeliver', 'buttons')}</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  // Return Swipeable if pending, otherwise just Card
  if (isDelivered || isPrepaid || !isPending) return CardContent;

  return (
    <Swipeable
      renderLeftActions={() => (
        <View style={[styles.swipeAction, styles.swipeActionLeft]}>
          <Text style={styles.swipeActionTitle}>UPI</Text>
        </View>
      )}
      renderRightActions={() => (
        <View style={[styles.swipeAction, styles.swipeActionRight]}>
          <Text style={styles.swipeActionTitle}>Cash</Text>
        </View>
      )}
      onSwipeableLeftOpen={() => onUpi(order)}
      onSwipeableRightOpen={() => onCash(order)}
    >
      {CardContent}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  orderCard: { marginHorizontal: 16, marginVertical: 6, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14 },
  orderCardDelivered: { opacity: 0.6 },
  orderIdRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  orderNumberText: { fontSize: 14, fontWeight: '800', color: '#374151' },
  orderIdText: { fontSize: 11, color: '#9CA3AF', fontWeight: '600' },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  orderPrimary: { fontSize: 15, fontWeight: '800', color: '#111827' },
  orderSecondary: { fontSize: 13, color: '#4B5563', marginBottom: 2 },
  badge: { fontSize: 11, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  badgeDelivered: { backgroundColor: '#DCFCE7', color: '#166534' },
  badgePreOrdered: { backgroundColor: '#E0E7FF', color: '#3730A3' },
  badgePending: { backgroundColor: '#FFEDD5', color: '#9A3412' },
  swipeAction: { width: 100, marginVertical: 8, justifyContent: 'center', alignItems: 'center' },
  swipeActionLeft: { marginLeft: 16, backgroundColor: '#ECFDF5', borderRadius: 16 },
  swipeActionRight: { marginRight: 16, backgroundColor: '#FFF7ED', borderRadius: 16 },
  swipeActionTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  expandedContent: { marginTop: 10, backgroundColor: '#F9FAFB', borderRadius: 8, padding: 10 },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 10 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginBottom: 6 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemName: { fontSize: 13, color: '#374151', flex: 1 },
  itemPrice: { fontSize: 13, fontWeight: '600', color: '#111827' },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  billLabel: { fontSize: 13, color: '#4B5563' },
  billValue: { fontSize: 13, fontWeight: '600', color: '#111827' },
  toCollectRow: { marginTop: 6, backgroundColor: '#FFF7ED', padding: 8, borderRadius: 6, borderWidth: 1, borderColor: '#FED7AA' },
  toCollectLabel: { fontSize: 14, fontWeight: '700', color: '#9A3412' },
  toCollectValue: { fontSize: 14, fontWeight: '900', color: '#9A3412' },
  prepaidVerifyButton: { marginTop: 12, backgroundColor: '#4F46E5', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  prepaidVerifyButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  noItemsText: { fontSize: 13, color: '#9CA3AF', fontStyle: 'italic' },
});