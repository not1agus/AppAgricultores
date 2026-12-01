import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { focusedBorder, useInputFocus, webOutlineReset } from '@/components/useInputFocus';
import { theme } from '@/theme';
import { typography } from '@/typography';

/** Campo de búsqueda con lupa y botón para limpiar. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}): JSX.Element {
  const focus = useInputFocus();
  return (
    <View style={[styles.field, focus.focused ? focusedBorder(theme.spacing.md) : null]}>
      <MaterialCommunityIcons name="magnify" size={20} color={theme.colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        style={[styles.input, webOutlineReset]}
        onFocus={focus.onFocus}
        onBlur={focus.onBlur}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Limpiar búsqueda"
        >
          <MaterialCommunityIcons name="close-circle" size={18} color={theme.colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: 44,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    // DESIGN.md "ghost border" for inputs: outline_variant at 20% opacity.
    borderWidth: 1,
    borderColor: 'rgba(197, 200, 184, 0.2)',
    marginBottom: theme.spacing.md,
  },
  input: {
    ...typography.body,
    flex: 1,
    height: '100%',
    color: theme.colors.text,
    fontSize: 14,
  },
});
