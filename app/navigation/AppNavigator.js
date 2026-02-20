import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from '../screens/DashboardScreen';
import LoginScreen from '../screens/LoginScreen';
import OrdersScreen from '../screens/OrdersScreen';
import ReviewsScreen from '../screens/ReviewsScreen';
import BagPackingScreen from '../screens/order_loaded';

// ✅ Import LoadingScreen
import LoadingScreen from '../screens/LoadingScreen';

// Provider
import { PackingProvider } from '../contexts/PackingContext';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    <PackingProvider>
      {/* ✅ Set initialRouteName to Loading */}
      <Stack.Navigator initialRouteName="Loading">

        {/* ✅ Add LoadingScreen FIRST */}
        <Stack.Screen
          name="Loading"
          component={LoadingScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ headerShown: false }}
        />

        <Stack.Screen 
          name="Orders" 
          component={OrdersScreen} 
          options={{ headerShown: false }}
        />

        <Stack.Screen 
          name="Reviews" 
          component={ReviewsScreen} 
          options={{ title: 'Reviews' }} 
        />

        <Stack.Screen 
          name="OrderLoaded" 
          component={BagPackingScreen} 
          options={{ headerShown: false }}
        />

      </Stack.Navigator>
    </PackingProvider>
  );
}
