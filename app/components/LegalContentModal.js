import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Matches existing app palette (DashboardScreen modals, cards, text)
const COLORS = {
  overlay: 'rgba(0,0,0,0.55)',
  cardBg: '#FFFFFF',
  border: '#E5E7EB',
  title: '#111827',
  body: '#374151',
  accent: '#3B82F6',
};

/**
 * Reusable modal for displaying Privacy Policy and Refund Policy as native text.
 * No WebView; content from translations (offline). SafeAreaView + ScrollView.
 */
export default function LegalContentModal({ visible, onClose, title, content }) {
  if (!content) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.card}>
            {/* Header: Close + Title */}
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={2}>
                {title}
              </Text>
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.8}
                style={styles.closeButton}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* Body: scrollable native text */}
            <ScrollView
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={true}
            >
              <Text style={styles.bodyText}>{content}</Text>
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    marginHorizontal: 0,
    marginTop: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.title,
    marginRight: 16,
  },
  closeButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  closeText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.accent,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.body,
    fontWeight: '400',
  },
});
