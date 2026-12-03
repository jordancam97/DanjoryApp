import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import * as React from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type SelectOption = { value: string; label: string };

type SelectFieldProps = {
  value: string | undefined;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export function SelectField({ value, options, onChange, placeholder = 'Seleccionar', className }: SelectFieldProps) {
  const insets = useSafeAreaInsets();
  const contentInsets = {
    top: insets.top,
    bottom: Platform.select({ ios: insets.bottom, android: insets.bottom + 24 }),
    left: 12,
    right: 12,
  };
  const selected = options.find((o) => o.value === value);

  return (
    <Select value={selected} onValueChange={(o) => o && onChange(o.value)}>
      <SelectTrigger className={cn('w-full', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent insets={contentInsets} className="w-[260px]">
        <SelectGroup>
          {options.map((o) => (
            <SelectItem key={o.value} label={o.label} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export const toOptions = (values: string[]): SelectOption[] => values.map((v) => ({ value: v, label: v }));
