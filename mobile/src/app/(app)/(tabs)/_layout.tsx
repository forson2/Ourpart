import { router, Tabs, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { TabBar } from '@/components/TabBar';
import { palette } from '@/constants/theme';
import { useSession } from '@/lib/session';

/** Tabs that belong to one role. Anyone else who lands on one (an old link, a typed address) goes to their home. */
const ONLY: Record<string, string[]> = { children: ['parent'], goals: ['parent'], requests: ['teacher'], people: ['admin'], library: ['admin'] };

/** The main screens, with the tab bar along the bottom. Lessons, course pages, Settings and the rest open over it. */
export default function TabsLayout() {
  const { user } = useSession();
  const segments = useSegments() as string[];
  const tab = segments[segments.length - 1] ?? '';
  const wrong = !!user && !!ONLY[tab] && !ONLY[tab].includes(user.role);
  useEffect(() => {
    if (wrong) router.replace('/');
  }, [wrong]);
  if (wrong) return null;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.paper } }}>
      {/* the old website's sidebar: its first items as tabs, all of it in Menu */}
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="courses" options={{ title: 'Courses' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      {/* a parent's tabs (the tab bar shows each role its own) */}
      <Tabs.Screen name="children" options={{ title: 'Children' }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals' }} />
      {/* a teacher's */}
      <Tabs.Screen name="requests" options={{ title: 'Requests' }} />
      {/* an admin's (Users; Messages is the help-desk inbox for them) */}
      <Tabs.Screen name="people" options={{ title: 'Users' }} />
      <Tabs.Screen name="library" options={{ title: 'Resources' }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu' }} />
    </Tabs>
  );
}
