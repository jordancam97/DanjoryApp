import { SelectField } from '@/components/forms/select-field';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { withTypeDefaults } from '@/lib/forms/factory';
import { PERSONAL_FIELDS, QUESTION_TYPE_LABELS, type Question, type QuestionType } from '@/lib/forms/types';
import { cn } from '@/lib/utils';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleIcon,
  CopyIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

const TYPE_OPTIONS = (Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((t) => ({
  value: t,
  label: QUESTION_TYPE_LABELS[t],
}));

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

/** Editable list of strings (options, rows, columns, signatures). */
export function ListEditor({
  items,
  onChange,
  addLabel,
  placeholder,
  marker,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  placeholder: (index: number) => string;
  marker?: 'circle' | 'square' | 'number';
}) {
  return (
    <View className="gap-2">
      {items.map((item, i) => (
        <View key={i} className="flex-row items-center gap-2">
          {marker === 'circle' ? <Icon as={CircleIcon} className="text-muted-foreground size-4" /> : null}
          {marker === 'square' ? <Icon as={SquareIcon} className="text-muted-foreground size-4" /> : null}
          {marker === 'number' ? <Text className="text-muted-foreground w-5 text-right">{i + 1}.</Text> : null}
          <Input
            className="flex-1"
            value={item}
            placeholder={placeholder(i)}
            onChangeText={(text) => onChange(items.map((v, j) => (j === i ? text : v)))}
          />
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Quitar"
            onPress={() => onChange(items.filter((_, j) => j !== i))}>
            <Icon as={XIcon} className="text-muted-foreground" />
          </Button>
        </View>
      ))}
      <Button variant="ghost" size="sm" className="self-start" onPress={() => onChange([...items, placeholder(items.length)])}>
        <Icon as={PlusIcon} />
        <Text>{addLabel}</Text>
      </Button>
    </View>
  );
}

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <View className="flex-1">
        <Label onPress={() => onChange(!checked)}>{label}</Label>
        {hint ? <Text className="text-muted-foreground text-xs">{hint}</Text> : null}
      </View>
      <Switch checked={checked} onCheckedChange={onChange} />
    </View>
  );
}

export function MoveButtons({
  onUp,
  onDown,
  disableUp,
  disableDown,
}: {
  onUp: () => void;
  onDown: () => void;
  disableUp?: boolean;
  disableDown?: boolean;
}) {
  return (
    <>
      <Button variant="ghost" size="icon" disabled={disableUp} onPress={onUp} accessibilityLabel="Subir">
        <Icon as={ArrowUpIcon} />
      </Button>
      <Button variant="ghost" size="icon" disabled={disableDown} onPress={onDown} accessibilityLabel="Bajar">
        <Icon as={ArrowDownIcon} />
      </Button>
    </>
  );
}

const PLACEHOLDER_HINT = `Puedes insertar datos con llaves, por ejemplo {{${PERSONAL_FIELDS[0].label}}}, {{Fecha}} o {{título de una pregunta}}.`;

export function QuestionEditor({
  question,
  onChange,
  onDuplicate,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}: {
  question: Question;
  onChange: (q: Question) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const q = question;
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch });
  const hasOptions = q.type === 'multiple' || q.type === 'checkboxes' || q.type === 'dropdown';
  const isGrid = q.type === 'grid-multiple' || q.type === 'grid-checkbox';

  return (
    <View className="border-border bg-background gap-3 rounded-lg border p-3">
      <Input value={q.title} placeholder="Pregunta" onChangeText={(title) => set({ title })} />
      <SelectField
        value={q.type}
        options={TYPE_OPTIONS}
        onChange={(type) => onChange(withTypeDefaults(q, type as QuestionType))}
      />

      {q.type === 'info' ? (
        <View className="gap-1">
          <Textarea
            value={q.description ?? ''}
            placeholder="Texto que verá el cliente (por ejemplo, el texto legal del consentimiento)"
            onChangeText={(description) => set({ description })}
            numberOfLines={6}
          />
          <Text className="text-muted-foreground text-xs">{PLACEHOLDER_HINT}</Text>
        </View>
      ) : null}

      {hasOptions ? (
        <ListEditor
          items={q.options ?? []}
          onChange={(options) => set({ options })}
          addLabel="Agregar opción"
          placeholder={(i) => `Opción ${i + 1}`}
          marker={q.type === 'multiple' ? 'circle' : q.type === 'checkboxes' ? 'square' : 'number'}
        />
      ) : null}
      {q.type === 'multiple' || q.type === 'checkboxes' ? (
        <SwitchRow label='Agregar opción "Otro"' checked={!!q.allowOther} onChange={(allowOther) => set({ allowOther })} />
      ) : null}

      {q.type === 'linear' ? (
        <View className="gap-3">
          <View className="flex-row items-center gap-2">
            <SelectField
              className="flex-1"
              value={String(q.scaleMin ?? 1)}
              options={range(0, 1).map((v) => ({ value: v, label: v }))}
              onChange={(v) => set({ scaleMin: Number(v) as 0 | 1 })}
            />
            <Text>a</Text>
            <SelectField
              className="flex-1"
              value={String(q.scaleMax ?? 5)}
              options={range(2, 10).map((v) => ({ value: v, label: v }))}
              onChange={(v) => set({ scaleMax: Number(v) })}
            />
          </View>
          <Input value={q.minLabel ?? ''} placeholder="Etiqueta del mínimo (opcional)" onChangeText={(minLabel) => set({ minLabel })} />
          <Input value={q.maxLabel ?? ''} placeholder="Etiqueta del máximo (opcional)" onChangeText={(maxLabel) => set({ maxLabel })} />
        </View>
      ) : null}

      {q.type === 'rating' ? (
        <View className="flex-row items-center gap-2">
          <Text>Estrellas:</Text>
          <SelectField
            className="flex-1"
            value={String(q.ratingMax ?? 5)}
            options={range(3, 10).map((v) => ({ value: v, label: v }))}
            onChange={(v) => set({ ratingMax: Number(v) })}
          />
        </View>
      ) : null}

      {isGrid ? (
        <View className="gap-3">
          <Text className="font-medium">Filas</Text>
          <ListEditor items={q.rows ?? []} onChange={(rows) => set({ rows })} addLabel="Agregar fila" placeholder={(i) => `Fila ${i + 1}`} marker="number" />
          <Text className="font-medium">Columnas</Text>
          <ListEditor
            items={q.columns ?? []}
            onChange={(columns) => set({ columns })}
            addLabel="Agregar columna"
            placeholder={(i) => `Columna ${i + 1}`}
            marker={q.type === 'grid-multiple' ? 'circle' : 'square'}
          />
        </View>
      ) : null}

      <SwitchRow
        label="Ocultar en el documento"
        hint={
          q.type === 'info'
            ? 'Se muestra al llenar, pero no sale en el documento.'
            : 'Se pregunta al llenar, pero no sale en el documento. La respuesta se puede usar en un texto con {{título de la pregunta}}.'
        }
        checked={!!q.hideInDocument}
        onChange={(hideInDocument) => set({ hideInDocument })}
      />

      <View className="border-border flex-row items-center border-t pt-2">
        {q.type !== 'info' ? (
          <View className="flex-1 flex-row items-center gap-2">
            <Switch checked={q.required} onCheckedChange={(required) => set({ required })} />
            <Label onPress={() => set({ required: !q.required })}>Obligatoria</Label>
          </View>
        ) : (
          <View className="flex-1" />
        )}
        <MoveButtons onUp={onMoveUp} onDown={onMoveDown} disableUp={isFirst} disableDown={isLast} />
        <Button variant="ghost" size="icon" onPress={onDuplicate} accessibilityLabel="Duplicar pregunta">
          <Icon as={CopyIcon} />
        </Button>
        <Button variant="ghost" size="icon" onPress={onDelete} accessibilityLabel="Eliminar pregunta">
          <Icon as={Trash2Icon} className="text-destructive" />
        </Button>
      </View>
    </View>
  );
}

/** Two-option segmented toggle. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  rows,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  /** Optional layout: option values per row, e.g. [['a', 'b'], ['c']]. Default: one row. */
  rows?: T[][];
}) {
  const layout = rows ?? [options.map((o) => o.value)];
  return (
    <View className="bg-muted gap-1 rounded-lg p-1">
      {layout.map((row, i) => (
        <View key={i} className="flex-row gap-1">
          {row.map((v) => {
            const o = options.find((x) => x.value === v);
            if (!o) return null;
            return (
              <Button
                key={o.value}
                size="sm"
                variant={o.value === value ? 'default' : 'ghost'}
                className={cn('flex-1', o.value !== value && 'shadow-none')}
                onPress={() => onChange(o.value)}>
                <Text>{o.label}</Text>
              </Button>
            );
          })}
        </View>
      ))}
    </View>
  );
}
