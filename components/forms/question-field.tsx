import { SelectField, toOptions } from '@/components/forms/select-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/document/html';
import { createId } from '@/lib/forms/factory';
import { useFormsStore } from '@/lib/forms/store';
import { isProfessionalQuestion, OTHER_PREFIX, type Answer, type Question } from '@/lib/forms/types';
import { cn } from '@/lib/utils';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { CalendarIcon, CameraIcon, ClockIcon, ImageIcon, StarIcon, UserPlusIcon, XIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import * as React from 'react';
import { Alert, Image, Platform, Pressable, View } from 'react-native';

type FieldProps<T extends Answer | undefined = Answer | undefined> = {
  question: Question;
  value: T;
  onChange: (value: Answer | undefined) => void;
};

export function QuestionField({
  question,
  value,
  onChange,
  resolveText,
}: FieldProps & { resolveText: (text: string) => string }) {
  const q = question;
  switch (q.type) {
    case 'info':
      return <Text className="text-muted-foreground leading-6">{resolveText(q.description ?? '')}</Text>;
    case 'short':
      if (isProfessionalQuestion(q)) return <ProfessionalField value={value as string | undefined} onChange={onChange} />;
      return <Input value={(value as string) ?? ''} onChangeText={onChange} placeholder="Tu respuesta" />;
    case 'paragraph':
      return <Textarea value={(value as string) ?? ''} onChangeText={onChange} placeholder="Tu respuesta" />;
    case 'dropdown':
      return <SelectField value={value as string} options={toOptions(q.options ?? [])} onChange={onChange} />;
    case 'multiple':
      return <MultipleField question={q} value={value as string | undefined} onChange={onChange} />;
    case 'checkboxes':
      return <CheckboxesField question={q} value={value as string[] | undefined} onChange={onChange} />;
    case 'linear':
      return <LinearField question={q} value={value as number | undefined} onChange={onChange} />;
    case 'rating':
      return <RatingField question={q} value={value as number | undefined} onChange={onChange} />;
    case 'grid-multiple':
    case 'grid-checkbox':
      return <GridField question={q} value={value as Record<string, string | string[]> | undefined} onChange={onChange} />;
    case 'date':
    case 'time':
      return <DateTimeField mode={q.type} value={value as string | undefined} onChange={onChange} />;
    case 'file':
      return <FilesField question={q} value={value as string[] | undefined} onChange={onChange} />;
  }
}

/** Pick one of the professionals registered in Registros. The answer is their name. */
function ProfessionalField({ value, onChange }: { value: string | undefined; onChange: (value: Answer | undefined) => void }) {
  const professionals = useFormsStore((s) => s.professionals);
  const options = React.useMemo(() => {
    const names = [...new Set(professionals.map((p) => p.nombre))].sort((a, b) => a.localeCompare(b, 'es'));
    // Keep a name typed before (or of a professional deleted later) selectable.
    if (value && !names.includes(value)) names.unshift(value);
    return toOptions(names);
  }, [professionals, value]);

  const addButton = (
    <Button variant="outline" onPress={() => router.push({ pathname: '/professional-details', params: { id: 'new' } })}>
      <Icon as={UserPlusIcon} />
      <Text>Agregar profesional</Text>
    </Button>
  );

  if (!options.length) {
    return (
      <View className="gap-2">
        <Text className="text-muted-foreground text-sm">Aún no hay profesionales en Registros.</Text>
        {addButton}
      </View>
    );
  }
  return <SelectField value={value} options={options} onChange={onChange} placeholder="Seleccionar profesional" />;
}

function MultipleField({ question, value, onChange }: FieldProps<string | undefined>) {
  const isOther = !!value?.startsWith(OTHER_PREFIX);
  const radioValue = isOther ? '__other' : (value ?? '');
  return (
    <RadioGroup
      value={radioValue}
      onValueChange={(v) => onChange(v === '__other' ? OTHER_PREFIX : v)}
      className="gap-3">
      {(question.options ?? []).map((o, i) => (
        <View key={i} className="flex-row items-center gap-3">
          <RadioGroupItem value={o} aria-labelledby={`${question.id}-${i}`} />
          <Label nativeID={`${question.id}-${i}`} onPress={() => onChange(o)} className="flex-1">
            {o}
          </Label>
        </View>
      ))}
      {question.allowOther ? (
        <View className="flex-row items-center gap-3">
          <RadioGroupItem value="__other" aria-labelledby={`${question.id}-other`} />
          <Label nativeID={`${question.id}-other`} onPress={() => onChange(OTHER_PREFIX)}>
            Otro:
          </Label>
          <Input
            className="flex-1"
            value={isOther ? value!.slice(OTHER_PREFIX.length) : ''}
            onChangeText={(t) => onChange(OTHER_PREFIX + t)}
          />
        </View>
      ) : null}
    </RadioGroup>
  );
}

function CheckboxesField({ question, value = [], onChange }: FieldProps<string[] | undefined>) {
  const other = value.find((v) => v.startsWith(OTHER_PREFIX));
  const toggle = (option: string, on: boolean) =>
    onChange(on ? [...value, option] : value.filter((v) => v !== option));
  return (
    <View className="gap-3">
      {(question.options ?? []).map((o, i) => {
        const checked = value.includes(o);
        return (
          <Pressable key={i} className="flex-row items-center gap-3" onPress={() => toggle(o, !checked)}>
            <Checkbox checked={checked} onCheckedChange={(on) => toggle(o, on)} />
            <Text className="flex-1">{o}</Text>
          </Pressable>
        );
      })}
      {question.allowOther ? (
        <View className="flex-row items-center gap-3">
          <Checkbox
            checked={!!other}
            onCheckedChange={(on) =>
              onChange(on ? [...value, OTHER_PREFIX] : value.filter((v) => !v.startsWith(OTHER_PREFIX)))
            }
          />
          <Text>Otras:</Text>
          <Input
            className="flex-1"
            value={other ? other.slice(OTHER_PREFIX.length) : ''}
            onChangeText={(t) => onChange([...value.filter((v) => !v.startsWith(OTHER_PREFIX)), OTHER_PREFIX + t])}
          />
        </View>
      ) : null}
    </View>
  );
}

function LinearField({ question, value, onChange }: FieldProps<number | undefined>) {
  const min = question.scaleMin ?? 1;
  const max = question.scaleMax ?? 5;
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-2">
        {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
          <Button
            key={n}
            size="sm"
            variant={value === n ? 'default' : 'outline'}
            className="min-w-10"
            onPress={() => onChange(value === n ? undefined : n)}>
            <Text>{n}</Text>
          </Button>
        ))}
      </View>
      {question.minLabel || question.maxLabel ? (
        <View className="flex-row justify-between">
          <Text className="text-muted-foreground text-xs">{question.minLabel}</Text>
          <Text className="text-muted-foreground text-xs">{question.maxLabel}</Text>
        </View>
      ) : null}
    </View>
  );
}

function RatingField({ question, value = 0, onChange }: FieldProps<number | undefined>) {
  return (
    <View className="flex-row gap-1">
      {Array.from({ length: question.ratingMax ?? 5 }, (_, i) => i + 1).map((n) => (
        <Pressable key={n} hitSlop={4} onPress={() => onChange(value === n ? undefined : n)} accessibilityLabel={`${n} estrellas`}>
          <Icon
            as={StarIcon}
            size={30}
            className={n <= value ? 'text-amber-500' : 'text-muted-foreground'}
            fill={n <= value ? '#f59e0b' : 'transparent'}
          />
        </Pressable>
      ))}
    </View>
  );
}

function GridField({ question, value = {}, onChange }: FieldProps<Record<string, string | string[]> | undefined>) {
  const multi = question.type === 'grid-checkbox';
  const press = (row: string, col: string) => {
    const current = value[row];
    if (multi) {
      const list = Array.isArray(current) ? current : [];
      onChange({ ...value, [row]: list.includes(col) ? list.filter((c) => c !== col) : [...list, col] });
    } else {
      onChange({ ...value, [row]: current === col ? '' : col });
    }
  };
  return (
    <View className="gap-3">
      {(question.rows ?? []).map((row) => {
        const current = value[row];
        return (
          <View key={row} className="gap-1.5">
            <Text className="font-medium">{row}</Text>
            <View className="flex-row flex-wrap gap-2">
              {(question.columns ?? []).map((col) => {
                const on = Array.isArray(current) ? current.includes(col) : current === col;
                return (
                  <Button key={col} size="sm" variant={on ? 'default' : 'outline'} onPress={() => press(row, col)}>
                    <Text>{col}</Text>
                  </Button>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parseValue = (mode: 'date' | 'time', value: string | undefined) => {
  const d = new Date();
  if (!value) return d;
  if (mode === 'date') {
    const [y, m, day] = value.split('-').map(Number);
    if (y && m && day) return new Date(y, m - 1, day);
  } else {
    const [h, min] = value.split(':').map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(min)) d.setHours(h, min, 0, 0);
  }
  return d;
};

export function DateTimeField({
  mode,
  value,
  onChange,
}: {
  mode: 'date' | 'time';
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  const [showIos, setShowIos] = React.useState(false);
  const format = (d: Date) => (mode === 'date' ? toIsoDate(d) : toTime(d));

  if (Platform.OS === 'web') {
    return (
      <Input
        value={value ?? ''}
        onChangeText={onChange}
        placeholder={mode === 'date' ? 'aaaa-mm-dd' : 'hh:mm'}
      />
    );
  }

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parseValue(mode, value),
        mode,
        is24Hour: true,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(format(date));
        },
      });
    } else {
      if (!value) onChange(format(new Date()));
      setShowIos((s) => !s);
    }
  };

  return (
    <View className="gap-2">
      <Button variant="outline" className="justify-start" onPress={open}>
        <Icon as={mode === 'date' ? CalendarIcon : ClockIcon} />
        <Text className={cn(!value && 'text-muted-foreground')}>
          {value ? (mode === 'date' ? formatDate(value) : value) : mode === 'date' ? 'Seleccionar fecha' : 'Seleccionar hora'}
        </Text>
      </Button>
      {Platform.OS === 'ios' && showIos ? (
        <DateTimePicker
          value={parseValue(mode, value)}
          mode={mode}
          display={mode === 'date' ? 'inline' : 'spinner'}
          locale="es-ES"
          onChange={(_, date) => date && onChange(format(date))}
        />
      ) : null}
    </View>
  );
}

function uploadsDir() {
  const dir = new Directory(Paths.document, 'uploads');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function FilesField({ value = [], onChange }: FieldProps<string[] | undefined>) {
  const addAssets = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled) return;
    const dir = uploadsDir();
    const saved = result.assets.map((a) => {
      const ext = /\.png$/i.test(a.uri) ? 'png' : 'jpg';
      const dest = new File(dir, `${createId()}.${ext}`);
      new File(a.uri).copySync(dest);
      return dest.uri;
    });
    onChange([...value, ...saved]);
  };

  const pickFromLibrary = async () => {
    addAssets(
      await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: true })
    );
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de cámara para tomar fotos.');
      return;
    }
    addAssets(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 }));
  };

  const remove = (uri: string) => {
    try {
      new File(uri).delete();
    } catch {
      // Already gone.
    }
    onChange(value.filter((v) => v !== uri));
  };

  return (
    <View className="gap-3">
      {value.length ? (
        <View className="flex-row flex-wrap gap-2">
          {value.map((uri) => (
            <View key={uri}>
              <Image source={{ uri }} className="size-24 rounded-md" />
              <Pressable
                onPress={() => remove(uri)}
                className="bg-background/90 absolute right-1 top-1 rounded-full p-1"
                accessibilityLabel="Quitar foto">
                <Icon as={XIcon} className="size-4" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <Button variant="outline" className="flex-1" onPress={pickFromLibrary}>
          <Icon as={ImageIcon} />
          <Text>Galería</Text>
        </Button>
        {Platform.OS !== 'web' ? (
          <Button variant="outline" className="flex-1" onPress={takePhoto}>
            <Icon as={CameraIcon} />
            <Text>Cámara</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}

/** True when the question has a usable answer (for "Obligatoria" validation). */
export function isAnswered(question: Question, value: Answer | undefined) {
  if (value == null) return false;
  if (typeof value === 'number') return true;
  if (typeof value === 'string') return value.replace(OTHER_PREFIX, '').trim().length > 0;
  if (Array.isArray(value)) return value.some((v) => v.replace(OTHER_PREFIX, '').trim().length > 0);
  const rows = question.rows ?? [];
  return rows.every((r) => {
    const v = (value as Record<string, string | string[]>)[r];
    return Array.isArray(v) ? v.length > 0 : !!v;
  });
}
