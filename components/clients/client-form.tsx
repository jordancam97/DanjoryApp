import { SelectField, toOptions } from '@/components/forms/select-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { PERSONAL_FIELDS, idDocumentLabel, type PersonalData } from '@/lib/forms/types';
import * as React from 'react';
import { View } from 'react-native';

export function ClientForm({
  value,
  onChange,
  nameError,
}: {
  value: PersonalData;
  onChange: (value: PersonalData) => void;
  nameError?: boolean;
}) {
  const set = (key: keyof PersonalData, v: string) => onChange({ ...value, [key]: v });

  return (
    <View className="gap-4">
      {PERSONAL_FIELDS.map((f) => (
        <View key={f.key} className="gap-1.5">
          <Label>
            {f.key === 'cedula' ? idDocumentLabel(value) : f.label}
            {f.key === 'nombre' ? ' *' : ''}
          </Label>
          {f.key === 'sexo' ? (
            <SelectField
              value={value.sexo || undefined}
              options={toOptions(['Femenino', 'Masculino'])}
              onChange={(v) => set('sexo', v)}
            />
          ) : (
            <Input
              value={value[f.key]}
              keyboardType={f.keyboard ?? 'default'}
              autoCapitalize={f.key === 'correo' ? 'none' : f.key === 'nombre' || f.key === 'acudiente' ? 'words' : 'sentences'}
              onChangeText={(v) => set(f.key, v)}
              className={f.key === 'nombre' && nameError ? 'border-destructive' : undefined}
            />
          )}
          {f.key === 'nombre' && nameError ? (
            <Text className="text-destructive text-xs">Escribe el nombre del cliente.</Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}
