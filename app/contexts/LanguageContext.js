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
      'title': 'App Tutorial',
      'step1': {
        'title': 'Welcome to FreshIn10 Delivery',
        'description': 'This app helps you manage deliveries efficiently. Let\'s walk through the basics.',
      },
      'step2': {
        'title': 'View Orders',
        'description': 'See all your orders organized by tower and floor. Tap any order to view details.',
      },
      'step3': {
        'title': 'Time Slots',
        'description': 'Filter orders by delivery time slots or select "All Time" to see everything.',
      },
      'step4': {
        'title': 'Complete Deliveries',
        'description': 'Verify OTP for prepaid orders or collect payments for pending orders.',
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
      'title': 'ಅಪ್ಲಿಕೇಶನ್ ಟ್ಯುಟೋರಿಯಲ್',
      'step1': {
        'title': 'ಫ್ರೆಶ್‌ಇನ್10 ಡೆಲಿವರಿಗೆ ಸ್ವಾಗತ',
        'description': 'ಈ ಅಪ್ಲಿಕೇಶನ್ ನಿಮಗೆ ಡೆಲಿವರಿಗಳನ್ನು ಪರಿಣಾಮಕಾರಿಯಾಗಿ ನಿರ್ವಹಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ. ಮೂಲಾಂಶಗಳನ್ನು ನೋಡೋಣ.',
      },
      'step2': {
        'title': 'ಆರ್ಡರ್‌ಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
        'description': 'ಟವರ್ ಮತ್ತು ಮಹಡಿ ಪ್ರಕಾರ ವ್ಯವಸ್ಥಿತವಾಗಿರುವ ಎಲ್ಲಾ ಆರ್ಡರ್‌ಗಳನ್ನು ನೋಡಿ. ವಿವರಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಯಾವುದೇ ಆರ್ಡರ್ ಅನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ.',
      },
      'step3': {
        'title': 'ಸಮಯ ಸ್ಲಾಟ್‌ಗಳು',
        'description': 'ಡೆಲಿವರಿ ಸಮಯ ಸ್ಲಾಟ್‌ಗಳ ಪ್ರಕಾರ ಆರ್ಡರ್‌ಗಳನ್ನು ಫಿಲ್ಟರ್ ಮಾಡಿ ಅಥವಾ ಎಲ್ಲವನ್ನು ನೋಡಲು "ಎಲ್ಲಾ ಸಮಯ" ಆಯ್ಕೆಮಾಡಿ.',
      },
      'step4': {
        'title': 'ಡೆಲಿವರಿಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
        'description': 'ಪೂರ್ವ ಪಾವತಿ ಆರ್ಡರ್‌ಗಳಿಗಾಗಿ OTP ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಬಾಕಿ ಇರುವ ಆರ್ಡರ್‌ಗಳಿಗಾಗಿ ಪಾವತಿಗಳನ್ನು ಸಂಗ್ರಹಿಸಿ.',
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

