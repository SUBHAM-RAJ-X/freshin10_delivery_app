import React from 'react';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useLanguage } from '../../contexts/LanguageContext';
import { getFlatNumber, getOrderAmount, normalizeAddress } from '../../utils/ordersHelpers';

export default function UpiPaymentModal({ visible, order, onClose, onPaymentReceived }) {
  const { t } = useLanguage();
  const UPI_VPA = process.env.EXPO_PUBLIC_UPI_VPA || '';

  const getUpiQrValue = () => {
    const amount = getOrderAmount(order);
    const amountText = amount > 0 ? String(amount) : '';
    const orderNumber = order?.order_number || order?.order_id || '';

    if (!UPI_VPA) return JSON.stringify({ order: orderNumber, amount: amountText, currency: 'INR' });

    const tn = encodeURIComponent(` Order ${orderNumber}`);
    const pn = encodeURIComponent('FreshIn10');
    const pa = encodeURIComponent(UPI_VPA);
    const am = encodeURIComponent(amountText);
    return `upi://pay?pa=${pa}&pn=${pn}${amountText ? `&am=${am}` : ''}&cu=INR&tn=${tn}`;
  };

  const getDetailsString = () => {
    const addr = normalizeAddress(order?.addresses);
    const flat = getFlatNumber(addr) ? `${t('flat', 'labels')} ${getFlatNumber(addr)}` : t('flat', 'labels');
    const orderNum = order?.order_number ? `Order ${order.order_number}` : null;
    const amount = getOrderAmount(order) > 0 ? `₹${getOrderAmount(order)}` : null;
    return [flat, orderNum, amount].filter(Boolean).join(' • ');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.upiOverlay}>
        <View style={styles.upiCardShell}>
          <View style={styles.upiTopPill}><Text style={styles.upiTopPillText}>Secure UPI Payment</Text></View>
          <View style={styles.upiCardBody}>
            <Text style={styles.upiSubTitle}>{getDetailsString()}</Text>
            
            <View style={styles.upiQrBox}>
              <View style={styles.upiQrInner}>
                {visible && <QRCode value={getUpiQrValue()} size={220} />}
                <View pointerEvents="none" style={styles.upiQrLogoOverlay}>
                  <Image source={require('../../assets/images/icon.png')}
                  style={styles.upiQrLogo} resizeMode="contain" />
                </View>
              </View>
            </View>

            <Text style={styles.upiScanHint}>Scan this code to pay</Text>
            
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalSecondaryButton} onPress={onClose}>
                <Text style={styles.modalSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalPrimaryButton} onPress={() => onPaymentReceived(order)}>
                <Text style={styles.modalPrimaryText}>{t('paymentReceived', 'buttons')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  upiOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 24 },
  upiCardShell: { backgroundColor: '#7FAF64', borderRadius: 22, padding: 16, elevation: 10 },
  upiTopPill: { alignSelf: 'center', backgroundColor: '#88B86B', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 18, marginBottom: 16 },
  upiTopPillText: { fontSize: 26, fontWeight: '900', color: '#FFFFFF' },
  upiCardBody: { alignItems: 'center' },
  upiSubTitle: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginBottom: 14 },
  upiQrBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, width: '100%', alignItems: 'center' },
  upiQrInner: { position: 'relative', borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  upiQrLogoOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  upiQrLogo: { width: 74, height: 74, opacity: 0.92 },
  upiScanHint: { marginTop: 14, fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  modalActions: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  modalSecondaryButton: { flex: 1, marginRight: 10, borderWidth: 1, borderColor: '#FFFFFF', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  modalSecondaryText: { color: '#FFFFFF', fontWeight: '800' },
  modalPrimaryButton: { flex: 1, backgroundColor: '#F97316', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  modalPrimaryText: { color: '#FFFFFF', fontWeight: '800' },
});