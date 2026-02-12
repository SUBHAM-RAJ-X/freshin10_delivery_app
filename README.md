# FreshIn10 Delivery App

A React Native delivery management application built with Expo for delivery partners to manage orders, verify deliveries via OTP, and track payments.

## Features

- **Order Management**: View and filter orders by time slot and apartment complex
- **Tower/Floor Logistics**: Top-down sorting by floor (descending) with prepaid orders prioritized
- **OTP Verification**: Secure delivery confirmation using one-time passwords
- **Payment Handling**: Support for UPI and cash payments with QR code generation
- **Real-time Updates**: Live order status tracking and refresh capabilities
- **Tutorial System**: Interactive onboarding for first-time users
- **Legal Compliance**: Integrated legal footer with dynamic content loading

## Tech Stack

- **Frontend**: React Native with Expo
- **Backend**: Supabase (PostgreSQL)
- **Navigation**: React Navigation
- **Storage**: AsyncStorage for persistence
- **Authentication**: Phone number with OTP verification
- **UI Components**: React Native Gesture Handler, SafeAreaView

## Project Structure

```
app/
├── screens/
│   ├── LoginScreen.js          # User authentication
│   ├── DashboardScreen.js      # Main dashboard with stats
│   ├── OrdersScreen.js         # Order management and delivery
│   └── OrdersScreenLegacy.js   # Legacy implementation (deprecated)
├── services/
│   └── deliveryService.js      # API layer for Supabase
├── navigation/
│   └── AppNavigator.js         # Navigation configuration
└── assets/
    └── images/                 # App images and logos
```

## Key Features Implemented

### Order Display
- **Order Number**: Prominently displayed human-readable order number
- **Order ID**: UUID shown with ellipsis truncation and copy-to-clipboard functionality
- **Expandable Cards**: Tap to view order items, billing details, and payment status
- **Status Badges**: Visual indicators for PRE-PAID, PENDING, and DELIVERED orders

### Dashboard Enhancements
- **Time Slot Filtering**: Normalized time slot matching with "All Time" option
- **Partner Rating**: Average rating display on Reviews card
- **Tutorial Modal**: Auto-show on first launch with help button access
- **Legal Footer**: Modal-based legal content fetched from database

### Payment & Verification
- **UPI Integration**: QR code generation for UPI payments
- **Cash Handling**: Manual cash payment confirmation
- **OTP Verification**: Secure delivery completion workflow
- **Payment Status Tracking**: Real-time payment status updates

## Environment Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Environment variables**
   Create a `.env` file in the root directory:
   ```
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   EXPO_PUBLIC_MAPPLS_API_KEY=your_mappls_api_key
   EXPO_PUBLIC_UPI_VPA=your_upi_vpa
   ```

3. **Start the development server**
   ```bash
   npx expo start
   ```

## Database Schema

The app uses the following key tables:
- `orders`: Order information with UUID primary keys and human-readable order numbers
- `addresses`: Delivery addresses with complex and floor information
- `app_legal_content`: Legal content for footer links
- `partners`: Delivery partner information

## Development Notes

### Legacy Code Removal
- Camera and Mappls geotagging references removed from production
- Legacy screens isolated in `OrdersScreenLegacy.js`
- Clean navigation structure in `AppNavigator.js`

### Performance Optimizations
- Efficient filtering and grouping algorithms
- Memoized components and selectors
- Optimized FlatList rendering with proper key extraction

### UI/UX Considerations
- Consistent theme colors and styling
- Responsive design for various screen sizes
- Loading states and error handling
- Toast notifications for user feedback

## Testing

The app includes fallback demo data for testing when database items are missing:
- Demo order items for UI testing
- Mock payment flows for development
- Debug logging for troubleshooting

## Deployment

1. **Build for production**
   ```bash
   npx expo build:android
   npx expo build:ios
   ```

2. **Publish to stores**
   - Google Play Store (Android)
   - Apple App Store (iOS)

## Contributing

1. Follow the existing code style and conventions
2. Test thoroughly before submitting changes
3. Update documentation for new features
4. Ensure backward compatibility when possible

## Support

For technical support or questions:
- Check the `docs/README.md` for detailed documentation
- Review the console logs for debugging information
- Verify environment variables are properly configured

---

**Powered by YugaYatra Retail ( OPC ) Private Limited**
