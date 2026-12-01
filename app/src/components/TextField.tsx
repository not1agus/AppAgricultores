import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { focusedBorder, useInputFocus, webOutlineReset } from '@/components/useInputFocus';
import { theme } from '@/theme';
import { typography } from '@/typography';

interface TextFieldProps extends TextInputProps {
  label: string;
  errorText?: string;
  /** Icono opcional a la izquierda, dentro del campo. */
  icon?: IconName;
}

export function TextField({
  label,
  errorText,
  icon,
  style,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps): JSX.Element {
  const focus = useInputFocus(onFocus, onBlur);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          multiline ? styles.boxMultiline : null,
          focus.focused ? focusedBorder(theme.spacing.md) : null,
          errorText ? styles.boxError : null,
        ]}
      >
        {icon ? (
          <MaterialCommunityIcons
            name={icon}
            size={18}
            color={theme.colors.textMuted}
            style={multiline ? styles.iconTop : null}
          />
        ) : null}
        <TextInput
          style={[styles.input, multiline ? styles.inputMultiline : null, webOutlineReset, style]}
          placeholderTextColor={theme.colors.textMuted}
          multiline={multiline}
          {...rest}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
        />
      </View>
      {errorText ? (
        <View style={styles.errorRow}>
          <MaterialCommunityIcons name="alert-circle-outline" size={14} color={theme.colors.danger} />
          <Text style={styles.error}>{errorText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: theme.spacing.md,
  },
  label: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginBottom: theme.spacing.xs,
  },
  // DESIGN.md "ghost border" for inputs: a soft outline_variant edge rather
  // than a hard 1px line, so the field reads as a recessed surface.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 48,
    borderWidth: 1,
    borderColor: 'rgba(197, 200, 184, 0.7)',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
  },
  boxMultiline: { alignItems: 'flex-start', paddingVertical: theme.spacing.sm },
  boxError: { borderColor: theme.colors.danger },
  iconTop: { marginTop: 2 },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: 46,
    color: theme.colors.text,
    fontSize: 16,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: theme.spacing.xs },
  error: {
    ...typography.body,
    color: theme.colors.danger,
    fontSize: 12,
  },
});
