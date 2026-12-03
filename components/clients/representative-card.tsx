import { ClientEditCard } from '@/components/clients/client-edit-card';
import { ClientPicker } from '@/components/clients/client-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useClient } from '@/lib/forms/store';
import type { Client, PersonalData } from '@/lib/forms/types';
import { PencilIcon, ShieldCheckIcon, TriangleAlertIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/** Legal representative of a minor: chosen from the clients (or created as a new client). */
export function RepresentativeCard({
  representative,
  representativeId,
  minorId,
  onSelect,
  onClear,
}: {
  representative: PersonalData | undefined;
  /** Client id of the representative, to edit their data. Undefined for an old copy. */
  representativeId?: string;
  /** The minor's client id, hidden from the list. */
  minorId?: string;
  onSelect: (client: Client) => void;
  onClear: () => void;
}) {
  const representativeClient = useClient(representativeId);
  const [editing, setEditing] = React.useState(false);

  if (!representative) {
    return (
      <ClientPicker
        title="Representante legal"
        description="El cliente es menor de edad. Elige quién lo autoriza: su nombre y cédula van en el consentimiento."
        newTitle="Nuevo representante"
        excludeId={minorId}
        onSelect={onSelect}
      />
    );
  }

  if (editing && representativeClient) {
    return <ClientEditCard client={representativeClient} title="Editar representante legal" onDone={() => setEditing(false)} />;
  }

  const missingId = !representative.cedula?.trim() || !representative.expedicion?.trim();

  return (
    <Card className="py-4">
      <CardHeader className="px-4">
        <CardTitle>Representante legal</CardTitle>
        <CardDescription>El cliente es menor de edad.</CardDescription>
      </CardHeader>
      <CardContent className="gap-3 px-4">
        <View className="flex-row items-center gap-3">
          <Icon as={ShieldCheckIcon} className="text-muted-foreground" />
          <View className="flex-1">
            <Text className="font-semibold">{representative.nombre}</Text>
            <Text className="text-muted-foreground text-sm">
              {representative.cedula?.trim()
                ? `C.C. ${representative.cedula.trim()}${representative.expedicion?.trim() ? ` de ${representative.expedicion.trim()}` : ''}`
                : 'Sin cédula'}
            </Text>
          </View>
          {representativeClient ? (
            <Button
              variant="outline"
              size="icon"
              onPress={() => setEditing(true)}
              accessibilityLabel="Editar datos del representante">
              <Icon as={PencilIcon} />
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onPress={onClear}>
            <Text>Cambiar</Text>
          </Button>
        </View>
        {missingId ? (
          <View className="flex-row items-center gap-2">
            <Icon as={TriangleAlertIcon} className="text-destructive size-4" />
            <Text className="text-destructive flex-1 text-sm">
              Falta la cédula o el lugar de expedición; en el documento saldrá una línea en blanco.
            </Text>
            {representativeClient ? (
              <Button variant="ghost" size="sm" onPress={() => setEditing(true)}>
                <Text>Completar</Text>
              </Button>
            ) : null}
          </View>
        ) : null}
      </CardContent>
    </Card>
  );
}
