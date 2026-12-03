import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { PROFESSIONAL_FIELDS, type ProfessionalData } from '@/lib/forms/types';
import * as React from 'react';
import { View } from 'react-native';

export function ProfessionalForm({
  value,
  onChange,
  nameError,
}: {
  value: ProfessionalData;
  onChange: (value: ProfessionalData) => void;
  nameError?: boolean;
}) {
  const set = (key: keyof ProfessionalData, v: string) => onChange({ ...value, [key]: v });

  return (
    <View className="gap-4">
      {PROFESSIONAL_FIELDS.map((f) => (
        <View key={f.key} className="gap-1.5">
          <Label>
            {f.label}
            {f.key === 'nombre' ? ' *' : ''}
          </Label>
          <Input
            value={value[f.key]}
            keyboardType={f.keyboard ?? 'default'}
            autoCapitalize={f.key === 'correo' ? 'none' : f.key === 'nombre' ? 'words' : 'sentences'}
            onChangeText={(v) => set(f.key, v)}
            className={f.key === 'nombre' && nameError ? 'border-destructive' : undefined}
          />
          {f.key === 'nombre' && nameError ? (
            <Text className="text-destructive text-xs">Escribe el nombre del profesional.</Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** "Profesión · Reg. 123", printed under the professional's name on the document. */
export function professionalDetail(p: ProfessionalData) {
  return [p.profesion.trim(), p.registro.trim() ? `Reg. ${p.registro.trim()}` : ''].filter(Boolean).join(' · ');
}
