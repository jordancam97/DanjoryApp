import '@/global.css';

import { AnimatedSplash } from '@/components/animated-splash';
import { NAV_THEME } from '@/lib/theme';
import { ThemeProvider } from 'expo-router/react-navigation';
import { PortalHost } from '@rn-primitives/portal';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import * as React from 'react';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

// Keep the native splash visible until the animated splash is on screen.
SplashScreen.preventAutoHideAsync();

// Minimum time the animated splash stays visible, so the animation can be seen.
const MIN_SPLASH_MS = 2200;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const [appReady, setAppReady] = React.useState(false);
  const [showSplash, setShowSplash] = React.useState(true);

  React.useEffect(() => {
    async function prepare() {
      try {
        await Promise.all([
          wait(MIN_SPLASH_MS),
          // Add app startup work here, e.g. restoring the Supabase session or loading fonts.
        ]);
      } catch (error) {
        console.warn(error);
      } finally {
        setAppReady(true);
      }
    }
    prepare();
  }, []);

  return (
    <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
      <StatusBar style={showSplash || colorScheme !== 'dark' ? 'dark' : 'light'} />
      <Stack />
      <PortalHost />
      {showSplash && <AnimatedSplash isReady={appReady} onFinish={() => setShowSplash(false)} />}
    </ThemeProvider>
  );
}
