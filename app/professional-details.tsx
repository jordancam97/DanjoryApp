import { ConfirmDialog } from '@/components/dialogs';
import { ProfessionalForm } from '@/components/professionals/professional-form';
import { SignatureField } from '@/components/signature/signature-pad';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { createId } from '@/lib/forms/factory';
import { useFormsStore, useProfessional } from '@/lib/forms/store';
import { EMPTY_PROFESSIONAL, type Professional, type ProfessionalData, type Signature } from '@/lib/forms/types';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';

const pickData = (p: ProfessionalData): ProfessionalData => ({
  nombre: p.nombre,
  profesion: p.profesion,
  registro: p.registro,
  telefono: p.telefono,
  correo: p.correo,
});

export default function ProfessionalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const professional = useProfessional(isNew ? undefined : id);
  const saveProfessional = useFormsStore((s) => s.saveProfessional);
  const deleteProfessional = useFormsStore((s) => s.deleteProfessional);

  const [draft, setDraft] = React.useState<ProfessionalData>(professional ? pickData(professional) : EMPTY_PROFESSIONAL);
  const [firma, setFirma] = React.useState<Signature | undefined>(professional?.firma);
  const [nameError, setNameError] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  if (!isNew && !professional) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text>Este profesional no existe.</Text>
      </View>
    );
  }

  const save = () => {
    if (!draft.nombre.trim()) {
      setNameError(true);
      return;
    }
    const now = Date.now();
    const data = { ...draft, nombre: draft.nombre.trim() };
    const next: Professional = professional
      ? { ...professional, ...data, firma }
      : { ...data, firma, id: createId(), createdAt: now, updatedAt: now };
    saveProfessional(next);
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew ? 'Nuevo profesional' : professional!.nombre,
          headerRight: professional
            ? () => (
                <Button variant="ghost" size="icon" onPress={() => setConfirmDelete(true)} accessibilityLabel="Eliminar profesional">
                  <Icon as={Trash2Icon} className="text-destructive" />
                </Button>
              )
            : undefined,
        }}
      />
      <KeyboardAwareScrollView contentContainerClassName="gap-4 p-4 pb-16">
        <Card className="py-5">
          <CardHeader className="px-4">
            <CardTitle>Datos del profesional</CardTitle>
            <CardDescription>Su nombre y profesión se imprimen bajo su firma en los documentos.</CardDescription>
          </CardHeader>
          <CardContent className="px-4">
            <ProfessionalForm
              value={draft}
              onChange={(v) => {
                setDraft(v);
                if (nameError && v.nombre.trim()) setNameError(false);
              }}
              nameError={nameError}
            />
          </CardContent>
        </Card>

        <Card className="py-5">
          <CardHeader className="px-4">
            <CardTitle>Firma</CardTitle>
            <CardDescription>
              Opcional. Si la guardas, se pone sola en los documentos que firme este profesional.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4">
            <SignatureField
              value={firma}
              onChange={setFirma}
              title="Firma del profesional"
              subtitle={draft.nombre.trim() || undefined}
              signLabel="Guardar firma"
            />
          </CardContent>
        </Card>

        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={() => router.back()}>
            <Text>Cancelar</Text>
          </Button>
          <Button className="flex-1" onPress={save}>
            <Text>Guardar</Text>
          </Button>
        </View>
      </KeyboardAwareScrollView>
      {professional ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`¿Eliminar a ${professional.nombre}?`}
          description="Los documentos que ya firmó conservan su nombre y firma."
          confirmLabel="Eliminar"
          destructive
          onConfirm={() => {
            deleteProfessional(professional.id);
            router.back();
          }}
        />
      ) : null}
    </>
  );
}
