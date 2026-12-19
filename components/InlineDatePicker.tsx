import { createElement } from 'react';
import { Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, radius, spacing } from '@/constants/theme';

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

type Props = {
  value: Date;
  minimumDate?: Date;
  onChange: (date: Date) => void;
  accessibilityLabel?: string;
};

/**
 * Calendar shown inside the date picker sheet (iOS and web).
 * The native picker renders nothing on web, so the web build uses the browser's own date input instead.
 */
export function InlineDatePicker({ value, minimumDate, onChange, accessibilityLabel = 'Date' }: Props) {
  if (Platform.OS === 'web') {
    return createElement('input', {
      type: 'date',
      value: toYMD(value),
      min: minimumDate ? toYMD(minimumDate) : undefined,
      'aria-label': accessibilityLabel,
      onChange: (e: { target: { value: string } }) => {
        const s = e.target.value;
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) onChange(new Date(`${s}T12:00:00`));
      },
      style: {
        fontSize: 18,
        padding: spacing.md,
        borderRadius: radius.md,
        border: `1px solid ${colors.border}`,
        color: colors.text.primary,
        backgroundColor: colors.surface.input,
        width: '100%',
        boxSizing: 'border-box',
      },
    });
  }
  return (
    <DateTimePicker
      value={value}
      mode="date"
      minimumDate={minimumDate}
      display="inline"
      themeVariant="light"
      onChange={(_, d) => d && onChange(d)}
    />
  );
}
