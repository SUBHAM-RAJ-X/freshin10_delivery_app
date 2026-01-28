import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import {
  ImageBackground,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

export default function LoginScreen() {
  const navigation = useNavigation();

  const [phone, setPhone] = useState('');
  // 'step' can be either 'phone' or 'otp' – keep it as a simple string in JS.
  const [step, setStep] = useState('phone');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const handleSendOtp = () => {
    if (!phone.trim()) {
      setError('Please enter your phone number.');
      return;
    }
    setError('');
    // Demo: pretend OTP is sent and move to OTP step.
    setStep('otp');
  };

  const handleVerifyOtp = () => {
    const enteredOtp = otp.trim();
    
    if (!enteredOtp) {
      setError('Please enter the OTP.');
      return;
    }
    
    if (enteredOtp.length !== 6) {
      setError('OTP must be 6 digits. Demo OTP: 123456');
      return;
    }
    
    // Check if OTP matches (demo: 123456)
    if (enteredOtp !== '123456') {
      setError('Invalid OTP. Please enter: 123456');
      setOtp(''); // Clear the input
      return;
    }
    
    // Clear any errors and set loading state
    setError('');
    setIsVerifying(true);
    
    // Navigate to dashboard after successful OTP verification
    setTimeout(() => {
      setIsVerifying(false);
      navigation.reset({
        index: 0,
        routes: [{ name: 'Dashboard' }],
      });
    }, 300);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <ImageBackground
        source={require('../assets/images/login_page_background_banner.png')}
        style={styles.background}
        resizeMode="cover"
      >
        <View style={styles.overlay} />
        <View style={styles.container}>
          {/* Background color blocks */}

          {/* Content card */}
          <View style={styles.card}>
            <Text style={styles.logoText}>FreshIn10</Text>
            <Text style={styles.title}>Delivery Partner Login</Text>
            <Text style={styles.subtitle}>
              Fast, organised deliveries inside your apartment complex.
            </Text>

            <View style={styles.badgeRow}>
              <Text style={[styles.badge, styles.badgeYellow]}>Secure OTP</Text>
              <Text style={[styles.badge, styles.badgeGreen]}>Fast Routing</Text>
            </View>

            <Text style={styles.label}>Phone number</Text>
            <TextInput
              style={styles.input}
              placeholder="+91 98765 43210"
              placeholderTextColor="#a0a8b4ff"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            {step === 'otp' && (
              <>
                <Text style={styles.label}>Enter OTP (demo: 123456)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="6-digit code"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                />
              </>
            )}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[
                styles.primaryButton,
                (step === 'otp' && !otp.trim()) && styles.primaryButtonDisabled,
                isVerifying && styles.primaryButtonDisabled,
              ]}
              onPress={step === 'phone' ? handleSendOtp : handleVerifyOtp}
              disabled={(step === 'otp' && !otp.trim()) || isVerifying}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>
                {isVerifying
                  ? 'Verifying...'
                  : step === 'phone'
                    ? 'Send OTP'
                    : 'Verify & Continue'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.helperText}>
              This is a demo flow. Use OTP <Text style={{ fontWeight: '700' }}>123456</Text> to sign in.
            </Text>
          </View>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
  },
  card: {
    width: '88%',
    maxWidth: 420,
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#16A34A', // green accent
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: '#4B5563',
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 16,
    marginBottom: 8,
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  badgeYellow: {
    backgroundColor: '#FDE68A',
  },
  badgeGreen: {
    backgroundColor: '#BBF7D0',
  },
  label: {
    marginTop: 16,
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    marginTop: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    color: '#111827',
  },
  primaryButton: {
    marginTop: 18,
    backgroundColor: '#16A34A',
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonDisabled: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  helperText: {
    marginTop: 8,
    fontSize: 12,
    color: '#6B7280',
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
  },
});
