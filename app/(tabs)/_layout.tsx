import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors } from '@/theme';

const icons = { index: 'home', inbox: 'message-square', leads: 'users', products: 'box', orders: 'shopping-bag' } as const;
const labels = { index: 'Home', inbox: 'Inbox', leads: 'Leads', products: 'Products', orders: 'Orders' } as const;
export default function TabsLayout() {
  return <Tabs screenOptions={({ route }) => ({ headerShown: false, tabBarActiveTintColor: colors.orange, tabBarInactiveTintColor: '#918782', tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginBottom: 3 }, tabBarStyle: { height: 62, paddingTop: 7, borderTopColor: '#EFE8E4', backgroundColor: colors.white }, tabBarIcon: ({ color, size }) => <Feather name={icons[route.name as keyof typeof icons]} color={typeof color === 'number' ? colors.brown : color ?? colors.brown} size={size} /> })}>
    {Object.entries(labels).map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
  </Tabs>;
}
