# FreshIn10 Delivery App

A React Native delivery management application built with Expo for delivery partners to manage orders, verify deliveries via OTP, and track payments.

## 🚀 Features

- **Order Management**: View and filter orders by time slot and apartment complex
- **Tower/Floor Logistics**: Top-down sorting by floor (descending) with prepaid orders prioritized
- **OTP Verification**: Secure delivery confirmation using one-time passwords
- **Payment Handling**: Support for UPI and cash payments with QR code generation
- **Real-time Updates**: Live order status tracking and refresh capabilities
- **Tutorial System**: Interactive onboarding for first-time users
- **Legal Compliance**: Integrated legal footer with dynamic content loading
- **Enhanced Splash Screen**: Improved loading experience with transparent background
- **Multi-language Support**: Internationalization with LanguageContext
- **Review System**: Partner rating and feedback management

## 🛠 Tech Stack

- **Frontend**: React Native 0.83.1 with Expo 55.0.0-preview.7
- **Backend**: Supabase (PostgreSQL)
- **Navigation**: React Navigation 7.x
- **Storage**: AsyncStorage for persistence
- **Authentication**: Phone number with OTP verification
- **UI Components**: React Native Gesture Handler, SafeAreaView, Reanimated
- **Language**: TypeScript support
- **Assets**: SVG support with react-native-svg

## 📱 Project Structure

```
app/
├── screens/
│   ├── LoadingScreen.js         # Initial loading screen (6s duration)
│   ├── LoginScreen.js           # User authentication
│   ├── DashboardScreen.js       # Main dashboard with stats
│   ├── OrdersScreen.js          # Order management and delivery
│   ├── ReviewsScreen.js         # Partner reviews and ratings
│   ├── order_loaded.js          # Bag packing screen
│   ├── DeliveryScreen.js        # Delivery workflow
│   ├── IssueScreen.js           # Issue reporting
│   └── OrdersScreenLegacy.js    # Legacy implementation (deprecated)
├── services/
│   └── deliveryService.js       # API layer for Supabase
├── navigation/
│   └── AppNavigator.js          # Navigation configuration
├── contexts/
│   └── LanguageContext.js       # Internationalization context
├── assets/
│   ├── images/                  # App images and logos
│   └── videos/                  # Loading animations
└── components/                  # Reusable UI components
```

## ✨ Key Features Implemented

### Enhanced Splash Screen
- **Native Splash**: Configured in app.json with transparent background
- **Loading Animation**: Custom GIF animation with smooth transitions
- **Shadow-free Design**: Clean, modern appearance without shadows
- **SVG Support**: Scalable vector graphics for crisp display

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

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- Expo CLI
- Android Studio (for Android development)
- Xcode (for iOS development)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd freshin10-delivery
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment variables**
   Create a `.env` file in the root directory:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   EXPO_PUBLIC_MAPPLS_API_KEY=your_mappls_api_key
   EXPO_PUBLIC_UPI_VPA=your_upi_vpa
   ```

4. **Start the development server**
   ```bash
   npx expo start
   ```

5. **Run on device/simulator**
   ```bash
   # Android
   npx expo run:android
   
   # iOS
   npx expo run:ios
   
   # Web
   npx expo start --web
   ```

## 📊 Available Scripts

```bash
npm start          # Start Expo development server
npm run android    # Run on Android device/emulator
npm run ios        # Run on iOS device/simulator
npm run web        # Run in web browser
npm run lint       # Run ESLint
npm run reset-project  # Reset project to clean state
```

## 🗄 Database Schema

The app uses the following key tables:
- `orders`: Order information with UUID primary keys and human-readable order numbers
- `addresses`: Delivery addresses with complex and floor information
- `app_legal_content`: Legal content for footer links
- `partners`: Delivery partner information
- `reviews`: Partner ratings and feedback

## 🎨 UI/UX Features

### Theme & Styling
- **Consistent Color Scheme**: Primary colors for brand consistency
- **Responsive Design**: Optimized for various screen sizes
- **Loading States**: Smooth loading animations and skeletons
- **Error Handling**: User-friendly error messages and fallbacks

### Animations
- **Smooth Transitions**: React Native Reanimated for fluid animations
- **Gesture Handling**: Swipe gestures and touch interactions
- **Haptic Feedback**: Tactile feedback for user actions

## 🔧 Development Notes

### Recent Updates (This Week)
- **Splash Screen Optimization**: Removed shadow effects and improved transparency
- **SVG Integration**: Switched from PNG to SVG for better scalability
- **Configuration Cleanup**: Streamlined app.json settings
- **Performance Improvements**: Optimized loading and rendering

### Legacy Code Management
- Camera and Mappls geotagging references removed from production
- Legacy screens isolated in `OrdersScreenLegacy.js`
- Clean navigation structure in `AppNavigator.js`

### Performance Optimizations
- Efficient filtering and grouping algorithms
- Memoized components and selectors
- Optimized FlatList rendering with proper key extraction
- Bundle size optimization with dynamic imports

## 🧪 Testing

The app includes fallback demo data for testing when database items are missing:
- Demo order items for UI testing
- Mock payment flows for development
- Debug logging for troubleshooting
- Error boundary implementation for crash reporting

## 📱 Build & Deployment

### Development Build
```bash
# Android
npx expo build:android

# iOS
npx expo build:ios
```

### Production Deployment
1. **Build for production**
   ```bash
   eas build --platform android
   eas build --platform ios
   ```

2. **Publish to stores**
   - Google Play Store (Android)
   - Apple App Store (iOS)

3. **OTA Updates**
   ```bash
   eas update --branch production --message "Update description"
   ```

## 🔍 Debugging

### Common Issues
- **Splash Screen**: Clear cache with `npx expo start --clear`
- **Environment Variables**: Verify .env file configuration
- **Network Issues**: Check Supabase connection and API keys
- **Build Errors**: Ensure all dependencies are properly installed

### Debug Tools
- React Native Debugger
- Expo Dev Tools
- Flipper for advanced debugging
- Console logging with proper error boundaries

## 🤝 Contributing

1. Follow the existing code style and conventions
2. Test thoroughly before submitting changes
3. Update documentation for new features
4. Ensure backward compatibility when possible
5. Use TypeScript for new components
6. Follow the established file structure

## 📚 Documentation

- `docs/README.md` - Detailed technical documentation
- `docs/api/README.md` - API documentation
- `docs/design/README.md` - Design system and UI guidelines
- `docs/structure/README.md` - Project architecture
- `docs/technical/README.md` - Technical specifications

## 🆘 Support

For technical support or questions:
- Check the `docs/README.md` for detailed documentation
- Review the console logs for debugging information
- Verify environment variables are properly configured
- Check GitHub Issues for known problems

## 📄 License

**Powered by YugaYatra Retail ( OPC ) Private Limited**

© 2024 FreshIn10 Delivery. All rights reserved.

---

## 📈 Version History

### v1.0.0 (Current)
- Initial production release
- Complete order management system
- Payment integration with UPI and cash
- OTP verification system
- Enhanced splash screen with SVG support
- Multi-language support
- Review and rating system

### Upcoming Features
- Push notifications for order updates
- Advanced analytics dashboard
- Route optimization for delivery
- Enhanced offline support
- Voice navigation assistance
