import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'No encontrado' }} />
      <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text>Esta pantalla no existe.</Text>
        <Link href="/" asChild>
          <Button>
            <Text>Ir al inicio</Text>
          </Button>
        </Link>
      </View>
    </>
  );
}
