import { useEffect } from 'react';
import type { NotificationResponse } from 'expo-notifications';
import { openNotification } from '../lib/openNotification';
import { loadNotifications, registerForPush } from '../lib/push';

/** While logged in: receive alerts, and open the right screen when one is tapped. */
export function usePush() {
  useEffect(() => {
    let stopped = false;
    let stop = () => {};

    void registerForPush();
    void loadNotifications().then((Notifications) => {
      if (!Notifications || stopped) return;
      Notifications.setNotificationHandler({
        // also show alerts that arrive while the app is open
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      const open = (response: NotificationResponse) => {
        Notifications.clearLastNotificationResponse();
        openNotification(response.notification.request.content.data as unknown as Parameters<typeof openNotification>[0]);
      };
      // the tap that started the app happened before we could listen
      const first = Notifications.getLastNotificationResponse();
      if (first) open(first);
      const subscription = Notifications.addNotificationResponseReceivedListener(open);
      stop = () => subscription.remove();
    });

    return () => {
      stopped = true;
      stop();
    };
  }, []);
}
