import { Redirect } from 'expo-router';

/** App start: opens the tabs (Consentimientos). */
export default function StartScreen() {
  return <Redirect href="/tabs" />;
}
