import { ClientForm } from '@/components/clients/client-form';
import { ConfirmDialog } from '@/components/dialogs';
import { SelectField } from '@/components/forms/select-field';
import { DocumentsList } from '@/components/records/documents-list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { createId } from '@/lib/forms/factory';
import { pickPersonal, useClient, useFormsStore } from '@/lib/forms/store';
import { EMPTY_PERSONAL, idDocumentLabel, type Client, type PersonalData } from '@/lib/forms/types';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { FilePlusIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';

export default function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const client = useClient(isNew ? undefined : id);
  const saveClient = useFormsStore((s) => s.saveClient);
  const deleteClient = useFormsStore((s) => s.deleteClient);

  const [draft, setDraft] = React.useState<PersonalData>(client ? pickPersonal(client) : EMPTY_PERSONAL);
  const [nameError, setNameError] = React.useState(false);
  const [editing, setEditing] = React.useState(isNew);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const save = () => {
    if (!draft.nombre.trim()) {
      setNameError(true);
      return;
    }
    const now = Date.now();
    const next: Client = client
      ? { ...client, ...draft, nombre: draft.nombre.trim() }
      : { ...draft, nombre: draft.nombre.trim(), id: createId(), createdAt: now, updatedAt: now };
    saveClient(next);
    if (isNew) router.replace({ pathname: '/client-details', params: { id: next.id } });
    else setEditing(false);
  };

  const form = (
    <Card className="py-5">
      <CardHeader className="px-4">
        <CardTitle>{isNew ? 'Datos del cliente' : 'Editar datos'}</CardTitle>
        <CardDescription>Se agregan solos a cada consentimiento o procedimiento.</CardDescription>
      </CardHeader>
      <CardContent className="gap-4 px-4">
        <ClientForm value={draft} onChange={setDraft} nameError={nameError} />
        <View className="flex-row gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onPress={() => {
              if (isNew) router.back();
              else {
                setDraft(client ? pickPersonal(client) : EMPTY_PERSONAL);
                setEditing(false);
              }
            }}>
            <Text>Cancelar</Text>
          </Button>
          <Button className="flex-1" onPress={save}>
            <Text>Guardar</Text>
          </Button>
        </View>
      </CardContent>
    </Card>
  );

  if (isNew) {
    return (
      <>
        <Stack.Screen options={{ title: 'Nuevo cliente' }} />
        <KeyboardAwareScrollView contentContainerClassName="p-4 pb-16">
          {form}
        </KeyboardAwareScrollView>
      </>
    );
  }

  if (!client) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text>Este cliente no existe.</Text>
      </View>
    );
  }

  const header = (
    <View className="gap-4">
      <ClientSummary client={client} onEdit={() => setEditing(true)} />
      <NewDocument clientId={client.id} />
      <Text className="mt-2 text-lg font-semibold">Documentos</Text>
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: client.nombre,
          headerRight: () => (
            <Button variant="ghost" size="icon" onPress={() => setConfirmDelete(true)} accessibilityLabel="Eliminar cliente">
              <Icon as={Trash2Icon} className="text-destructive" />
            </Button>
          ),
        }}
      />
      {editing ? (
        // While editing, only the form is shown, so it can scroll above the keyboard.
        <KeyboardAwareScrollView contentContainerClassName="p-4 pb-16">{form}</KeyboardAwareScrollView>
      ) : (
        <DocumentsList query="" clientId={client.id} header={header} />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`¿Eliminar a ${client.nombre}?`}
        description="Sus documentos ya llenados se conservan en Registros."
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => {
          deleteClient(client.id);
          router.back();
        }}
      />
    </>
  );
}

function ClientSummary({ client, onEdit }: { client: Client; onEdit: () => void }) {
  const rows: [string, string][] = [
    ['Edad', client.edad],
    ['Sexo', client.sexo],
    ['Dirección', client.direccion],
    ['Teléfono', client.telefono],
    ['Correo', client.correo],
    ['Acudiente', [client.acudiente, client.telefonoAcudiente].filter(Boolean).join(' · ')],
    [idDocumentLabel(client), [client.cedula, client.expedicion ? `de ${client.expedicion}` : ''].filter(Boolean).join(' ')],
  ];
  return (
    <Card className="py-5">
      <CardHeader className="flex-row items-start px-4">
        <View className="flex-1 gap-1">
          <CardTitle className="text-xl">{client.nombre}</CardTitle>
          <CardDescription>Datos personales</CardDescription>
        </View>
        <Button variant="outline" size="sm" onPress={onEdit}>
          <Text>Editar</Text>
        </Button>
      </CardHeader>
      <CardContent className="gap-2 px-4">
        {rows.map(([label, value]) => (
          <View key={label} className="flex-row gap-2">
            <Text className="text-muted-foreground w-24">{label}</Text>
            <Text className="flex-1">{value || '—'}</Text>
          </View>
        ))}
      </CardContent>
    </Card>
  );
}

/** Pick any consent/procedure form and fill it for this client. */
function NewDocument({ clientId }: { clientId: string }) {
  const templates = useFormsStore((s) => s.templates);
  const [templateId, setTemplateId] = React.useState<string>();
  const options = React.useMemo(
    () =>
      [...templates]
        .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'es'))
        .map((t) => ({ value: t.id, label: `${t.kind === 'consentimiento' ? 'Consentimiento' : 'Procedimiento'} · ${t.name}` })),
    [templates]
  );

  return (
    <Card className="py-5">
      <CardHeader className="px-4">
        <CardTitle>Nuevo documento</CardTitle>
        <CardDescription>Elige un consentimiento o procedimiento para este cliente.</CardDescription>
      </CardHeader>
      <CardContent className="gap-3 px-4">
        <SelectField value={templateId} options={options} onChange={setTemplateId} placeholder="Seleccionar formulario" />
        <Button
          disabled={!templateId}
          onPress={() => templateId && router.push({ pathname: '/fill-form', params: { id: templateId, clientId } })}>
          <Icon as={FilePlusIcon} className="text-primary-foreground" />
          <Text>Llenar formulario</Text>
        </Button>
      </CardContent>
    </Card>
  );
}
