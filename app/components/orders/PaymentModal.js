import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import SlideToConfirm from '../../components/SlideToConfirm';

export default function PaymentModal({ 
  visible, 
  selectedMethod, 
  onSelectMethod, 
  onConfirm, 
  onCancel,
  hasOrder 
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Select Payment Method</Text>
          <Text style={styles.modalMessage}>How did the customer pay for this delivery?</Text>
          
          <View style={styles.paymentMethodContainer}>
            <TouchableOpacity
              style={[styles.paymentMethodOption, selectedMethod === 'cash' && styles.paymentMethodOptionSelected]}
              onPress={() => onSelectMethod('cash')}
            >
              <View style={[styles.paymentRadioButton, selectedMethod === 'cash' && styles.paymentRadioButtonSelected]}>
                {selectedMethod === 'cash' && <View style={styles.paymentRadioInner} />}
              </View>
              <Text style={[styles.paymentMethodText, selectedMethod === 'cash' && styles.paymentMethodTextSelected]}>💵 Cash</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.paymentMethodOption, selectedMethod === 'upi' && styles.paymentMethodOptionSelected]}
              onPress={() => onSelectMethod('upi')}
            >
              <View style={[styles.paymentRadioButton, selectedMethod === 'upi' && styles.paymentRadioButtonSelected]}>
                {selectedMethod === 'upi' && <View style={styles.paymentRadioInner} />}
              </View>
              <Text style={[styles.paymentMethodText, selectedMethod === 'upi' && styles.paymentMethodTextSelected]}>📱 UPI</Text>
            </TouchableOpacity>
          </View>

          {selectedMethod && (
            <View style={{ marginTop: 20 }}>
              <SlideToConfirm
                onConfirm={onConfirm}
                onCancel={onCancel}
                disabled={!selectedMethod || !hasOrder}
                label={selectedMethod === 'cash' ? '💵 CASH' : '📱 UPI'}
                confirmText="Confirm Payment →"
                cancelText="← Cancel"
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, width: '85%', maxWidth: 400 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 12, textAlign: 'center' },
  modalMessage: { fontSize: 16, color: '#4B5563', marginBottom: 24, textAlign: 'center' },
  paymentMethodContainer: { marginBottom: 24, gap: 12 },
  paymentMethodOption: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, borderWidth: 2, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  paymentMethodOptionSelected: { borderColor: '#16A34A', backgroundColor: '#ECFDF3' },
  paymentRadioButton: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#16A34A', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  paymentRadioButtonSelected: { backgroundColor: '#16A34A' },
  paymentRadioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' },
  paymentMethodText: { fontSize: 18, fontWeight: '600', color: '#374151' },
  paymentMethodTextSelected: { color: '#16A34A', fontWeight: '700' },
});