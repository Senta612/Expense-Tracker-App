// SDK 54's package entry point initializes remote push listeners even for
// local reminders. Keep the version-specific local imports together here.
export { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications/build/NotificationPermissions';
export { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
export { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
export { AndroidNotificationPriority } from 'expo-notifications/build/Notifications.types';
export { default as setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
export { default as scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
export { default as cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
