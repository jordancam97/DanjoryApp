import { Segmented } from '@/components/forms/editor-parts';
import { Button } from '@/components/ui/button';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { DocumentsList } from '@/components/records/documents-list';
import { professionalDetail } from '@/components/professionals/professional-form';
import { useClientSearch, useFormsStore, useProfessionalSearch } from '@/lib/forms/store';
import type { Client, Professional } from '@/lib/forms/types';
import { router } from 'expo-router';
import {
  ChevronRightIcon,
  SearchIcon,
  StethoscopeIcon,
  UserPlusIcon,
  UserRoundIcon,
} from 'lucide-react-native';
import * as React from 'react';
import { FlatList, Pressable, View } from 'react-native';

type Tab = 'clientes' | 'profesionales' | 'documentos' | 'negocio';

export default function RegistrosScreen() {
  const [tab, setTab] = React.useState<Tab>('clientes');
  const [query, setQuery] = React.useState('');

  const header = (
    <View className="gap-3">
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'clientes', label: 'Clientes' },
          { value: 'documentos', label: 'Documentos' },
          { value: 'profesionales', label: 'Profesionales' },
          { value: 'negocio', label: 'Negocio' },
        ]}
        rows={[
          ['clientes', 'documentos'],
          ['profesionales', 'negocio'],
        ]}
      />
      {tab === 'clientes' ? (
        <Button onPress={() => router.push({ pathname: '/client-details', params: { id: 'new' } })}>
          <Icon as={UserPlusIcon} className="text-primary-foreground" />
          <Text>Agregar cliente</Text>
        </Button>
      ) : tab === 'profesionales' ? (
        <Button
          onPress={() => router.push({ pathname: '/professional-details', params: { id: 'new' } })}>
          <Icon as={UserPlusIcon} className="text-primary-foreground" />
          <Text>Agregar profesional</Text>
        </Button>
      ) : null}
      {tab !== 'negocio' ? (
        <View className="flex-row items-center gap-2">
          <Icon as={SearchIcon} className="text-muted-foreground" />
          <Input
            className="flex-1"
            placeholder={
              tab === 'clientes'
                ? 'Buscar cliente por nombre o teléfono'
                : tab === 'profesionales'
                  ? 'Buscar profesional por nombre o profesión'
                  : 'Buscar por cliente o formulario'
            }
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
        </View>
      ) : null}
    </View>
  );

  if (tab === 'negocio') return <BusinessPanel header={header} />;
  if (tab === 'clientes') return <ClientsList query={query} header={header} />;
  if (tab === 'profesionales') return <ProfessionalsList query={query} header={header} />;
  return <DocumentsList query={query} header={header} />;
}

function ClientsList({ query, header }: { query: string; header: React.ReactElement }) {
  const clients = useClientSearch(query);
  const total = useFormsStore((s) => s.clients.length);
  const records = useFormsStore((s) => s.records);
  const countByClient = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) if (r.clientId) map.set(r.clientId, (map.get(r.clientId) ?? 0) + 1);
    return map;
  }, [records]);

  return (
    <FlatList<Client>
      data={clients}
      keyExtractor={(c) => c.id}
      contentContainerClassName="gap-3 p-4 pb-10"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Text className="py-8 text-center text-muted-foreground">
          {total
            ? 'No hay clientes con ese nombre.'
            : 'Agrega tu primer cliente para no volver a escribir sus datos.'}
        </Text>
      }
      renderItem={({ item }) => {
        const count = countByClient.get(item.id) ?? 0;
        return (
          <Pressable
            onPress={() => router.push({ pathname: '/client-details', params: { id: item.id } })}>
            <Card className="py-4">
              <CardHeader className="flex-row items-center gap-3 px-4">
                <Icon as={UserRoundIcon} className="text-muted-foreground" />
                <View className="flex-1 gap-1">
                  <CardTitle>{item.nombre}</CardTitle>
                  <CardDescription>
                    {[item.telefono, `${count} ${count === 1 ? 'documento' : 'documentos'}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </CardDescription>
                </View>
                <Icon as={ChevronRightIcon} className="text-muted-foreground" />
              </CardHeader>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}

function ProfessionalsList({ query, header }: { query: string; header: React.ReactElement }) {
  const professionals = useProfessionalSearch(query);
  const total = useFormsStore((s) => s.professionals.length);

  return (
    <FlatList<Professional>
      data={professionals}
      keyExtractor={(p) => p.id}
      contentContainerClassName="gap-3 p-4 pb-10"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Text className="py-8 text-center text-muted-foreground">
          {total
            ? 'No hay profesionales con ese nombre.'
            : 'Agrega a los profesionales para elegir quién firma cada documento.'}
        </Text>
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/professional-details', params: { id: item.id } })}>
          <Card className="py-4">
            <CardHeader className="flex-row items-center gap-3 px-4">
              <Icon as={StethoscopeIcon} className="text-muted-foreground" />
              <View className="flex-1 gap-1">
                <CardTitle>{item.nombre}</CardTitle>
                <CardDescription>
                  {[professionalDetail(item), item.firma ? 'Firma guardada' : 'Sin firma guardada']
                    .filter(Boolean)
                    .join(' · ')}
                </CardDescription>
              </View>
              <Icon as={ChevronRightIcon} className="text-muted-foreground" />
            </CardHeader>
          </Card>
        </Pressable>
      )}
    />
  );
}

/** Business name, printed in every document where a text says {{Nombre del negocio}}. */
function BusinessPanel({ header }: { header: React.ReactElement }) {
  const negocio = useFormsStore((s) => s.negocio);
  const setNegocio = useFormsStore((s) => s.setNegocio);
  const [draft, setDraft] = React.useState(negocio);
  const changed = draft.trim() !== negocio;

  return (
    <KeyboardAwareScrollView contentContainerClassName="gap-3 p-4 pb-10" keyboardShouldPersistTaps="handled">
      {header}
      <Card className="py-5">
        <CardHeader className="px-4">
          <CardTitle>Nombre del negocio</CardTitle>
          <CardDescription>Aparece en todos los documentos, también en los que ya se llenaron.</CardDescription>
        </CardHeader>
        <CardContent className="gap-3 px-4">
          <Input value={draft} onChangeText={setDraft} placeholder="Escribe el nombre del negocio" />
          {!negocio ? (
            <Text className="text-muted-foreground text-sm">
              Mientras no lo escribas, en los documentos saldrá una línea en blanco.
            </Text>
          ) : null}
          <Button disabled={!changed} onPress={() => setNegocio(draft.trim())}>
            <Text>{changed ? 'Guardar' : 'Guardado'}</Text>
          </Button>
        </CardContent>
      </Card>
    </KeyboardAwareScrollView>
  );
}
