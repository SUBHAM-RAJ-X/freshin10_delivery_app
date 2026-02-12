import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import {
  Image,
  ImageBackground,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '../contexts/LanguageContext';

export default function LoginScreen() {
  const navigation = useNavigation();
  const { t, toggleLanguage, isKannada } = useLanguage();

  const [phone, setPhone] = useState('');
  // 'step' can be either 'phone' or 'otp' – keep it as a simple string in JS.
  const [step, setStep] = useState('phone');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const handleSendOtp = () => {
    if (!phone.trim()) {
      setError(`${t('phone', 'labels')} ${t('messages.loginSuccess', 'messages').toLowerCase()}`);
      return;
    }
    setError('');
    // Demo: pretend OTP is sent and move to OTP step.
    setStep('otp');
  };

  const handleVerifyOtp = () => {
    const enteredOtp = otp.trim();
    
    if (!enteredOtp) {
      setError(`${t('enterOtp', 'labels')} ${t('messages.loginSuccess', 'messages').toLowerCase()}`);
      return;
    }
    
    if (enteredOtp.length !== 6) {
      setError(`OTP ${t('messages.loginSuccess', 'messages').toLowerCase()}. Demo OTP: 123456`);
      return;
    }
    
    // Check if OTP matches (demo: 123456)
    if (enteredOtp !== '123456') {
      setError(`Invalid OTP. ${t('enterOtp', 'labels')}: 123456`);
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
    {/* NEW: Wrapper View to put images in a row */}
    <View style={styles.logoRow}>
        <Image
          source={require('../../app/assets/images/Joint_logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        
    </View>
            <View style={styles.poweredByContainer}>
              
              <Text style={styles.poweredByText}>
                Powered by YugaYatra Retail ( OPC ) Private Limited
              </Text>
            </View>
            <Text style={styles.title}>Delivery Partner Login</Text>
            <Text style={styles.subtitle}>
             
            </Text>

            {/* Language Toggle Button */}
            <View style={styles.languageToggleContainer}>
              <TouchableOpacity 
                style={styles.languageToggle} 
                onPress={toggleLanguage} 
                activeOpacity={0.8}
              >
                <Text style={styles.languageToggleText}>
                  {isKannada ? 'English' : 'ಕನ್ನಡ'}
                </Text>
              </TouchableOpacity>
            </View>

            

            <Text style={styles.label}>{t('phone', 'labels')}</Text>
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
                <Text style={styles.label}>{t('enterOtp', 'labels')} (demo: 123456)</Text>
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
                    ? t('sendOtp', 'buttons')
                    : `${t('verifyOtp', 'buttons')} & Continue`}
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
    backgroundColor: 'rgba(255, 255, 255, 1)',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 60},
    elevation: 8,
    
},
  logoImage: {
  width: 300, 
  height: 200,
  resizeMode: 'contain',
  alignSelf: 'center',
},
  logoYuga: {
    width: 110,
    height: 110,
    alignSelf: 'right',
    marginBottom: 10,
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#16A34A', // green accent
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '500',
    color: '#000000ff',
    textAlign:'center',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: '#4B5563',
    selfAlign:'Center',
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
    fontSize: 20,
    fontWeight: '400',
    color: '#070707ff',
    alignSelf: 'center',
  },
  languageToggleContainer: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 12,
  },
  languageToggle: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F97316',
    borderWidth: 1,
    borderColor: '#EA580C',
  },
  languageToggleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  logoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center', // <--- This forces both to hang from the top line
    width: '100%',
    marginBottom: 0,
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
  poweredByContainer: {
    marginTop: 1,
    alignItems: 'center',
  },
  poweredByLogo: {
    width: 120,
    height: 100,
     // <--- This moves it to the right
},
  poweredByText: {
    marginTop: 6,
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '700',
    textAlign: 'center',
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
  },
});
