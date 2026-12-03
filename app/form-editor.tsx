import { ConfirmDialog } from '@/components/dialogs';
import { ListEditor, MoveButtons, QuestionEditor, Segmented, SwitchRow } from '@/components/forms/editor-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { createId, createQuestion, createSection } from '@/lib/forms/factory';
import { useFormsStore, useTemplate } from '@/lib/forms/store';
import type { FormDesign, FormTemplate, Question, Section } from '@/lib/forms/types';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { EyeIcon, PlusIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';

const move = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
};

export default function EditTemplateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const stored = useTemplate(id);
  const saveTemplate = useFormsStore((s) => s.saveTemplate);
  const [draft, setDraft] = React.useState<FormTemplate | undefined>(stored);
  const [sectionToDelete, setSectionToDelete] = React.useState<Section | null>(null);

  // Autosave (like Google Forms): debounce changes, and flush when leaving.
  const latest = React.useRef(draft);
  const dirty = React.useRef(false);
  React.useEffect(() => {
    latest.current = draft;
    if (!draft || !dirty.current) return;
    const t = setTimeout(() => {
      saveTemplate(draft);
      dirty.current = false;
    }, 500);
    return () => clearTimeout(t);
  }, [draft, saveTemplate]);
  React.useEffect(
    () => () => {
      if (dirty.current && latest.current) saveTemplate(latest.current);
    },
    [saveTemplate]
  );

  if (!draft) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text>Este formulario no existe.</Text>
      </View>
    );
  }

  const update = (patch: Partial<FormTemplate>) => {
    dirty.current = true;
    setDraft((d) => (d ? { ...d, ...patch } : d));
  };
  const setSections = (fn: (sections: Section[]) => Section[]) => {
    dirty.current = true;
    setDraft((d) => (d ? { ...d, sections: fn(d.sections) } : d));
  };
  const updateSection = (sectionId: string, fn: (s: Section) => Section) =>
    setSections((list) => list.map((s) => (s.id === sectionId ? fn(s) : s)));
  const setQuestions = (sectionId: string, fn: (qs: Question[]) => Question[]) =>
    updateSection(sectionId, (s) => ({ ...s, questions: fn(s.questions) }));

  return (
    <>
      <Stack.Screen
        options={{
          title: draft.name || 'Editar formulario',
          headerRight: () => (
            <Button
              variant="ghost"
              size="sm"
              onPress={() => {
                saveTemplate(draft);
                dirty.current = false;
                router.push({ pathname: '/document-preview', params: { templateId: draft.id } });
              }}>
              <Icon as={EyeIcon} />
              <Text>Vista previa</Text>
            </Button>
          ),
        }}
      />
      <KeyboardAwareScrollView contentContainerClassName="gap-4 p-4 pb-16">
        <Card className="border-primary/40 gap-4 border-t-4 py-5">
          <CardContent className="gap-4 px-4">
            <View className="gap-1.5">
              <Label>Nombre</Label>
              <Input value={draft.name} onChangeText={(name) => update({ name })} placeholder="Nombre del formulario" />
            </View>
            <View className="gap-1.5">
              <Label>Encabezado del documento</Label>
              <Input
                value={draft.heading ?? ''}
                onChangeText={(heading) => update({ heading })}
                placeholder="Ej. Ficha técnica"
              />
            </View>
            <View className="gap-1.5">
              <Label>Diseño del documento</Label>
              <Segmented<FormDesign>
                value={draft.design}
                onChange={(design) => update({ design })}
                options={[
                  { value: 'pastel', label: 'Pastel' },
                  { value: 'clasico', label: 'Clásico' },
                ]}
              />
            </View>
            <SwitchRow
              label="Datos personales"
              hint="Datos del cliente seleccionado: nombre, edad, sexo, dirección, teléfono, correo y acudiente."
              checked={draft.includePersonalData}
              onChange={(includePersonalData) => update({ includePersonalData })}
            />
            {draft.kind === 'procedimiento' ? (
              <SwitchRow
                label="Control de citas"
                hint="Agrega una página con la tabla de fecha, terapia y firmas."
                checked={(draft.appointmentRows ?? 0) > 0}
                onChange={(on) => update({ appointmentRows: on ? 10 : 0 })}
              />
            ) : null}
            <View className="gap-1.5">
              <Label>Firmas al final del documento</Label>
              <ListEditor
                items={draft.signatures}
                onChange={(signatures) => update({ signatures })}
                addLabel="Agregar firma"
                placeholder={(i) => (i === 0 ? 'Firma paciente' : i === 1 ? 'Firma profesional' : `Firma ${i + 1}`)}
              />
            </View>
          </CardContent>
        </Card>

        {draft.sections.map((section, sIndex) => (
          <Card key={section.id} className="gap-3 py-4">
            <CardHeader className="flex-row items-center gap-1 px-4">
              <CardTitle className="text-muted-foreground flex-1 text-sm">
                Sección {sIndex + 1} de {draft.sections.length}
              </CardTitle>
              <MoveButtons
                onUp={() => setSections((l) => move(l, sIndex, sIndex - 1))}
                onDown={() => setSections((l) => move(l, sIndex, sIndex + 1))}
                disableUp={sIndex === 0}
                disableDown={sIndex === draft.sections.length - 1}
              />
              <Button
                variant="ghost"
                size="icon"
                accessibilityLabel="Eliminar sección"
                onPress={() =>
                  section.questions.length
                    ? setSectionToDelete(section)
                    : setSections((l) => l.filter((s) => s.id !== section.id))
                }>
                <Icon as={Trash2Icon} className="text-destructive" />
              </Button>
            </CardHeader>
            <CardContent className="gap-3 px-4">
              <Input
                className="text-lg font-semibold"
                value={section.title}
                placeholder="Título de la sección (ej. Información de salud)"
                onChangeText={(title) => updateSection(section.id, (s) => ({ ...s, title }))}
              />
              <Input
                value={section.description ?? ''}
                placeholder="Descripción (opcional)"
                onChangeText={(description) => updateSection(section.id, (s) => ({ ...s, description }))}
              />
              <SwitchRow
                label="Ocultar en el documento"
                hint="Se pregunta al llenar, pero la sección no sale en el documento. Sus respuestas se pueden usar en un texto con {{título de la pregunta}}."
                checked={!!section.hideInDocument}
                onChange={(hideInDocument) => updateSection(section.id, (s) => ({ ...s, hideInDocument }))}
              />
              {section.questions.map((question, qIndex) => (
                <QuestionEditor
                  key={question.id}
                  question={question}
                  isFirst={qIndex === 0}
                  isLast={qIndex === section.questions.length - 1}
                  onChange={(q) => setQuestions(section.id, (qs) => qs.map((x) => (x.id === q.id ? q : x)))}
                  onDuplicate={() =>
                    setQuestions(section.id, (qs) => {
                      const copy = [...qs];
                      copy.splice(qIndex + 1, 0, { ...question, id: createId() });
                      return copy;
                    })
                  }
                  onDelete={() => setQuestions(section.id, (qs) => qs.filter((x) => x.id !== question.id))}
                  onMoveUp={() => setQuestions(section.id, (qs) => move(qs, qIndex, qIndex - 1))}
                  onMoveDown={() => setQuestions(section.id, (qs) => move(qs, qIndex, qIndex + 1))}
                />
              ))}
              <Button
                variant="outline"
                onPress={() => setQuestions(section.id, (qs) => [...qs, createQuestion('short', '')])}>
                <Icon as={PlusIcon} />
                <Text>Agregar pregunta</Text>
              </Button>
            </CardContent>
          </Card>
        ))}

        <Button
          variant="secondary"
          onPress={() => setSections((l) => [...l, createSection(`Sección ${l.length + 1}`)])}>
          <Icon as={PlusIcon} />
          <Text>Agregar sección</Text>
        </Button>
      </KeyboardAwareScrollView>
      <ConfirmDialog
        open={!!sectionToDelete}
        onOpenChange={(open) => !open && setSectionToDelete(null)}
        title={`¿Eliminar la sección "${sectionToDelete?.title}"?`}
        description="También se eliminarán sus preguntas."
        confirmLabel="Eliminar"
        destructive
        onConfirm={() => sectionToDelete && setSections((l) => l.filter((s) => s.id !== sectionToDelete.id))}
      />
    </>
  );
}
