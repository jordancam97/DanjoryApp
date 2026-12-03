import '@/global.css';

import { AnimatedSplash } from '@/components/animated-splash';
import { UpdateChecker } from '@/components/update-checker';
import { useFormsStore } from '@/lib/forms/store';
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

const waitForFormsStore = () =>
  new Promise<void>((resolve) => {
    if (useFormsStore.persist.hasHydrated()) return resolve();
    const unsubscribe = useFormsStore.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const [appReady, setAppReady] = React.useState(false);
  const [showSplash, setShowSplash] = React.useState(true);

  React.useEffect(() => {
    async function prepare() {
      try {
        await Promise.all([
          wait(MIN_SPLASH_MS),
          // Saved forms and records (local storage).
          waitForFormsStore(),
          // Add more startup work here, e.g. restoring the Supabase session or loading fonts.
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
      <Stack screenOptions={{ headerBackTitle: 'Atrás' }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="tabs" options={{ headerShown: false }} />
        <Stack.Screen name="form-editor" options={{ title: 'Editar formulario' }} />
        <Stack.Screen name="fill-form" options={{ title: 'Llenar formulario' }} />
        <Stack.Screen name="document-preview" options={{ title: 'Documento' }} />
        <Stack.Screen name="client-details" options={{ title: 'Cliente' }} />
        <Stack.Screen name="professional-details" options={{ title: 'Profesional' }} />
      </Stack>
      <PortalHost />
      {/* Asks to install new versions published with `eas update`, once the splash is gone. */}
      {!showSplash && <UpdateChecker />}
      {showSplash && <AnimatedSplash isReady={appReady} onFinish={() => setShowSplash(false)} />}
    </ThemeProvider>
  );
}
