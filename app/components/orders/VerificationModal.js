import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function VerificationModal({ 
  visible, 
  order, 
  otpInput, 
  loading, 
  otpError, // <--- Added this prop to display error messages
  onDigit, 
  onBackspace, 
  onClose, 
  onVerify 
}) {
  const [isSuccess, setIsSuccess] = useState(false);

  // Reset success state whenever modal opens
  useEffect(() => {
    if (visible) setIsSuccess(false);
  }, [visible]);

  const handleVerifyPress = async () => {
    // FIX: We await the result from the parent component
    // The parent must return TRUE for success, or FALSE for failure
    const isVerified = await onVerify();
    
    // FIX: Only transition to success screen if verification actually worked
    if (isVerified) {
      setIsSuccess(true);

      // Wait for 1.5 seconds so the user sees the "OTP Verified" state, then exit
      setTimeout(() => {
        onClose();
      }, 1500);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          
          {isSuccess ? (
            // --- SUCCESS / VERIFIED VIEW ---
            <View style={styles.successContainer}>
              <Ionicons name="checkmark-circle" size={80} color="#4B6344" />
              <Text style={styles.title}>OTP Verified</Text>
              <Text style={styles.sub}>Order has been confirmed!</Text>
            </View>
          ) : (
            // --- OTP INPUT VIEW ---
            <>
              <Ionicons name="shield-checkmark-outline" size={50} color="#4B6344" style={{ marginBottom: 10 }} />
              <Text style={styles.title}>Verify Delivery</Text>
              <Text style={styles.sub}>Order ID: {order?.order_id?.slice(-8).toUpperCase()}</Text>

              <View style={styles.grid}>
                {[...Array(6)].map((_, i) => (
                  <View key={i} style={[styles.box, otpInput.length === i && styles.boxActive]}>
                    <Text style={styles.boxText}>{otpInput[i] || ''}</Text>
                  </View>
                ))}
              </View>

              {/* FIX: Display Error Message if it exists */}
              {otpError && (
                <Text style={styles.errorText}>{otpError}</Text>
              )}

              <View style={styles.keypad}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                  <TouchableOpacity key={n} style={styles.key} onPress={() => onDigit(n.toString())}>
                    <Text style={styles.keyText}>{n}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.key} onPress={onClose}>
                  <Ionicons name="close" size={24} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.key} onPress={() => onDigit('0')}>
                  <Text style={styles.keyText}>0</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.key} onPress={onBackspace}>
                  <Ionicons name="backspace-outline" size={24} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity 
                style={[styles.btn, (otpInput.length < 6 || loading) && { backgroundColor: '#CCC' }]} 
                onPress={handleVerifyPress} 
                disabled={otpInput.length < 6 || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.btnText}>Verify & Complete</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 25, alignItems: 'center', minHeight: 400 },
  successContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  title: { fontSize: 22, fontWeight: '800', color: '#1A2F1A', textAlign: 'center' },
  sub: { color: '#666', marginBottom: 20, textAlign: 'center' },
  grid: { flexDirection: 'row', gap: 8, marginBottom: 15 }, // Reduced margin to fit error text
  box: { width: 45, height: 50, borderBottomWidth: 2, borderColor: '#DDD', justifyContent: 'center', alignItems: 'center' },
  boxActive: { borderColor: '#4B6344' },
  boxText: { fontSize: 22, fontWeight: '700' },
  // Added error text style
  errorText: { color: '#D32F2F', fontSize: 14, fontWeight: '600', marginBottom: 10 },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', width: '100%', marginBottom: 20 },
  key: { width: '30%', height: 55, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F8F8', borderRadius: 10, marginBottom: 8 },
  keyText: { fontSize: 20, fontWeight: '600' },
  btn: { backgroundColor: '#E67E22', width: '100%', padding: 18, borderRadius: 15, alignItems: 'center', height: 60, justifyContent: 'center' },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '800' }
});