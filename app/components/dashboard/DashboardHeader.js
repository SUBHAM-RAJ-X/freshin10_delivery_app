import React from 'react';
import { Image, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/theme';
import { useLanguage } from '../../contexts/LanguageContext';

export default function DashboardHeader({ onOpenTutorial }) {
  const { t, toggleLanguage, isKannada } = useLanguage();

  return (
    <View style={styles.headerContainer}>
      <ImageBackground
        source={require('../../assets/images/Delivery_guy_dashboard_image.jpeg')}
        style={styles.headerImageBackground}
        resizeMode="cover"
      >
        <View style={styles.headerOverlay}>
          <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
            <View style={styles.headerContent}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Image
                    source={require('../../assets/images/icon.png')}
                    style={styles.logodashboard}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.headerSubText}>{t('deliveryPartnerDashboard', 'labels')}</Text>
              </View>
              <View style={styles.headerActions}>
                <TouchableOpacity style={styles.languagePill} onPress={toggleLanguage} activeOpacity={0.8}>
                  <Text style={styles.languageText}>{isKannada ? 'EN' : 'KN'}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.iconCircle} onPress={onOpenTutorial} activeOpacity={0.8}>
                  <Image
                    source={require('../../assets/images/user-manual.png')}
                    style={styles.tutorialIcon}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#1B5E20',
    zIndex: 10,
    backgroundColor: COLORS.primaryGreen,
  },
  headerImageBackground: { width: '100%', minHeight: 180 },
  headerOverlay: { flex: 1, backgroundColor: 'rgba(178, 206, 183, 0.45)', paddingBottom: 24 },
  headerSafeArea: { paddingHorizontal: 20, paddingTop: 10 },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  headerSubText: { fontSize: 14, color: 'rgba(0, 0, 0, 0.95)', marginTop: 2, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  languagePill: {
    backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)',
  },
  languageText: { color: COLORS.darkText, fontWeight: '700', fontSize: 12 },
  iconCircle: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.white,
    alignItems: 'center', justifyContent: 'center', elevation: 2,
  },
  logodashboard: { width: 100, height: 100 },
  tutorialIcon: { width: 24, height: 24 },
});