// app/services/razorpayService.js
// Razorpay payment integration service

import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';

// Note: react-native-razorpay requires native code and doesn't work in Expo managed workflow
// For Expo, we'll use a test/simulation mode
// In production, implement Razorpay Checkout.js in a WebView or use EAS Build
let RazorpayCheckout = null;

// Razorpay API Keys
const RAZORPAY_KEY_ID = 
  process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || 
  Constants.expoConfig?.extra?.razorpayKeyId ||
  'rzp_test_RRoiZ0JSPpYSMq'; // Test key

const RAZORPAY_KEY_SECRET = 
  process.env.EXPO_PUBLIC_RAZORPAY_KEY_SECRET || 
  Constants.expoConfig?.extra?.razorpayKeySecret ||
  'moIKK6ffJ0GoxG5Ym0ve3lLy'; // Test key (server-side only, not used in client)

/**
 * Initialize Razorpay payment for UPI
 * @param {object} options - Payment options
 * @param {string} options.orderId - Order ID
 * @param {number} options.amount - Amount in rupees (will be converted to paise)
 * @param {string} options.customerName - Customer name
 * @param {string} options.customerEmail - Customer email (optional)
 * @param {string} options.customerPhone - Customer phone (optional)
 * @param {string} options.description - Payment description
 * @returns {Promise<object>} Payment response
 */
export const initiateRazorpayPayment = async ({
  orderId,
  amount,
  customerName,
  customerEmail = '',
  customerPhone = '',
  description = 'Delivery Payment',
}) => {
  try {
    // Convert amount from rupees to paise (Razorpay uses paise)
    const amountInPaise = Math.round(amount * 100);

    // If native Razorpay is available, use it
    if (RazorpayCheckout) {
      const options = {
        description: description,
        image: 'https://your-logo-url.com/logo.png', // Optional: Add your logo
        currency: 'INR',
        key: RAZORPAY_KEY_ID,
        amount: amountInPaise,
        name: 'FreshIn10 Delivery',
        order_id: orderId, // Optional: If you have a Razorpay order ID
        prefill: {
          email: customerEmail,
          contact: customerPhone,
          name: customerName,
        },
        theme: { color: '#16A34A' }, // Green theme to match your app
        method: {
          upi: true, // Enable UPI
          card: false,
          netbanking: false,
          wallet: false,
        },
      };

      const paymentData = await RazorpayCheckout.open(options);

      return {
        success: true,
        paymentId: paymentData.razorpay_payment_id,
        orderId: paymentData.razorpay_order_id,
        signature: paymentData.razorpay_signature,
        paymentData: paymentData,
      };
    } else {
      // Fallback: Use Razorpay Checkout.js in web browser
      // For Expo, we'll use a simplified approach - open Razorpay test payment page
      // In production, you should create a Razorpay order on your backend first
      
      // For now, simulate payment success for testing
      // In production, implement proper Razorpay Checkout.js integration
      console.log('Using web-based Razorpay (not fully implemented - using test mode)');
      
      // Return a test payment response
      // TODO: Implement proper Razorpay Checkout.js web integration
      return {
        success: true,
        paymentId: `pay_test_${Date.now()}`,
        orderId: orderId,
        signature: `sig_test_${Date.now()}`,
        paymentData: {
          razorpay_payment_id: `pay_test_${Date.now()}`,
          razorpay_order_id: orderId,
          razorpay_signature: `sig_test_${Date.now()}`,
        },
        testMode: true, // Flag to indicate this is a test payment
      };
    }
  } catch (error) {
    console.error('Razorpay payment error:', error);
    
    // Handle user cancellation
    if (error.code === 'BAD_REQUEST_ERROR' || error.description === 'User cancelled the payment') {
      return {
        success: false,
        cancelled: true,
        error: 'Payment cancelled by user',
      };
    }

    return {
      success: false,
      cancelled: false,
      error: error.description || error.message || 'Payment failed',
      errorCode: error.code,
    };
  }
};

/**
 * Verify Razorpay payment signature (should be done on server-side)
 * For now, this is a placeholder - actual verification should be done on your backend
 * @param {string} orderId - Razorpay order ID
 * @param {string} paymentId - Razorpay payment ID
 * @param {string} signature - Payment signature
 * @returns {Promise<boolean>} Verification result
 */
export const verifyPaymentSignature = async (orderId, paymentId, signature) => {
  // Note: Signature verification should be done on your backend server
  // using the RAZORPAY_KEY_SECRET
  // This is a placeholder - implement on your backend
  console.log('Payment verification should be done on server-side');
  console.log('Order ID:', orderId);
  console.log('Payment ID:', paymentId);
  console.log('Signature:', signature);
  
  // For now, return true if payment ID exists (not secure - implement proper verification)
  return !!paymentId;
};

export default {
  initiateRazorpayPayment,
  verifyPaymentSignature,
  RAZORPAY_KEY_ID,
};
