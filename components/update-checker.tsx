import * as Updates from 'expo-updates';
import * as React from 'react';
import { Alert, AppState } from 'react-native';

// Looks for a new version published with `eas update` and asks before installing it.
// Runs when the app opens and when it comes back to the foreground (at most every 30 minutes).
// Saved data (clients, documents…) is kept: only the app's code is replaced.

const MIN_INTERVAL_MS = 30 * 60 * 1000;

export function UpdateChecker() {
  const lastCheck = React.useRef(0);
  const busy = React.useRef(false);

  React.useEffect(() => {
    // Only in the installed APK (not in development or Expo Go).
    if (__DEV__ || !Updates.isEnabled) return;

    const check = async () => {
      if (busy.current || Date.now() - lastCheck.current < MIN_INTERVAL_MS) return;
      busy.current = true;
      lastCheck.current = Date.now();
      try {
        const { isAvailable } = await Updates.checkForUpdateAsync();
        if (isAvailable) ask();
      } catch {
        // No internet or server unavailable: try again next time.
      } finally {
        busy.current = false;
      }
    };

    const install = async () => {
      try {
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      } catch {
        Alert.alert('No se pudo actualizar', 'Revisa tu conexión a internet e inténtalo de nuevo más tarde.');
      }
    };

    const ask = () =>
      Alert.alert('Hay una actualización', '¿Deseas actualizar la app ahora? Tus datos se conservan.', [
        { text: 'Más tarde', style: 'cancel' },
        { text: 'Actualizar', onPress: install },
      ]);

    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, []);

  return null;
}
