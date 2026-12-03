import { ConfirmDialog, PromptDialog } from '@/components/dialogs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { createTemplate, duplicateTemplate } from '@/lib/forms/factory';
import { useFormsStore, useTemplates } from '@/lib/forms/store';
import type { FormKind, FormTemplate } from '@/lib/forms/types';
import { router } from 'expo-router';
import { CopyIcon, EyeIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { FlatList, View } from 'react-native';

const COPY: Record<FormKind, { create: string; placeholder: string; empty: string; intro: string }> = {
  consentimiento: {
    create: 'Crear consentimiento',
    placeholder: 'Ej. Consentimiento micropigmentación',
    empty: 'Aún no hay consentimientos.',
    intro: 'Formularios de consentimiento que firma el cliente antes del servicio.',
  },
  procedimiento: {
    create: 'Crear procedimiento',
    placeholder: 'Ej. Ficha técnica pestañas',
    empty: 'Aún no hay procedimientos.',
    intro: 'Historias clínicas y fichas técnicas de cada servicio.',
  },
};

export function TemplateList({ kind }: { kind: FormKind }) {
  const templates = useTemplates(kind);
  const saveTemplate = useFormsStore((s) => s.saveTemplate);
  const deleteTemplate = useFormsStore((s) => s.deleteTemplate);
  const [creating, setCreating] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<FormTemplate | null>(null);
  const copy = COPY[kind];

  const handleCreate = (name: string) => {
    const template = createTemplate(kind, name);
    saveTemplate(template);
    router.push({ pathname: '/form-editor', params: { id: template.id } });
  };

  return (
    <>
      <FlatList
        data={templates}
        keyExtractor={(t) => t.id}
        contentContainerClassName="gap-4 p-4 pb-10"
        ListHeaderComponent={
          <View className="gap-3">
            <Text className="text-muted-foreground">{copy.intro}</Text>
            <Button onPress={() => setCreating(true)}>
              <Icon as={PlusIcon} className="text-primary-foreground" />
              <Text>{copy.create}</Text>
            </Button>
          </View>
        }
        ListEmptyComponent={<Text className="text-muted-foreground py-8 text-center">{copy.empty}</Text>}
        renderItem={({ item }) => (
          <TemplateCard
            template={item}
            onDuplicate={() => saveTemplate(duplicateTemplate(item))}
            onDelete={() => setToDelete(item)}
          />
        )}
      />
      <PromptDialog
        open={creating}
        onOpenChange={setCreating}
        title={copy.create}
        description="Escribe el nombre. Luego podrás agregar secciones y preguntas."
        placeholder={copy.placeholder}
        onSubmit={handleCreate}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`¿Eliminar "${toDelete?.name}"?`}
        description="Los registros ya llenados con este formulario se conservan."
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => toDelete && deleteTemplate(toDelete.id)}
      />
    </>
  );
}

function TemplateCard({
  template,
  onDuplicate,
  onDelete,
}: {
  template: FormTemplate;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const questionCount = template.sections.reduce((n, s) => n + s.questions.filter((q) => q.type !== 'info').length, 0);

  return (
    <Card className="gap-4 py-5">
      <CardHeader className="px-5">
        <View className="flex-row flex-wrap items-center gap-2">
          <CardTitle className="flex-shrink">{template.name}</CardTitle>
          {template.isDefault ? (
            <Badge variant="secondary">
              <Text>Por defecto</Text>
            </Badge>
          ) : null}
        </View>
        <CardDescription>
          {template.sections.length} {template.sections.length === 1 ? 'sección' : 'secciones'} · {questionCount}{' '}
          {questionCount === 1 ? 'pregunta' : 'preguntas'} · Diseño {template.design === 'pastel' ? 'pastel' : 'clásico'}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5">
        <Button onPress={() => router.push({ pathname: '/fill-form', params: { id: template.id } })}>
          <Text>Llenar formulario</Text>
        </Button>
      </CardContent>
      <CardFooter className="flex-row justify-between px-5">
        <Button
          variant="ghost"
          size="sm"
          onPress={() => router.push({ pathname: '/form-editor', params: { id: template.id } })}>
          <Icon as={PencilIcon} />
          <Text>Editar</Text>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onPress={() => router.push({ pathname: '/document-preview', params: { templateId: template.id } })}>
          <Icon as={EyeIcon} />
          <Text>Ver</Text>
        </Button>
        <Button variant="ghost" size="icon" onPress={onDuplicate} accessibilityLabel="Duplicar">
          <Icon as={CopyIcon} />
        </Button>
        <Button variant="ghost" size="icon" onPress={onDelete} accessibilityLabel="Eliminar">
          <Icon as={Trash2Icon} className="text-destructive" />
        </Button>
      </CardFooter>
    </Card>
  );
}
