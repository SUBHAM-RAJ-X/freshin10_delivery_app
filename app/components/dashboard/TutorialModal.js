import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { useLanguage } from '../../contexts/LanguageContext';
import { COLORS } from '../../constants/theme';
import { getTutorialSteps } from '../../utils/dashboardHelpers';

export default function TutorialModal({ visible, onClose, step, setStep }) {
  const { t } = useLanguage();
  const steps = getTutorialSteps(t);

  const handleNext = () => {
    if (step >= steps.length - 1) {
      onClose();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeaderDecor} />
          <Text style={styles.modalTitle}>{steps[step]?.title}</Text>
          <Text style={styles.modalBody}>{steps[step]?.body}</Text>

          <View style={styles.modalProgressContainer}>
            {steps.map((_, idx) => (
              <View key={idx} style={[styles.progressDot, idx === step && styles.progressDotActive]} />
            ))}
          </View>

          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.btnSecondary} onPress={onClose}>
              <Text style={styles.btnSecondaryText}>{t('skip', 'buttons')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnPrimary} onPress={handleNext}>
              <Text style={styles.btnPrimaryText}>
                {step >= steps.length - 1 ? t('done', 'buttons') : t('next', 'buttons')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', backgroundColor: COLORS.white, borderRadius: 28, padding: 24, alignItems: 'center' },
  modalHeaderDecor: { width: 40, height: 5, backgroundColor: '#F5F5F5', borderRadius: 3, marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: COLORS.darkText, textAlign: 'center', marginBottom: 10 },
  modalBody: { fontSize: 15, color: '#757575', textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  modalProgressContainer: { flexDirection: 'row', gap: 8, marginBottom: 28 },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E0E0E0' },
  progressDotActive: { backgroundColor: COLORS.carrotOrange, width: 24 },
  modalActions: { flexDirection: 'row', width: '100%', gap: 12 },
  btnSecondary: { flex: 1, paddingVertical: 14, borderRadius: 16, borderWidth: 1, borderColor: '#EEEEEE', alignItems: 'center', backgroundColor: COLORS.white },
  btnSecondaryText: { fontWeight: '700', color: '#757575' },
  btnPrimary: { flex: 1, paddingVertical: 14, borderRadius: 16, backgroundColor: COLORS.carrotOrange, alignItems: 'center', elevation: 4 },
  btnPrimaryText: { fontWeight: '800', color: COLORS.white },
});