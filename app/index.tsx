import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { Stack } from 'expo-router';
import { MoonStarIcon, SunIcon } from 'lucide-react-native';
import { useColorScheme } from 'nativewind';
import * as React from 'react';
import { ScrollView, View } from 'react-native';

const SCREEN_OPTIONS = {
  title: 'DanjoryApp',
  headerTransparent: true,
  headerRight: () => <ThemeToggle />,
};

export default function HomeScreen() {
  const [name, setName] = React.useState('');
  const [greeting, setGreeting] = React.useState<string | null>(null);

  function handleGreet() {
    const trimmed = name.trim();
    setGreeting(trimmed ? `¡Hola, ${trimmed}! 👋` : 'Escribe tu nombre primero.');
  }

  return (
    <>
      <Stack.Screen options={SCREEN_OPTIONS} />
      <ScrollView
        contentContainerClassName="flex-grow items-center justify-center p-4 pt-24"
        keyboardShouldPersistTaps="handled">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Bienvenido a DanjoryApp</CardTitle>
            <CardDescription>
              Expo + TypeScript + React Native Reusables, listo para construir.
            </CardDescription>
          </CardHeader>
          <CardContent className="gap-4">
            <View className="gap-1.5">
              <Label nativeID="name">Tu nombre</Label>
              <Input
                aria-labelledby="name"
                placeholder="Ej. María"
                value={name}
                onChangeText={setName}
                onSubmitEditing={handleGreet}
                returnKeyType="done"
              />
            </View>
            {greeting && (
              <>
                <Separator />
                <Text className="text-center text-lg font-semibold">{greeting}</Text>
              </>
            )}
          </CardContent>
          <CardFooter className="flex-row gap-2">
            <Button className="flex-1" onPress={handleGreet}>
              <Text>Saludar</Text>
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => {
                setName('');
                setGreeting(null);
              }}>
              <Text>Limpiar</Text>
            </Button>
          </CardFooter>
        </Card>
      </ScrollView>
    </>
  );
}

const THEME_ICONS = {
  light: SunIcon,
  dark: MoonStarIcon,
};

function ThemeToggle() {
  const { colorScheme, toggleColorScheme } = useColorScheme();

  return (
    <Button
      onPressIn={toggleColorScheme}
      size="icon"
      variant="ghost"
      className="ios:size-9 rounded-full web:mx-4">
      <Icon as={THEME_ICONS[colorScheme ?? 'light']} className="size-5" />
    </Button>
  );
}
