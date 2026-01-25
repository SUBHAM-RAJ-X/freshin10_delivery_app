import React, { useEffect } from 'react';
import { StyleSheet, Text, View, Dimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';

const THUMB_WIDTH = 120;

const SlideToConfirm = ({
  onConfirm,
  onCancel,
  disabled = false,
  label = '💵 CASH',
  confirmText = 'Confirm →',
  cancelText = '← Cancel',
}) => {
  const { width: SCREEN_WIDTH } = Dimensions.get('window');
  const TRACK_WIDTH = SCREEN_WIDTH * 0.85;
  const MAX_TRANSLATE = (TRACK_WIDTH - THUMB_WIDTH) / 2;
  const THRESHOLD = MAX_TRANSLATE * 0.6;
  const CENTER_OFFSET = (TRACK_WIDTH - THUMB_WIDTH) / 2;

  const translateX = useSharedValue(0);
  const isConfirmed = useSharedValue(false);
  const isCancelled = useSharedValue(false);
  const startX = useSharedValue(0);

  useEffect(() => {
    if (!disabled) {
      translateX.value = 0;
      isConfirmed.value = false;
      isCancelled.value = false;
      startX.value = 0;
    }
  }, [disabled]);

  const panGesture = Gesture.Pan()
    .enabled(!disabled)
    .minDistance(5)
    .failOffsetY([-50, 50])
    .onStart(() => {
      if (disabled || isConfirmed.value || isCancelled.value) return;
      startX.value = translateX.value;
    })
    .onUpdate((event) => {
      if (disabled || isConfirmed.value || isCancelled.value) return;

      const newTranslateX = startX.value + event.translationX;
      translateX.value = Math.max(
        -MAX_TRANSLATE,
        Math.min(newTranslateX, MAX_TRANSLATE)
      );
    })
    .onEnd((event) => {
      if (disabled || isConfirmed.value || isCancelled.value) return;

      const currentTranslate = translateX.value;
      const translationX = event.translationX;

      // ✅ CONFIRM (RIGHT)
      if (currentTranslate >= THRESHOLD && translationX > 0) {
        isConfirmed.value = true; // 🔒 lock immediately

        translateX.value = withSpring(
          MAX_TRANSLATE,
          { damping: 20, stiffness: 90 },
          () => {
            if (onConfirm) {
              runOnJS(onConfirm)();
            }
          }
        );
      }

      // ❌ CANCEL (LEFT)
      else if (currentTranslate <= -THRESHOLD && translationX < 0) {
        isCancelled.value = true;

        translateX.value = withSpring(
          -MAX_TRANSLATE,
          { damping: 20, stiffness: 90 },
          () => {
            if (onCancel) {
              runOnJS(onCancel)();
            }
            translateX.value = withSpring(
              0,
              { damping: 20, stiffness: 90 },
              () => {
                isCancelled.value = false;
              }
            );
          }
        );
      }

      // ↩️ RETURN TO CENTER
      else {
        translateX.value = withSpring(0, {
          damping: 20,
          stiffness: 90,
        });
      }
    });

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: CENTER_OFFSET + translateX.value }],
    opacity: disabled ? 0.5 : 1,
  }));

  const trackAnimatedStyle = useAnimatedStyle(() => {
    if (translateX.value >= THRESHOLD) {
      return { backgroundColor: '#16A34A' };
    } else if (translateX.value <= -THRESHOLD) {
      return { backgroundColor: '#DC2626' };
    }
    return { backgroundColor: '#E5E7EB' };
  });

  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>
        Swipe right → {confirmText} | Swipe left → {cancelText}
      </Text>

      <View style={[styles.trackContainer, { width: TRACK_WIDTH }]}>
        <Animated.View
          style={[styles.track, trackAnimatedStyle, { width: TRACK_WIDTH }]}
        >
          <GestureDetector gesture={panGesture}>
            <Animated.View style={[styles.thumb, thumbAnimatedStyle]}>
              <Text style={styles.thumbText}>{label}</Text>
            </Animated.View>
          </GestureDetector>
        </Animated.View>
      </View>

      <View style={[styles.labels, { width: TRACK_WIDTH }]}>
        <Text style={styles.labelLeft}>{cancelText}</Text>
        <Text style={styles.labelRight}>{confirmText}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: '100%', marginVertical: 8 },
  instruction: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  trackContainer: { alignSelf: 'center' },
  track: {
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    left: 0,
    top: 5,
    width: THUMB_WIDTH,
    height: 50,
    backgroundColor: '#16A34A',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
  thumbText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    alignSelf: 'center',
  },
  labelLeft: { fontSize: 12, color: '#DC2626', fontWeight: '600' },
  labelRight: { fontSize: 12, color: '#16A34A', fontWeight: '600' },
});

export default SlideToConfirm;

