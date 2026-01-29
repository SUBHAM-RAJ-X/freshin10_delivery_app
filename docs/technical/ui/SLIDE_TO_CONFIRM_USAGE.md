# SlideToConfirm Component - Usage Guide

## Overview
The `SlideToConfirm` component is a reusable React Native component that provides a smooth, gesture-based confirmation slider. It uses `react-native-reanimated` and `react-native-gesture-handler` for optimal performance.

## Features
- ✅ Smooth spring animations
- ✅ 60% threshold for confirmation
- ✅ Auto-reset if not swiped far enough
- ✅ Disabled state support
- ✅ Customizable labels
- ✅ Expo compatible

## Installation
The component uses dependencies that are already in your project:
- `react-native-reanimated` (~4.2.1)
- `react-native-gesture-handler` (~2.30.0)

## Basic Usage

```javascript
import SlideToConfirm from '../components/SlideToConfirm';

function MyComponent() {
  const handleConfirm = () => {
    console.log('Payment confirmed!');
    // Your confirmation logic here
  };

  return (
    <SlideToConfirm
      onConfirm={handleConfirm}
      label="💵 CASH"
      confirmText="Confirm →"
      cancelText="← Cancel"
    />
  );
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `onConfirm` | `function` | **Required** | Callback function called when slider reaches 60% threshold |
| `disabled` | `boolean` | `false` | Disables the slider when `true` |
| `label` | `string` | `"💵 CASH"` | Text displayed on the draggable button |
| `confirmText` | `string` | `"Confirm →"` | Text shown on the right side label |
| `cancelText` | `string` | `"← Cancel"` | Text shown on the left side label |

## Example: Payment Confirmation with Order Status Update

```javascript
import React, { useState } from 'react';
import { Alert } from 'react-native';
import SlideToConfirm from '../components/SlideToConfirm';
import { updateDeliveryStatus } from '../services/deliveryService';

function PaymentScreen({ orderId, paymentMethod }) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePaymentConfirm = async () => {
    if (isProcessing) return;
    
    setIsProcessing(true);
    
    try {
      // Update order status to PAID and DELIVERED
      const result = await updateDeliveryStatus(
        orderId,
        'delivered',
        {
          payment_status: 'PAID',
          payment_method: paymentMethod.toUpperCase(),
          notes: JSON.stringify({
            payment_method: paymentMethod.toUpperCase(),
            payment_status: 'PAID',
            paid_at: new Date().toISOString(),
          }),
        }
      );

      if (result) {
        Alert.alert(
          'Payment Confirmed',
          `Payment received via ${paymentMethod}. Order marked as DELIVERED.`
        );
        // Navigate to next screen or refresh data
      } else {
        Alert.alert('Error', 'Failed to update order status.');
      }
    } catch (error) {
      console.error('Payment confirmation error:', error);
      Alert.alert('Error', 'An error occurred while confirming payment.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <SlideToConfirm
      onConfirm={handlePaymentConfirm}
      disabled={isProcessing}
      label={paymentMethod === 'cash' ? '💵 CASH' : '📱 UPI'}
      confirmText="Confirm Payment →"
      cancelText="← Cancel"
    />
  );
}
```

## How It Works

1. **User touches the button** - Gesture handler activates
2. **User swipes right** - Button moves along the track
3. **Reaches 60% threshold** - Track turns green, button snaps to end
4. **onConfirm() called** - Your callback executes
5. **Released early** - Button animates back to start

## Customization

### Changing the Threshold
Edit `THRESHOLD_PERCENTAGE` in `SlideToConfirm.js`:
```javascript
const THRESHOLD_PERCENTAGE = 0.6; // Change to 0.7 for 70% threshold
```

### Adjusting Animation Speed
Modify spring animation parameters:
```javascript
withSpring(TRACK_WIDTH - THUMB_WIDTH, {
  damping: 20,    // Lower = bouncier
  stiffness: 90,  // Higher = faster
})
```

### Custom Styling
Modify the `styles` object in `SlideToConfirm.js` to match your app's design.

## Integration in OrdersScreen

The component is already integrated in `OrdersScreen.js`:

```javascript
{selectedPaymentMethod && (
  <SlideToConfirm
    onConfirm={handleSlideToConfirmPayment}
    disabled={!selectedPaymentMethod || !pendingOrderId}
    label={selectedPaymentMethod === 'cash' ? '💵 CASH' : '📱 UPI'}
    confirmText="Confirm Payment →"
    cancelText="← Cancel"
  />
)}
```

The `handleSlideToConfirmPayment` function:
- Updates order status to `DELIVERED`
- Sets payment status to `PAID`
- Stores payment method in notes
- Shows success alert
- Opens OTP verification modal

## Troubleshooting

### Slider not responding
- Ensure `GestureHandlerRootView` wraps your app (already done in `App.js`)
- Check that `react-native-reanimated` is properly configured
- Verify `disabled` prop is not `true`

### Animation not smooth
- Ensure you're using `react-native-reanimated` (not `Animated` API)
- Check that `useNativeDriver` is not used (Reanimated handles this automatically)

### onConfirm not firing
- Verify you've swiped past 60% threshold
- Check that `onConfirm` prop is provided
- Ensure `disabled` is `false`

## Best Practices

1. **Always provide onConfirm** - The component requires this callback
2. **Handle async operations** - Use try/catch for API calls in onConfirm
3. **Disable during processing** - Set `disabled={true}` while processing
4. **Reset after completion** - The component auto-resets, but you may want to close modals
5. **Show loading states** - Use `disabled` prop to prevent multiple submissions

## Performance

- Uses `react-native-reanimated` for 60fps animations
- Gestures run on UI thread (no JS bridge delays)
- Minimal re-renders (only when disabled state changes)
- Optimized with `useSharedValue` and `useAnimatedStyle`
