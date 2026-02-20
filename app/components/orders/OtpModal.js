import React from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, StyleSheet } from 'react-native';

export default function OtpModal({ 
  visible, 
  otpInput, 
  setOtpInput, 
  generatedOtp, 
  otpVerified, 
  onVerify, 
  onCancel,
  selectedMethod 
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Verify OTP</Text>
          <Text style={styles.modalMessage}>
            Payment received via {selectedMethod === 'cash' ? 'Cash 💵' : 'UPI 📱'}. Enter the 6-digit OTP.
          </Text>
          
          <View style={styles.otpDemoBox}>
            <Text style={styles.otpDemoLabel}>Demo OTP:</Text>
            <Text style={styles.otpDemoValue}>{generatedOtp}</Text>
          </View>

          <TextInput
            style={styles.otpInput}
            placeholder="Enter 6-digit OTP"
            placeholderTextColor="#9CA3AF"
            value={otpInput}
            onChangeText={(text) => setOtpInput(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus={true}
            editable={!otpVerified}
          />

          {otpVerified && (
            <View style={styles.otpSuccessBox}>
              <Text style={styles.otpSuccessText}>✓ OTP Verified! Processing...</Text>
            </View>
          )}

          <View style={styles.modalButtons}>
            <TouchableOpacity style={[styles.modalButton, styles.modalButtonCancel]} onPress={onCancel}>
              <Text style={styles.modalButtonTextCancel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonConfirm, (otpInput.trim().length !== 6 || otpVerified) && styles.modalButtonDisabled]}
              onPress={onVerify}
              disabled={otpInput.trim().length !== 6 || otpVerified}
            >
              <Text style={styles.modalButtonTextConfirm}>{otpVerified ? 'Verifying...' : 'Verify OTP'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, width: '85%', maxWidth: 400 },
  modalTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 12 },
  modalMessage: { fontSize: 16, color: '#4B5563', marginBottom: 24, textAlign: 'center' },
  otpDemoBox: { backgroundColor: '#FEF3C7', padding: 12, borderRadius: 8, marginBottom: 16, borderColor: '#FBBF24', borderWidth: 1 },
  otpDemoValue: { fontSize: 24, fontWeight: '800', color: '#92400E', textAlign: 'center', letterSpacing: 2 },
  otpInput: { borderWidth: 2, borderColor: '#16A34A', borderRadius: 12, paddingVertical: 14, fontSize: 20, fontWeight: '700', textAlign: 'center', letterSpacing: 4, marginBottom: 8 },
  otpSuccessBox: { backgroundColor: '#ECFDF3', padding: 12, borderRadius: 8, marginBottom: 16 },
  otpSuccessText: { color: '#166534', fontWeight: '600', textAlign: 'center' },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  modalButton: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  modalButtonCancel: { backgroundColor: '#EF4444' },
  modalButtonConfirm: { backgroundColor: '#16A34A' },
  modalButtonDisabled: { backgroundColor: '#D1D5DB', opacity: 0.5 },
  modalButtonTextCancel: { color: '#FFFFFF', fontWeight: '700' },
  modalButtonTextConfirm: { color: '#FFFFFF', fontWeight: '700' },
});