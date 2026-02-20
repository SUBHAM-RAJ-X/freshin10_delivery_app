import 'react-native-gesture-handler'; // MUST be at the top!
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// --- CONTEXT & NAVIGATION ---
import { LanguageProvider } from './app/contexts/LanguageContext';
import AppNavigator from './app/navigation/AppNavigator';

// --- GLOBAL ERROR HANDLING SETUP ---
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  try {
    const rejectionTracking = require('promise/setimmediate/rejection-tracking');
    rejectionTracking.enable({
      allRejections: true,
      onUnhandled: (id, error) => {
        const message = String(error?.message || error || '');
        // Ignore specific harmless warnings if needed
        if (message.includes('Unable to activate keep awake')) {
          return;
        }
        console.error(`Unhandled promise rejection (id: ${id})`, error);
      },
      onHandled: () => {},
    });
  } catch (e) {
    console.warn('Failed to setup rejection tracking:', e);
  }
}

// --- ERROR BOUNDARY COMPONENT ---
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Something went wrong</Text>
          <Text style={styles.errorDetails}>{this.state.error?.toString()}</Text>
        </View>
      );
    }

    return this.props.children;
  }
}

// --- MAIN APP COMPONENT ---
export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <SafeAreaProvider>
          {/* Ensure LanguageProvider is correctly exported from your context file */}
          <LanguageProvider>
            {/* NavigationContainer wraps the entire app navigation */}
            <NavigationContainer>
              {/* AppNavigator handles all screens, including the new DashboardScreen */}
              <AppNavigator />
            </NavigationContainer>
          </LanguageProvider>
        </SafeAreaProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  errorText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ef4444',
    marginBottom: 10,
  },
  errorDetails: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});