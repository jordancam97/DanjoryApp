import { ClientForm } from '@/components/clients/client-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { pickPersonal, useFormsStore } from '@/lib/forms/store';
import type { Client, PersonalData } from '@/lib/forms/types';
import * as React from 'react';
import { View } from 'react-native';

/** Edits a saved client in place (same data as in Registros), without leaving the current screen. */
export function ClientEditCard({
  client,
  title = 'Editar cliente',
  onDone,
}: {
  client: Client;
  title?: string;
  /** Called after saving (with the updated client) or cancelling (undefined). */
  onDone: (saved?: Client) => void;
}) {
  const saveClient = useFormsStore((s) => s.saveClient);
  const [draft, setDraft] = React.useState<PersonalData>(() => pickPersonal(client));
  const [nameError, setNameError] = React.useState(false);

  const save = () => {
    if (!draft.nombre.trim()) {
      setNameError(true);
      return;
    }
    const next: Client = { ...client, ...draft, nombre: draft.nombre.trim() };
    saveClient(next);
    onDone(next);
  };

  return (
    <Card className="py-5">
      <CardHeader className="px-4">
        <CardTitle>{title}</CardTitle>
        <CardDescription>Los cambios también se guardan en Registros.</CardDescription>
      </CardHeader>
      <CardContent className="gap-4 px-4">
        <ClientForm value={draft} onChange={setDraft} nameError={nameError} />
        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={() => onDone()}>
            <Text>Cancelar</Text>
          </Button>
          <Button className="flex-1" onPress={save}>
            <Text>Guardar</Text>
          </Button>
        </View>
      </CardContent>
    </Card>
  );
}
