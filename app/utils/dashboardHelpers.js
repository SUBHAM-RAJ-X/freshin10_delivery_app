import { SLOT_ALIASES, TIME_SLOTS } from './dashboardConstants';

// --- HELPER FUNCTIONS ---

export const normalizeAddress = (addresses) => {
  if (!addresses) return null;
  if (Array.isArray(addresses)) return addresses[0] || null;
  return addresses;
};

export const normalizeSlotKey = (value) => {
  if (value == null) return '';
  return String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
};

export const matchesTimeSlot = (deliverySlot, selectedTimeSlot) => {
  if (!selectedTimeSlot) return true;
  if (!deliverySlot) return false;

  // ✅ CRITICAL: Unbox objects if UI selector passes a full object instead of a string
  const extractString = (val) => {
    if (typeof val === 'object' && val !== null) {
      return String(val.label || val.value || val.name || val.id || JSON.stringify(val));
    }
    return String(val);
  };

  const dbValue = extractString(deliverySlot).toLowerCase().replace(/[^a-z0-9]/g, '');
  const uiValue = extractString(selectedTimeSlot).toLowerCase().replace(/[^a-z0-9]/g, '');

  if (dbValue === uiValue) return true;

  // Safely map Database Enum bounds to UI bounds
  if (dbValue.includes('morning')) return uiValue.includes('morning') || uiValue.includes('0800') || uiValue.includes('1000') || uiValue.includes('am');
  if (dbValue.includes('afternoon')) return uiValue.includes('afternoon') || uiValue.includes('1200') || uiValue.includes('0200') || uiValue.includes('pm');
  if (dbValue.includes('evening')) return uiValue.includes('evening') || uiValue.includes('0400') || uiValue.includes('0600');

  return false;
};

export const safeLower = (v) => (v == null ? '' : String(v).toLowerCase());

export const getTutorialSteps = (t) => [
  { title: t('Welcome', 'tutorial'), body: t('Introduction to the delivery app and its benefits') },
  { title: t('Dashboard Overview', 'tutorial'), body: t('Understanding stats, ratings, and filtering options') },
  { title: t('Order Status'), body: t('Total Orders , Pending , Delivered , Pre-Paid , Customer Rating  ') },
  { title: t('Delivery Process', 'tutorial'), body: t('Step-by-step workflow from tapping order to completion') },
  { title: t('Payment Collection', 'tutorial'), body: t('How to handle cash payments for pending orders') },
  { title: t('OTP Verification', 'tutorial'), body: t('Process for getting and verifying customer OTPs') },
  { title: t('Time Management'), body: t('Using time slots and apartment filters for route planning') },
  { title: t('Customer Service', 'tutorial'), body: t('Professional conduct and impact on earnings/ratings') },
];