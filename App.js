import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Provider as PaperProvider, Icon, MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from './src/localNotifications';

import { ExpenseProvider, useExpenses } from './src/context/ExpenseContext';
import HomeScreen from './src/screens/HomeScreen';
import AddExpenseScreen from './src/screens/AddExpenseScreen';
import StatsScreen from './src/screens/StatsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import FilterScreen from './src/screens/FilterScreen';
import CustomAlert from './src/components/CustomAlert';
import UpdateModal from './src/components/UpdateModal';
import ChatScreen from './src/screens/ChatScreen';
import NotificationScreen from './src/screens/NotificationScreen';
import FinancialInsightsScreen from './src/screens/FinancialInsightsScreen';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch (e) {
  console.warn('expo-notifications handler setup skipped:', e.message);
}

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const tabIcons = {
  Home: ['home-outline', 'home'],
  Stats: ['chart-bar', 'chart-bar'],
  Filter: ['filter-outline', 'filter'],
  Settings: ['cog-outline', 'cog'],
};

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  dock: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 5,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 7,
  },
  tab: { borderRadius: 18, overflow: 'hidden' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});

function MainTabs() {
  const { colors } = useExpenses();
  const insets = useSafeAreaInsets();
  const bottomGap = Math.max(12, insets.bottom);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: colors.background,
            height: 72 + bottomGap,
            paddingBottom: bottomGap + 6,
          },
        ],
        tabBarBackground: () => (
          <View
            pointerEvents="none"
            style={[styles.dock, {
              bottom: bottomGap,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }]}
          />
        ),
        tabBarActiveTintColor: colors.primary,
        tabBarActiveBackgroundColor: colors.selected,
        tabBarInactiveTintColor: colors.textSec,
        tabBarItemStyle: styles.tab,
        tabBarLabelStyle: styles.label,
        tabBarIcon: ({ focused, color }) => (
          <Icon source={tabIcons[route.name][focused ? 1 : 0]} size={24} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Stats" component={StatsScreen} />
      <Tab.Screen name="Filter" component={FilterScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Main"
          screenOptions={{
            headerStyle: { backgroundColor: '#F5F7FA' },
            headerTintColor: '#1A1A1A',
            headerTitleStyle: { fontWeight: 'bold' },
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="AddExpense" component={AddExpenseScreen} options={{ title: 'Add New Entry', headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="FinancialInsights" component={FinancialInsightsScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Notifications" component={NotificationScreen} options={{ headerShown: false }} />
        </Stack.Navigator>
      </NavigationContainer>
      <CustomAlert />
      <UpdateModal />
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { colors, isDark } = useExpenses();
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  const theme = {
    ...base,
    roundness: 5,
    colors: {
      ...base.colors,
      background: colors.background,
      surface: colors.surface,
      onSurface: colors.text,
      onSurfaceVariant: colors.textSec,
      primary: colors.primary,
      onPrimary: colors.background,
      secondaryContainer: colors.selected,
      onSecondaryContainer: colors.primary,
      outline: colors.border,
    },
  };

  return (
    <PaperProvider theme={theme}>
      <AppNavigator />
    </PaperProvider>
  );
}

export default function App() {
  useEffect(() => {
    async function requestPermissions() {
      try {
        if (Platform.OS === 'android') {
          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;

          if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
          }

          if (finalStatus !== 'granted') {
            console.log('Notification permissions denied by user.');
            return;
          }

          await Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF231F7C',
          });
        }
      } catch (e) {
        console.warn('Notification setup skipped (Expo Go limitation):', e.message);
      }
    }

    requestPermissions();
  }, []);

  return (
    <ExpenseProvider>
      <ThemedApp />
    </ExpenseProvider>
  );
}
