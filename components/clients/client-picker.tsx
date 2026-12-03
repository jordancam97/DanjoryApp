import { ClientEditCard } from '@/components/clients/client-edit-card';
import { ClientForm } from '@/components/clients/client-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { createId } from '@/lib/forms/factory';
import { useClientSearch, useFormsStore } from '@/lib/forms/store';
import { EMPTY_PERSONAL, type Client, type PersonalData } from '@/lib/forms/types';
import { ChevronRightIcon, PencilIcon, SearchIcon, UserPlusIcon, UserRoundIcon } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

/** Search-and-select list of clients, with an inline "Nuevo cliente" form. */
export function ClientPicker({
  onSelect,
  title = 'Selecciona el cliente',
  description = 'Sus datos personales se agregan solos al documento.',
  newTitle = 'Nuevo cliente',
  excludeId,
}: {
  onSelect: (client: Client) => void;
  title?: string;
  description?: string;
  newTitle?: string;
  /** Hides this client from the list (e.g. a minor can't be their own representative). */
  excludeId?: string;
}) {
  const [query, setQuery] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [editing, setEditing] = React.useState<Client | undefined>();
  const [draft, setDraft] = React.useState<PersonalData>(EMPTY_PERSONAL);
  const [nameError, setNameError] = React.useState(false);
  const allResults = useClientSearch(query);
  const results = React.useMemo(() => allResults.filter((c) => c.id !== excludeId), [allResults, excludeId]);
  const total = useFormsStore((s) => s.clients.length);
  const saveClient = useFormsStore((s) => s.saveClient);

  const startCreating = () => {
    // Pre-fill the name with what was typed in the search box.
    setDraft({ ...EMPTY_PERSONAL, nombre: query.trim() });
    setNameError(false);
    setCreating(true);
  };

  const create = () => {
    if (!draft.nombre.trim()) {
      setNameError(true);
      return;
    }
    const now = Date.now();
    const client: Client = { ...draft, nombre: draft.nombre.trim(), id: createId(), createdAt: now, updatedAt: now };
    saveClient(client);
    onSelect(client);
  };

  if (editing) {
    // Editing doesn't select the client: they go back to the list and choose.
    return <ClientEditCard client={editing} onDone={() => setEditing(undefined)} />;
  }

  if (creating) {
    return (
      <Card className="py-5">
        <CardHeader className="px-4">
          <CardTitle>{newTitle}</CardTitle>
          <CardDescription>Se guarda en Registros para usarlo en otros formularios.</CardDescription>
        </CardHeader>
        <CardContent className="gap-4 px-4">
          <ClientForm value={draft} onChange={setDraft} nameError={nameError} />
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={() => setCreating(false)}>
              <Text>Cancelar</Text>
            </Button>
            <Button className="flex-1" onPress={create}>
              <Text>Guardar</Text>
            </Button>
          </View>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="py-5">
      <CardHeader className="px-4">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="gap-3 px-4">
        <View className="flex-row items-center gap-2">
          <Icon as={SearchIcon} className="text-muted-foreground" />
          <Input
            className="flex-1"
            placeholder="Buscar por nombre o teléfono"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
        </View>
        <Button variant="outline" onPress={startCreating}>
          <Icon as={UserPlusIcon} />
          <Text>Nuevo cliente</Text>
        </Button>
        {results.length === 0 ? (
          <Text className="text-muted-foreground py-4 text-center">
            {total ? 'No hay clientes con ese nombre.' : 'Aún no hay clientes. Agrega el primero.'}
          </Text>
        ) : (
          <View className="border-border overflow-hidden rounded-md border">
            {results.slice(0, 50).map((c, i) => (
              <View key={c.id} className={`flex-row items-center ${i > 0 ? 'border-border border-t' : ''}`}>
                <Pressable onPress={() => onSelect(c)} className="active:bg-accent flex-1 flex-row items-center gap-3 py-3 pl-3">
                  <Icon as={UserRoundIcon} className="text-muted-foreground" />
                  <View className="flex-1">
                    <Text className="font-medium">{c.nombre}</Text>
                    {c.telefono || c.edad ? (
                      <Text className="text-muted-foreground text-sm">
                        {[c.telefono, c.edad ? `${c.edad} años` : ''].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                <Button variant="ghost" size="icon" onPress={() => setEditing(c)} accessibilityLabel={`Editar a ${c.nombre}`}>
                  <Icon as={PencilIcon} className="text-muted-foreground" />
                </Button>
                <Pressable onPress={() => onSelect(c)} className="active:bg-accent self-stretch justify-center pr-3 pl-1">
                  <Icon as={ChevronRightIcon} className="text-muted-foreground" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        {results.length > 50 ? (
          <Text className="text-muted-foreground text-center text-xs">Mostrando 50 de {results.length}. Escribe para filtrar.</Text>
        ) : null}
      </CardContent>
    </Card>
  );
}
