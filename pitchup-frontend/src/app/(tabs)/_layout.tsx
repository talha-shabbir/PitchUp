import { Tabs } from 'expo-router';
import { CalendarDays, House, Trophy, UserRound, Users } from 'lucide-react-native';
import { usePush } from '../../data/usePush';
import { useWaitingChallenges } from '../../data/waitingChallenges';
import { colors, fonts } from '../../theme';

export default function TabsLayout() {
  usePush();
  const waiting = useWaitingChallenges();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.screenBg },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: 'Home', tabBarIcon: ({ color, size }) => <House color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: 'Matches',
          tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size - 2} />,
          tabBarBadge: waiting > 0 ? waiting : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.error, color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 11 },
        }}
      />
      <Tabs.Screen
        name="rankings"
        options={{ title: 'Rankings', tabBarIcon: ({ color, size }) => <Trophy color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="team"
        options={{ title: 'Team', tabBarIcon: ({ color, size }) => <Users color={color} size={size - 2} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <UserRound color={color} size={size - 2} /> }}
      />
    </Tabs>
  );
}
