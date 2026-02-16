import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from '../screens/DashboardScreen';
import LoginScreen from '../screens/LoginScreen';
import OrdersScreen from '../screens/OrdersScreen';
import ReviewsScreen from '../screens/ReviewsScreen';
import BagPackingScreen from '../screens/order_loaded';

// 1. Import the Provider you created
import { PackingProvider } from '../contexts/PackingContext';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  return (
    // 2. Wrap the entire Navigator with the PackingProvider
    <PackingProvider>
      <Stack.Navigator>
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