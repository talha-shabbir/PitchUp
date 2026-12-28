import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { addDevice, removeDevice } from '../api/notification';
import { colors } from '../theme';

// Alerts on the phone while PitchUp is closed. They need an Expo project id
// (made with `eas init`) and a build of our own: Expo Go can't receive them.
// Until both exist, everything here quietly does nothing.
const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

const available =
  Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && !!projectId;

/** The notifications library, or null where push alerts can't work. It is loaded
 *  only when needed, because it isn't supported in Expo Go. */
export const loadNotifications = async () => (available ? await import('expo-notifications') : null);

let myToken: string | null = null;

/** Asks for permission and tells the server which phone this user is on. */
export async function registerForPush() {
  try {
    const Notifications = await loadNotifications();
    if (!Notifications) return;
    if (Platform.OS === 'android') {
      // Android needs a channel before it will ask for permission
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Matches and challenges',
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: colors.primary,
      });
    }
    let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (!granted && canAskAgain) ({ granted } = await Notifications.requestPermissionsAsync());
    if (!granted) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await addDevice(data);
    myToken = data;
  } catch (e) {
    console.warn('Push alerts are off:', e); // the app works fine without them
  }
}

/** Before logging out: this phone should not keep getting the user's alerts. */
export async function unregisterFromPush() {
  if (!myToken) return;
  try {
    await removeDevice(myToken);
    myToken = null;
  } catch {
    // offline: the next login on this phone takes the address over
  }
}
