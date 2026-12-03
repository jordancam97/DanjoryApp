import { ConfirmDialog } from '@/components/dialogs';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatTimestamp } from '@/lib/document/html';
import { normalize, useFormsStore } from '@/lib/forms/store';
import type { FormRecord } from '@/lib/forms/types';
import { router } from 'expo-router';
import { ChevronRightIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { FlatList, Pressable, View } from 'react-native';

export function DocumentsList({
  query,
  header,
  clientId,
}: {
  query: string;
  header?: React.ReactElement;
  clientId?: string;
}) {
  const records = useFormsStore((s) => s.records);
  const deleteRecord = useFormsStore((s) => s.deleteRecord);
  const [toDelete, setToDelete] = React.useState<FormRecord | null>(null);

  const filtered = React.useMemo(() => {
    const q = normalize(query.trim());
    return records
      .filter((r) => !clientId || r.clientId === clientId)
      .filter((r) => !q || normalize(recordTitle(r)).includes(q) || normalize(r.template.name).includes(q))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [records, query, clientId]);

  return (
    <>
      <FlatList
        data={filtered}
        keyExtractor={(r) => r.id}
        contentContainerClassName="gap-3 p-4 pb-10"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text className="text-muted-foreground py-8 text-center">
            {records.length ? 'No hay documentos.' : 'Todavía no has llenado ningún formulario.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push({ pathname: '/document-preview', params: { recordId: item.id } })}>
            <Card className="py-4">
              <CardHeader className="flex-row items-center gap-2 px-4">
                <View className="flex-1 gap-1">
                  <CardTitle>{clientId ? item.template.name : recordTitle(item)}</CardTitle>
                  <CardDescription>
                    {clientId ? '' : `${item.template.name} · `}
                    {formatTimestamp(item.createdAt)}
                  </CardDescription>
                </View>
                <Button variant="ghost" size="icon" onPress={() => setToDelete(item)} accessibilityLabel="Eliminar">
                  <Icon as={Trash2Icon} className="text-destructive" />
                </Button>
                <Icon as={ChevronRightIcon} className="text-muted-foreground" />
              </CardHeader>
            </Card>
          </Pressable>
        )}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="¿Eliminar este documento?"
        description={toDelete ? `${recordTitle(toDelete)} · ${toDelete.template.name}. Esta acción no se puede deshacer.` : undefined}
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => toDelete && deleteRecord(toDelete.id)}
      />
    </>
  );
}

function recordTitle(r: FormRecord) {
  return r.personal?.nombre?.trim() || 'Sin cliente';
}
