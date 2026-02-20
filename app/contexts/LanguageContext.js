import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
    PRIVACY_CONTENT_EN,
    PRIVACY_CONTENT_KN,
    REFUND_CONTENT_EN,
    REFUND_CONTENT_KN,
} from '../data/legalContent';

const LANGUAGE_KEY = '@app_language';

const translations = {
  en: {
    // Status tags
    status: {
      'pre-ordered': 'PRE-PAID',
      'pending': 'PENDING',
      'delivered': 'DELIVERED',
    },
    // Buttons
    buttons: {
      'verifyOtp': 'Verify OTP',
      'paymentReceived': 'Payment Received',
      'sendOtp': 'Send OTP',
      'cancel': 'Cancel',
      'confirm': 'Confirm',
      'close': 'Close',
      'skip': 'Skip',
      'next': 'Next',
      'previous': 'Previous',
      'done': 'Done',
      'help': 'Help',
    },
    // Headers and labels
    labels: {
      'tower': 'Tower',
      'floor': 'Floor',
      'flat': 'Flat',
      'order': 'Order',
      'orders': 'Orders',
      'dashboard': 'Dashboard',
      'login': 'Login',
      'logout': 'Logout',
      'phone': 'Phone',
      'otp': 'OTP',
      'amount': 'Amount',
      'total': 'Total',
      'items': 'Items',
      'customer': 'Customer',
      'status': 'Status',
      'payment': 'Payment',
      'delivery': 'Delivery',
      'timeSlot': 'Time Slot',
      'apartment': 'Apartment',
      'selectTower': 'Select Tower',
      'allTime': 'All Time',
      'todayOrders': 'Today\'s Orders',
      'pendingOrders': 'Pending Orders',
      'deliveredOrders': 'Delivered Orders',
      'prepaidOrders': 'Prepaid Orders',
      'amountToCollect': 'Amount to Collect',
      'totalBill': 'Total Bill',
      'paidOnline': 'PAID ONLINE',
      'orderItems': 'Order Items',
      'noItems': 'No items details available.',
      'upiPayment': 'UPI Payment',
      'cashPayment': 'Cash Payment',
      'otpVerification': 'OTP Verification',
      'enterOtp': 'Enter OTP',
      'verifyOtpAndDeliver': 'Verify OTP & Deliver',
      'swipeToPay': 'Swipe to Pay',
      'cashInHand': 'Cash In-Hand',
      'all': 'All',
      'unknownBuilding': 'Unknown Building',
      'todayOverview': "Today's Overview",
      'totalOrders': 'Total Orders',
      'pending': 'Pending',
      'delivered': 'Delivered',
      'prepaid': 'Pre-paid',
      'customerFeedback': 'Customer Feedback',
      'reviewsCollected': 'reviews collected',
      'deliveryPartnerLoginTitle': 'Delivery Partner Login',
      'enterYourPhoneNumber': 'Enter your phone number',
      'enter6DigitOtp': 'Enter 6-digit OTP',
      'poweredBy': 'Powered By YugaYatra OPC Private Limited.',
      'privacy': 'Privacy',
      'refunds': 'Refunds',
      'deliveryPartnerDashboard': 'Delivery Partner Dashboard',
      'deliveryTime': 'Delivery Time',
      'allDay': 'All Day',
      'attentionNeeded': 'Attention Needed',
    },
    // Tutorial
    tutorial: {
      'title': 'Delivery Partner Guide',
      'step1': {
        'title': 'Welcome to FreshIn10 Delivery',
        'description': 'Your complete delivery management app! This tutorial will guide you through all features to help you deliver efficiently and earn more.',
      },
      'step2': {
        'title': 'Dashboard Overview',
        'description': 'View your delivery stats: total orders, prepaid vs pending payments, and completed deliveries. Check your average rating and filter by time slots or apartment complexes.',
      },
      'step3': {
        'title': 'Understanding Order Status',
        'description': '🟢 Prepaid: Already paid, just deliver! 🟡 Pending: Collect payment before delivery. 🔴 Delivered: Successfully completed. Tap any order to start delivery.',
      },
      'step4': {
        'title': 'Delivery Process',
        'description': '1. Tap on an order 2. Navigate to customer location 3. For prepaid orders: Get OTP verification 4. For pending orders: Collect payment + OTP 5. Mark as delivered',
      },
      'step5': {
        'title': 'Payment Collection',
        'description': 'For pending orders: Collect exact amount shown, confirm cash received, then proceed with OTP verification. Always count money carefully before marking as delivered.',
      },
      'step6': {
        'title': 'OTP Verification',
        'description': 'Ask customer for 6-digit OTP from their app. Enter OTP exactly to complete delivery. Demo OTP is 123456 for testing purposes.',
      },
      'step7': {
        'title': 'Time Management',
        'description': 'Filter orders by delivery time slots (Breakfast, Lunch, Dinner) or select specific apartments to plan your route efficiently. Sort orders by tower and floor for optimal delivery sequence.',
      },
      'step8': {
        'title': 'Customer Service',
        'description': 'Be professional, call customers if needed, handle issues politely. Your rating affects your earnings! Provide excellent service for better tips and ratings.',
      },
    },
    // Messages
    messages: {
      'loginSuccess': 'Login successful!',
      'otpSent': 'OTP sent successfully!',
      'otpVerified': 'OTP verified successfully!',
      'deliveryComplete': 'Delivery marked as delivered.',
      'paymentCollected': 'Payment collected successfully!',
      'orderIdCopied': 'Order ID copied to clipboard',
      'noOrdersFound': 'No orders found.',
      'selectTowerToView': 'Select a tower to view floors.',
      'loading': 'Loading...',
      'error': 'Error',
      'success': 'Success',
      'verifying': 'Verifying...',
    },
    // Legal titles and content (full policy text for in-app native display; available offline)
    legal: {
      'privacy': 'Privacy Policy',
      'refund': 'Refund Policy',
    },
    content: {
      privacy_content: PRIVACY_CONTENT_EN,
      refund_content: REFUND_CONTENT_EN,
    },
    // Language toggle
    'languageToggle': 'ಕನ್ನಡ (Kannada)',
  },
  kn: {
    // Status tags
    status: {
      'pre-ordered': 'ಪೂರ್ವ ಪಾವತಿ',
      'pending': 'ಬಾಕಿ ಇದೆ',
      'delivered': 'ತಲುಪಿಸಲಾಗಿದೆ',
    },
    // Buttons
    buttons: {
      'verifyOtp': 'OTP ಪರಿಶೀಲಿಸಿ',
      'paymentReceived': 'ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
      'sendOtp': 'OTP ಕಳುಹಿಸಿ',
      'cancel': 'ರದ್ದು ಮಾಡಿ',
      'confirm': 'ಖಚಿತಪಡಿಸಿ',
      'close': 'ಮುಚ್ಚಿ',
      'skip': 'ಬಿಟ್ಟುಬಿಡಿ',
      'next': 'ಮುಂದೆ',
      'previous': 'ಹಿಂದೆ',
      'done': 'ಮುಗಿದಿದೆ',
      'help': 'ಸಹಾಯ',
    },
    // Headers and labels
    labels: {
      'tower': 'ಟವರ್',
      'floor': 'ಮಹಡಿ',
      'flat': 'ಫ್ಲಾಟ್',
      'order': 'ಆರ್ಡರ್',
      'orders': 'ಆರ್ಡರ್‌ಗಳು',
      'dashboard': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      'login': 'ಲಾಗಿನ್',
      'logout': 'ಲಾಗ್‌ಔಟ್',
      'phone': 'ಫೋನ್',
      'otp': 'OTP',
      'otpVerification': 'OTP ಪರಿಶೀಲನೆ',
      'payment': 'ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
      'amount': 'ಮೊತ್ತ',
      'total': 'ಒಟ್ಟು',
      'items': 'ವಸ್ತುಗಳು',
      'customer': 'ಗ್ರಾಹಕ',
      'status': 'ಸ್ಥಿತಿ',
      'payment': 'ಪಾವತಿ',
      'delivery': 'ಡೆಲಿವರಿ',
      'timeSlot': 'ಸಮಯದ ಸ್ಲಾಟ್',
      'apartment': 'ಅಪಾರ್ಟ್‌ಮೆಂಟ್',
      'selectTower': 'ಟವರ್ ಆಯ್ಕೆಮಾಡಿ',
      'allTime': 'ಎಲ್ಲಾ ಸಮಯ',
      'todayOrders': 'ಇಂದಿನ ಆರ್ಡರ್‌ಗಳು',
      'pendingOrders': 'ಬಾಕಿ ಇರುವ ಆರ್ಡರ್‌ಗಳು',
      'deliveredOrders': 'ತಲುಪಿಸಲಾದ ಆರ್ಡರ್‌ಗಳು',
      'prepaidOrders': 'ಪೂರ್ವ ಪಾವತಿ ಆರ್ಡರ್‌ಗಳು',
      'amountToCollect': 'ಸಂಗ್ರಹಿಸಬೇಕಾದ ಮೊತ್ತ',
      'totalBill': 'ಒಟ್ಟು ಬಿಲ್',
      'paidOnline': 'ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಪಾವತಿಸಲಾಗಿದೆ',
      'orderItems': 'ಆರ್ಡರ್ ವಸ್ತುಗಳು',
      'noItems': 'ವಸ್ತುಗಳ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ.',
      'upiPayment': 'UPI ಪಾವತಿ',
      'cashPayment': 'ನಗದು ಪಾವತಿ',
      'otpVerification': 'OTP ಪರಿಶೀಲನೆ',
      'enterOtp': 'OTP ನಮೂದಿಸಿ',
      'verifyOtpAndDeliver': 'OTP ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಡೆಲಿವರಿ ಮಾಡಿ',
      'swipeToPay': 'ಪಾವತಿಸಲು ಸ್ವೈಪ್ ಮಾಡಿ',
      'cashInHand': 'ಕೈಯಲ್ಲಿ ನಗದು',
      'all': 'ಎಲ್ಲಾ',
      'unknownBuilding': 'ಅಪರಿಚಿತ ಕಟ್ಟಡ',
      'todayOverview': 'ಇಂದಿನ ಸಾರಾಂಶ',
      'totalOrders': 'ಒಟ್ಟು ಆರ್ಡರ್‌ಗಳು',
      'pending': 'ಬಾಕಿ',
      'delivered': 'ತಲುಪಿಸಲಾಗಿದೆ',
      'prepaid': 'ಪೂರ್ವ ಪಾವತಿ',
      'customerFeedback': 'ಗ್ರಾಹಕರ ಪ್ರತಿಕ್ರಿಯೆ',
      'reviewsCollected': 'ವಿಮರ್ಶೆಗಳು ಸಂಗ್ರಹಿಸಲಾಗಿದೆ',
      'deliveryPartnerLoginTitle': 'ಡೆಲಿವರಿ ಪಾಲುದಾರ ಲಾಗಿನ್',
      'enterYourPhoneNumber': 'ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ',
      'enter6DigitOtp': '6 ಅಂಕಿಗಳ OTP ನಮೂದಿಸಿ',
      'poweredBy': 'YugaYatra OPC Private Limited ವತಿಯಿಂದ.',
      'privacy': 'ಗೌಪ್ಯತೆ',
      'refunds': 'ರಿಫಂಡ್‌ಗಳು',
      'deliveryPartnerDashboard': 'ಡೆಲಿವರಿ ಪಾಲುದಾರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      'deliveryTime': 'ಡೆಲಿವರಿ ಸಮಯ',
      'allDay': 'ಎಲ್ಲಾ ದಿನ',
      'attentionNeeded': 'ಗಮನ ಅಗತ್ಯ',
    },
    // Tutorial
    tutorial: {
      'title': 'ಡೆಲಿವರಿ ಪಾಲುದಾರ ಮಾರ್ಗದರ್ಶಿ',
      'step1': {
        'title': 'ಫ್ರೆಶ್‌ಇನ್10 ಡೆಲಿವರಿಗೆ ಸ್ವಾಗತ',
        'description': 'ನಿಮ್ಮ ಸಂಪೂರ್ಣ ಡೆಲಿವರಿ ನಿರ್ವಹಣಾ ಅಪ್ಲಿಕೇಶನ್! ಈ ಟ್ಯುಟೋರಿಯಲ್ ನಿಮಗೆ ಪರಿಣಾಮಕಾರಿಯಾಗಿ ಡೆಲಿವರಿ ಮಾಡಲು ಮತ್ತು ಹೆಚ್ಚು ಸಂಪಾದಿಸಲು ಎಲ್ಲಾ ವೈಶಿಷ್ಟ್ಯಗಳನ್ನು ಮಾರ್ಗದರ್ಶನ ಮಾಡುತ್ತದೆ.',
      },
      'step2': {
        'title': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಅವಲೋಕನ',
        'description': 'ನಿಮ್ಮ ಡೆಲಿವರಿ ಅಂಕಿಅಂಶಗಳನ್ನು ವೀಕ್ಷಿಸಿ: ಒಟ್ಟು ಆರ್ಡರ್‌ಗಳು, ಪೂರ್ವ ಪಾವತಿ ಮತ್ತು ಬಾಕಿ ಪಾವತಿಗಳು, ಮತ್ತು ಪೂರ್ಣಗೊಂಡ ಡೆಲಿವರಿಗಳು. ಸಮಯ ಸ್ಲಾಟ್‌ಗಳು ಅಥವಾ ಅಪಾರ್ಟ್ಮೆಂಟ್ ಕಾಂಪ್ಲೆಕ್ಸ್‌ಗಳಿಂದ ಫಿಲ್ಟರ್ ಮಾಡಿ.',
      },
      'step3': {
        'title': 'ಆರ್ಡರ್ ಸ್ಥಿತಿ ಅರ್ಥೈಸುವುದು',
        'description': '🟢 ಪೂರ್ವ ಪಾವತಿ: ಈಗಾಗಲೇ ಪಾವತಿಸಲಾಗಿದೆ, ಕೇವಲ ಡೆಲಿವರಿ ಮಾಡಿ! 🟡 ಬಾಕಿ: ಡೆಲಿವರಿ ಮೊದಲು ಪಾವತಿ ಸಂಗ್ರಹಿಸಿ. 🔴 ಡೆಲಿವರಿ ಆಯಿತು: ಯಶಸ್ವಿಯಾಗಿ ಪೂರ್ಣಗೊಂಡಿದೆ. ಡೆಲಿವರಿ ಪ್ರಾರಂಭಿಸಲು ಯಾವುದೇ ಆರ್ಡರ್ ಟ್ಯಾಪ್ ಮಾಡಿ.',
      },
      'step4': {
        'title': 'ಡೆಲಿವರಿ ಪ್ರಕ್ರಿಯೆ',
        'description': '1. ಆರ್ಡರ್ ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ 2. ಗ್ರಾಹಕರ ಸ್ಥಳಕ್ಕೆ ಹೋಗಿ 3. ಪೂರ್ವ ಪಾವತಿ ಆರ್ಡರ್‌ಗಳಿಗೆ: OTP ಪರಿಶೀಲನೆ ಪಡೆಯಿರಿ 4. ಬಾಕಿ ಆರ್ಡರ್‌ಗಳಿಗೆ: ಪಾವತಿ + OTP ಸಂಗ್ರಹಿಸಿ 5. ಡೆಲಿವರಿ ಆಯಿತು ಎಂದು ಗುರುತಿಸಿ',
      },
      'step5': {
        'title': 'ಪಾವತಿ ಸಂಗ್ರಹಣೆ',
        'description': 'ಬಾಕಿ ಆರ್ಡರ್‌ಗಳಿಗೆ: ತೋರಿಸಿದ ನಿಖರ ಮೊತ್ತವನ್ನು ಸಂಗ್ರಹಿಸಿ, ನಗದು ಸ್ವೀಕರಿಸಿದೆ ಎಂದು ದೃಢೀಕರಿಸಿ, ನಂತರ OTP ಪರಿಶೀಲನೆಗೆ ಮುಂದುವರಿಯಿರಿ. ಡೆಲಿವರಿ ಆಯಿತು ಎಂದು ಗುರುತಿಸುವ ಮೊದಲು ಹಣವನ್ನು ಎಚ್ಚರಿಕೆಯಿಂದ ಎಣಿಕೆ ಮಾಡಿ.',
      },
      'step6': {
        'title': 'OTP ಪರಿಶೀಲನೆ',
        'description': 'ಗ್ರಾಹಕರ ಅಪ್ಲಿಕೇಶನ್‌ನಿಂದ 6-ಅಂಕಿಯ OTP ಕೇಳಿ. ಡೆಲಿವರಿ ಪೂರ್ಣಗೊಳಿಸಲು OTP ಅನ್ನು ನಿಖರವಾಗಿ ನಮೂದಿಸಿ. ಪರೀಕ್ಷೆಗಾಗಿ ಡೆಮೊ OTP 123456.',
      },
      'step7': {
        'title': 'ಸಮಯ ನಿರ್ವಹಣೆ',
        'description': 'ಡೆಲಿವರಿ ಸಮಯ ಸ್ಲಾಟ್‌ಗಳಿಂದ (ಬ್ರೇಕ್‌ಫಾಸ್ಟ್, ಲಂಚ್, ಡಿನ್ನರ್) ಆರ್ಡರ್‌ಗಳನ್ನು ಫಿಲ್ಟರ್ ಮಾಡಿ ಅಥವಾ ಪರಿಣಾಮಕಾರಿ ಮಾರ್ಗ ಯೋಜನೆಗಾಗಿ ನಿರ್ದಿಷ್ಟ ಅಪಾರ್ಟ್ಮೆಂಟ್‌ಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಇಷ್ಟತಮ ಡೆಲಿವರಿ ಅನುಕ್ರಮಕ್ಕಾಗಿ ಟವರ್ ಮತ್ತು ಮಹಡಿ ಪ್ರಕಾರ ಆರ್ಡರ್‌ಗಳನ್ನು ವಿಂಗಡಿಸಿ.',
      },
      'step8': {
        'title': 'ಗ್ರಾಹಕರ ಸೇವೆ',
        'description': 'ವೃತ್ತಿಪರರಾಗಿರಿ, ಅಗತ್ಯವಿದ್ದರೆ ಗ್ರಾಹಕರನ್ನು ಕರೆಯಿರಿ, ಸಮಸ್ಯೆಗಳನ್ನು ಸೌಹಾರ್ದಯುತವಾಗಿ ನಿಭಾಯಿಸಿ. ನಿಮ್ಮ ರೇಟಿಂಗ್ ನಿಮ್ಮ ಸಂಪಾದನೆಯ ಮೇಲೆ ಪರಿಣಾಮ ಬೀರುತ್ತದೆ! ಉತ್ತಮ ಟಿಪ್ಸ್ ಮತ್ತು ರೇಟಿಂಗ್‌ಗಾಗಿ ಅತ್ಯುತ್ತಮ ಸೇವೆ ಒದಗಿಸಿ.',
      },
    },
    // Messages
    messages: {
      'loginSuccess': 'ಲಾಗಿನ್ ಯಶಸ್ವಿ!',
      'otpSent': 'OTP ಯಶಸ್ವಿಯಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ!',
      'otpVerified': 'OTP ಯಶಸ್ವಿಯಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ!',
      'deliveryComplete': 'ಡೆಲಿವರಿ ತಲುಪಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.',
      'paymentCollected': 'ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ!',
      'orderIdCopied': 'ಆರ್ಡರ್ ID ಕ್ಲಿಪ್‌ಬೋರ್ಡ್‌ಗೆ ಕಾಪಿ ಮಾಡಲಾಗಿದೆ',
      'noOrdersFound': 'ಆರ್ಡರ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
      'selectTowerToView': 'ಮಹಡಿಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಟವರ್ ಆಯ್ಕೆಮಾಡಿ.',
      'loading': 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
      'error': 'ದೋಷ',
      'success': 'ಯಶಸ್ಸು',
      'verifying': 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...',
    },
    // Legal titles and content (Kannada: English fallback per requirement)
    legal: {
      'privacy': 'ಗೌಪ್ಯತಾ ನೀತಿ',
      'refund': 'ರಿಫಂಡ್ ನೀತಿ',
    },
    content: {
      privacy_content: PRIVACY_CONTENT_KN,
      refund_content: REFUND_CONTENT_KN,
    },
    // Language toggle
    'languageToggle': 'English',
  },
};

const LanguageContext = createContext(undefined);

function useLanguage() {
  const context = useContext(LanguageContext);
  if (context == null) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
      if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'kn')) {
        setLanguage(savedLanguage);
      }
    } catch (error) {
      console.error('Error loading language:', error);
    }
  };

  const changeLanguage = async (lang) => {
    try {
      if (lang === 'en' || lang === 'kn') {
        setLanguage(lang);
        await AsyncStorage.setItem(LANGUAGE_KEY, lang);
      }
    } catch (error) {
      console.error('Error saving language:', error);
    }
  };

  const toggleLanguage = async () => {
    const newLang = language === 'en' ? 'kn' : 'en';
    await changeLanguage(newLang);
  };

  const t = (key, category = 'labels') => {
    const keys = key.split('.');
    let value = translations[language][category];
    
    for (const k of keys) {
      value = value?.[k];
    }
    
    return value || key;
  };

  const value = {
    language,
    changeLanguage,
    toggleLanguage,
    t,
    isKannada: language === 'kn',
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export { LanguageContext, LanguageProvider, useLanguage };

