import { ThemeToggle } from '@/components/theme-toggle';
import { Icon } from '@/components/ui/icon';
import { Tabs } from 'expo-router';
import { ClipboardListIcon, FileSignatureIcon, FolderOpenIcon, type LucideIcon } from 'lucide-react-native';

const tabIcon =
  (icon: LucideIcon) =>
  ({ color, size }: { color: unknown; size: number }) => <Icon as={icon} color={color as string} size={size} />;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <ThemeToggle /> }}>
      <Tabs.Screen name="records" options={{ title: 'Registros', tabBarIcon: tabIcon(FolderOpenIcon) }} />
      <Tabs.Screen name="index" options={{ title: 'Consentimientos', tabBarIcon: tabIcon(FileSignatureIcon) }} />
      <Tabs.Screen
        name="procedures"
        options={{ title: 'Procedimientos', tabBarIcon: tabIcon(ClipboardListIcon) }}
      />
    </Tabs>
  );
}
