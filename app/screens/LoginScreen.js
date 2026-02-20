import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import {
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLanguage } from '../contexts/LanguageContext';

export default function LoginScreen() {
  const navigation = useNavigation();
  const { t, toggleLanguage, isKannada } = useLanguage();

  const [phone, setPhone] = useState('');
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
    
    if (enteredOtp !== '123456') {
      setError(`Invalid OTP. ${t('enterOtp', 'labels')}: 123456`);
      setOtp(''); 
      return;
    }
    
    setError('');
    setIsVerifying(true);
    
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
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={styles.shell}>
              <ImageBackground
                source={require('./../../app/assets/images/login_page_background_image.jpeg')}
                style={styles.headerImage}
                imageStyle={styles.headerImageInner}
                resizeMode="cover"
              >
                <View style={styles.headerOverlay}>
                  <View style={styles.brandBlock}>
                    <Image
                      source={require('../../app/assets/images/icon.png')}
                      style={styles.brandLogo}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={styles.headerLangPill} disabled>
                    <Image
                      source={require('../../app/assets/images/YugaYatra - 2 bg removed 1.png')}
                      style={styles.headerLangLogo}
                      resizeMode="stretch"
                    />
                  </View>
                </View>
              </ImageBackground>

              <View style={styles.card}>
                <Text style={styles.title}>{t('deliveryPartnerLoginTitle', 'labels')}</Text>

                <View style={styles.languageToggle}>
                  <TouchableOpacity onPress={toggleLanguage} activeOpacity={0.8}>
                    <Text style={[styles.langOption, !isKannada && styles.langOptionActive]}>English</Text>
                  </TouchableOpacity>
                  <View style={styles.langDividerDot} />
                  <TouchableOpacity onPress={toggleLanguage} activeOpacity={0.8}>
                    <Text style={[styles.langOption, isKannada && styles.langOptionActive]}>ಕನ್ನಡ</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.phonePill}>
                  <Text style={styles.countryCode}>+91</Text>
                  <View style={styles.verticalDivider} />
                  <TextInput
                    style={styles.phoneInput}
                    placeholder={t('enterYourPhoneNumber', 'labels')}
                    placeholderTextColor="#8A8F98"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                    maxLength={10}
                  />
                </View>

                {step === 'otp' && (
                  <View style={[styles.phonePill, styles.otpPill]}>
                    <Text style={styles.countryCode}>OTP</Text>
                    <View style={styles.verticalDivider} />
                    <TextInput
                      style={styles.phoneInput}
                      placeholder={t('enter6DigitOtp', 'labels')}
                      placeholderTextColor="#8A8F98"
                      keyboardType="number-pad"
                      maxLength={6}
                      value={otp}
                      onChangeText={setOtp}
                    />
                  </View>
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
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>
                    {isVerifying
                      ? t('verifying', 'messages')
                      : step === 'phone'
                        ? t('sendOtp', 'buttons')
                        : t('login', 'labels')}
                  </Text>
                </TouchableOpacity>

                {step === 'otp' && (
                  <Text style={styles.helperText}>
                    Demo OTP: <Text style={styles.helperTextStrong}>123456</Text>
                  </Text>
                )}

                <View style={styles.poweredPill}>
                  <Text style={styles.poweredText}>{t('poweredBy', 'labels')}</Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#EAF6EE',
  },

  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    backgroundColor: '#F6FAF6',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.08)',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  headerImage: {
    width: '100%',
    height: 230,
    justifyContent: 'flex-start',
  },

  headerImageInner: {
    width: '100%',
    height: '100%',
  },
  headerOverlay: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  brandBlock: {
    width: 150,
    height: 70,
    justifyContent: 'center',
  },
  brandLogo: {
    width: '100',
    height: '200',
  },
  headerLangPill: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  headerLangText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  headerLangLogo: {
    width: 70,
    height: 70,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 20,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111111',
    textAlign: 'center',
    marginBottom: 14,
  },
  languageToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 22,
    backgroundColor: '#EFEFE8',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.06)',
  },

  langOption: {
    fontSize: 16,
    color: '#8B8F97',
    fontWeight: '600',
  },
  langOptionActive: {
    color: '#2B2B2B',
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  langDividerDot: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(17,17,17,0.28)',
    marginHorizontal: 16,
  },
  phonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 40,
    paddingHorizontal: 18,
    paddingVertical: 6,
    width: '100%',
    minHeight: 56,
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.10)',
  },

  otpPill: {
    marginTop: 14,
  },
  countryCode: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111111',
    width: 48,
    textAlign: 'left',
    paddingLeft: 2,
  },
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(17,17,17,0.22)',
    marginHorizontal: 12,
  },

  phoneInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  primaryButton: {
    marginTop: 20,
    backgroundColor: '#49B35C',
    borderRadius: 40,
    width: '100%',
    paddingVertical: 18,
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
  },
  primaryButtonDisabled: {
    backgroundColor: '#D1D5DB',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  errorText: {
    marginTop: 10,
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  helperText: {
    marginTop: 15,
    color: '#6B7280',
    fontSize: 14,
  },
  helperTextStrong: {
    fontWeight: '800',
    color: '#111111',
  },
  poweredPill: {
    marginTop: 18,
    backgroundColor: '#F5EACF',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 24,
    alignItems: 'center',
  },
  poweredText: {
    fontSize: 14,
    color: '#2E2F33',
    fontWeight: '600',
    textAlign: 'center',
  },
});