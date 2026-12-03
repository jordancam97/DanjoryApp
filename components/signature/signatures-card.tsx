import { SelectField } from '@/components/forms/select-field';
import { professionalDetail } from '@/components/professionals/professional-form';
import { SignatureField } from '@/components/signature/signature-pad';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useFormsStore } from '@/lib/forms/store';
import { signerRole, type SignatureSlot } from '@/lib/forms/types';
import { router } from 'expo-router';
import { UserPlusIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

type Slots = Record<string, SignatureSlot>;

/**
 * One block per signature line of the template. Lines for a professional let you pick who signs
 * (their saved signature is used, or they sign on screen); the other lines are signed by the client.
 */
export function SignaturesCard({
  labels,
  clientName,
  value,
  onChange,
}: {
  labels: string[];
  clientName?: string;
  value: Slots;
  onChange: (value: Slots) => void;
}) {
  const professionals = useFormsStore((s) => s.professionals);
  const options = React.useMemo(
    () =>
      [...professionals]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((p) => ({ value: p.id, label: [p.nombre, p.profesion].filter(Boolean).join(' · ') })),
    [professionals]
  );

  if (!labels.length) return null;

  const setSlot = (i: number, slot: SignatureSlot | undefined) => {
    const next = { ...value };
    if (slot && (slot.signature || slot.professionalId)) next[String(i)] = slot;
    else delete next[String(i)];
    onChange(next);
  };

  return (
    <Card className="py-5">
      <CardHeader className="px-4">
        <CardTitle>Firmas</CardTitle>
        <CardDescription>Firma en la pantalla del teléfono. También se puede dejar en blanco y firmar en papel.</CardDescription>
      </CardHeader>
      <CardContent className="gap-6 px-4">
        {labels.map((label, i) => {
          const slot = value[String(i)];
          if (signerRole(label) === 'profesional') {
            return (
              <View key={i} className="gap-2">
                <Label>{label}</Label>
                {options.length ? (
                  <SelectField
                    value={slot?.professionalId}
                    options={options}
                    placeholder="Seleccionar profesional"
                    onChange={(id) => {
                      const p = professionals.find((x) => x.id === id);
                      if (!p) return;
                      setSlot(i, { professionalId: p.id, name: p.nombre, detail: professionalDetail(p) || undefined, signature: p.firma });
                    }}
                  />
                ) : (
                  <Button variant="outline" onPress={() => router.push({ pathname: '/professional-details', params: { id: 'new' } })}>
                    <Icon as={UserPlusIcon} />
                    <Text>Agregar profesional</Text>
                  </Button>
                )}
                {slot?.professionalId ? (
                  <SignatureField
                    value={slot.signature}
                    onChange={(signature) => setSlot(i, { ...slot, signature })}
                    title={label}
                    subtitle={slot.name}
                  />
                ) : null}
              </View>
            );
          }
          return (
            <View key={i} className="gap-2">
              <Label>{label}</Label>
              {clientName ? <Text className="text-muted-foreground text-sm">{clientName}</Text> : null}
              <SignatureField
                value={slot?.signature}
                onChange={(signature) => setSlot(i, signature ? { name: clientName, signature } : undefined)}
                title={label}
                subtitle={clientName}
              />
            </View>
          );
        })}
      </CardContent>
    </Card>
  );
}
