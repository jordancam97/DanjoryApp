import { ClientEditCard } from '@/components/clients/client-edit-card';
import { ClientPicker } from '@/components/clients/client-picker';
import { RepresentativeCard } from '@/components/clients/representative-card';
import { isAnswered, QuestionField } from '@/components/forms/question-field';
import { professionalDetail } from '@/components/professionals/professional-form';
import { SignaturesCard } from '@/components/signature/signatures-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { formatDate, formatTimestamp } from '@/lib/document/html';
import { createId } from '@/lib/forms/factory';
import { pickPersonal, useClient, useFormsStore, useRecord, useTemplate } from '@/lib/forms/store';
import {
  DATE_PLACEHOLDER,
  OTHER_PREFIX,
  PERSONAL_FIELDS,
  applyBusinessName,
  applyGenderWords,
  applyMinorBlocks,
  isMinor,
  isProfessionalQuestion,
  representativePlaceholders,
  usesRepresentative,
  signerRole,
  type Question,
  type Answer,
  type FormRecord,
  type SignatureSlot,
} from '@/lib/forms/types';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarIcon, PencilIcon, UserRoundIcon } from 'lucide-react-native';
import * as React from 'react';
import { Alert, View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';

export default function FillFormScreen() {
  // id = template id. recordId = edit an existing record. clientId = client chosen beforehand.
  const params = useLocalSearchParams<{ id: string; recordId?: string; clientId?: string }>();
  const existing = useRecord(params.recordId);
  const storedTemplate = useTemplate(params.id);
  const template = existing?.template ?? storedTemplate;
  const saveRecord = useFormsStore((s) => s.saveRecord);
  const professionals = useFormsStore((s) => s.professionals);
  const negocio = useFormsStore((s) => s.negocio);

  const [clientId, setClientId] = React.useState<string | undefined>(existing?.clientId ?? params.clientId);
  const [withoutClient, setWithoutClient] = React.useState(!!existing && !existing.clientId);
  const client = useClient(clientId);
  const [answers, setAnswers] = React.useState<Record<string, Answer>>(existing?.answers ?? {});
  const [signatures, setSignatures] = React.useState<Record<string, SignatureSlot>>(existing?.signatures ?? {});
  // Legal representative, when the client is a minor.
  const [representanteId, setRepresentanteId] = React.useState<string | undefined>(existing?.representanteId);
  const [useRepresentanteCopy, setUseRepresentanteCopy] = React.useState(!!existing?.representante);
  const representanteClient = useClient(representanteId);
  const [editingClient, setEditingClient] = React.useState(false);
  const [missing, setMissing] =React.useState<Set<string>>(new Set());

  // For old records whose client was deleted, keep their copy of the data until "Cambiar".
  const [useRecordCopy, setUseRecordCopy] = React.useState(!!existing?.personal);
  // The document date is the day it is filled (kept when editing).
  const [createdAt] = React.useState(() => existing?.createdAt ?? Date.now());

  if (!template) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text>Este formulario no existe.</Text>
      </View>
    );
  }

  // Personal data always comes from the client's current data.
  const personal = client ? pickPersonal(client) : useRecordCopy ? existing?.personal : undefined;
  const needsClient = !personal && !withoutClient;
  const needsRepresentative = isMinor(personal) && usesRepresentative(template);
  const representante = representanteClient
    ? pickPersonal(representanteClient)
    : useRepresentanteCopy
      ? existing?.representante
      : undefined;

  const setAnswer = (questionId: string, value: Answer | undefined) =>
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[questionId];
      else next[questionId] = value;
      return next;
    });

  // Picking the authorized professional also fills the empty "Firma profesional" lines with them.
  const onAnswer = (q: Question, value: Answer | undefined) => {
    setAnswer(q.id, value);
    if (!isProfessionalQuestion(q) || typeof value !== 'string') return;
    const p = professionals.find((x) => x.nombre === value);
    if (!p) return;
    setSignatures((prev) => {
      const next = { ...prev };
      template.signatures.forEach((label, i) => {
        if (signerRole(label) === 'profesional' && !next[String(i)]) {
          next[String(i)] = { professionalId: p.id, name: p.nombre, detail: professionalDetail(p) || undefined, signature: p.firma };
        }
      });
      return next;
    });
  };

  const resolveText = (text: string) => {
    const values = new Map<string, string>();
    for (const f of PERSONAL_FIELDS) values.set(f.label.toLowerCase(), personal?.[f.key] ?? '');
    values.set(DATE_PLACEHOLDER.toLowerCase(), formatTimestamp(createdAt));
    for (const [label, value] of representativePlaceholders(representante)) values.set(label.toLowerCase(), value);
    for (const s of template.sections)
      for (const q of s.questions) {
        const a = answers[q.id];
        const v =
          typeof a === 'string' ? a.replace(OTHER_PREFIX, '') : typeof a === 'number' ? String(a) : Array.isArray(a) ? a.join(', ') : '';
        values.set(q.title.trim().toLowerCase(), q.type === 'date' ? formatDate(v) : v);
      }
    return applyBusinessName(applyGenderWords(applyMinorBlocks(text, isMinor(personal)), personal, representante), negocio).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, key: string) => values.get(key.trim().toLowerCase()) || '________');
  };

  // Client signature lines print the client's current name (it may have changed after signing).
  const withClientName = (slots: Record<string, SignatureSlot>) => {
    const out: Record<string, SignatureSlot> = {};
    for (const [key, slot] of Object.entries(slots)) {
      const label = template.signatures[Number(key)];
      if (label === undefined) continue;
      out[key] = signerRole(label) === 'cliente' ? { ...slot, name: personal?.nombre || undefined } : slot;
    }
    return out;
  };

  const submit = () => {
    const miss = new Set<string>();
    for (const s of template.sections)
      for (const q of s.questions) if (q.required && q.type !== 'info' && !isAnswered(q, answers[q.id])) miss.add(q.id);
    setMissing(miss);
    if (miss.size) {
      Alert.alert('Faltan respuestas', 'Completa las preguntas marcadas como obligatorias.');
      return;
    }
    if (needsRepresentative && !representante) {
      Alert.alert('Falta el representante legal', 'El cliente es menor de edad: elige o agrega a su representante legal.');
      return;
    }
    const rep = needsRepresentative ? representante : undefined;
    const record: FormRecord = {
      id: existing?.id ?? createId(),
      templateId: template.id,
      clientId: client?.id,
      template: JSON.parse(JSON.stringify(template)),
      // The representative is the minor's guardian when that field was left empty.
      personal:
        personal && rep && !personal.acudiente.trim()
          ? { ...personal, acudiente: rep.nombre, telefonoAcudiente: personal.telefonoAcudiente || rep.telefono }
          : personal,
      representanteId: rep ? representanteClient?.id : undefined,
      representante: rep,
      answers,
      signatures: withClientName(signatures),
      createdAt,
    };
    saveRecord(record);
    router.replace({ pathname: '/document-preview', params: { recordId: record.id } });
  };

  return (
    <>
      <Stack.Screen options={{ title: template.name }} />
      <KeyboardAwareScrollView contentContainerClassName="gap-4 p-4 pb-16">
        <Card className="border-primary/40 border-t-4 py-5">
          <CardHeader className="px-4">
            <CardTitle className="text-xl">{template.name}</CardTitle>
            {template.description ? <CardDescription>{template.description}</CardDescription> : null}
            <View className="flex-row items-center gap-2">
              <Icon as={CalendarIcon} className="text-muted-foreground size-4" />
              <CardDescription>Fecha: {formatTimestamp(createdAt)}</CardDescription>
            </View>
          </CardHeader>
        </Card>

        {needsClient ? (
          <>
            <ClientPicker onSelect={(c) => setClientId(c.id)} />
            {!template.includePersonalData ? (
              <Button variant="ghost" onPress={() => setWithoutClient(true)}>
                <Text>Continuar sin cliente</Text>
              </Button>
            ) : null}
          </>
        ) : (
          <>
            {client && editingClient ? (
              <ClientEditCard client={client} onDone={() => setEditingClient(false)} />
            ) : personal ? (
              <Card className="py-4">
                <CardContent className="flex-row items-center gap-3 px-4">
                  <Icon as={UserRoundIcon} className="text-muted-foreground" />
                  <View className="flex-1">
                    <Text className="font-semibold">{personal.nombre}</Text>
                    <Text className="text-muted-foreground text-sm">
                      {[personal.telefono, personal.edad ? `${personal.edad} años` : ''].filter(Boolean).join(' · ') ||
                        'Cliente'}
                    </Text>
                  </View>
                  {client ? (
                    <Button
                      variant="outline"
                      size="icon"
                      onPress={() => setEditingClient(true)}
                      accessibilityLabel="Editar datos del cliente">
                      <Icon as={PencilIcon} />
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setClientId(undefined);
                      setWithoutClient(false);
                      setUseRecordCopy(false);
                    }}>
                    <Text>Cambiar</Text>
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {needsRepresentative ? (
              <RepresentativeCard
                representative={representante}
                representativeId={representanteClient?.id}
                minorId={client?.id}
                onSelect={(c) => {
                  setRepresentanteId(c.id);
                  setUseRepresentanteCopy(false);
                }}
                onClear={() => {
                  setRepresentanteId(undefined);
                  setUseRepresentanteCopy(false);
                }}
              />
            ) : null}

            {template.sections.map((section) => (
              <Card key={section.id} className="py-5">
                <CardHeader className="px-4">
                  <CardTitle>{section.title}</CardTitle>
                  {section.description ? <CardDescription>{section.description}</CardDescription> : null}
                </CardHeader>
                <CardContent className="gap-5 px-4">
                  {section.questions.map((q) => {
                    const hideTitle =
                      q.type === 'info' || q.title.trim().toLowerCase() === section.title.trim().toLowerCase();
                    return (
                      <View key={q.id} className="gap-2">
                        {!hideTitle ? (
                          <Label className={missing.has(q.id) ? 'text-destructive' : undefined}>
                            {q.title}
                            {q.required ? ' *' : ''}
                          </Label>
                        ) : null}
                        <QuestionField
                          question={q}
                          value={answers[q.id]}
                          onChange={(v) => onAnswer(q, v)}
                          resolveText={resolveText}
                        />
                        {missing.has(q.id) ? (
                          <Text className="text-destructive text-xs">Esta pregunta es obligatoria.</Text>
                        ) : null}
                      </View>
                    );
                  })}
                </CardContent>
              </Card>
            ))}

            <SignaturesCard
              labels={template.signatures}
              clientName={personal?.nombre}
              value={signatures}
              onChange={setSignatures}
            />

            <Button size="lg" onPress={submit}>
              <Text>{existing ? 'Guardar cambios' : 'Guardar y generar documento'}</Text>
            </Button>
          </>
        )}
      </KeyboardAwareScrollView>
    </>
  );
}
