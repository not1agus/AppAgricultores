import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import type { IconName } from '@/components/IconCircle';
import { theme } from '@/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  /** Icono opcional a la izquierda del texto. */
  icon?: IconName;
  style?: ViewStyle;
}

function Label({
  title,
  icon,
  color,
  textStyle,
}: {
  title: string;
  icon?: IconName;
  color: string;
  textStyle: object;
}): JSX.Element {
  return (
    <View style={styles.labelRow}>
      {icon ? <MaterialCommunityIcons name={icon} size={20} color={color} /> : null}
      <Text style={textStyle}>{title}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
  style,
}: ButtonProps): JSX.Element {
  const isDisabled = disabled || loading;

  if (variant === 'primary') {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.base,
          pressed && !isDisabled && styles.pressed,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        <LinearGradient
          colors={[theme.colors.primary, theme.colors.primaryContainer]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Label title={title} icon={icon} color={theme.colors.primaryText} textStyle={styles.primaryLabel} />
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  if (variant === 'secondary') {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.base,
          styles.secondary,
          pressed && !isDisabled && styles.pressed,
          isDisabled && styles.disabled,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={theme.colors.secondaryText} />
        ) : (
          <Label title={title} icon={icon} color={theme.colors.secondaryText} textStyle={styles.secondaryLabel} />
        )}
      </Pressable>
    );
  }

  // ghost — tonal fill instead of an outline (DESIGN.md No-Line rule).
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        styles.ghost,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : (
        <Label title={title} icon={icon} color={theme.colors.primary} textStyle={styles.ghostLabel} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,                     // 56px — large touch target for field use
    borderRadius: theme.radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradient: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  secondary: {
    backgroundColor: theme.colors.secondary,
    paddingHorizontal: theme.spacing.lg,
  },
  ghost: {
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
    paddingHorizontal: theme.spacing.lg,
  },
  primaryLabel: {
    color: theme.colors.primaryText,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: theme.fontFamily.bodyMedium,
  },
  secondaryLabel: {
    color: theme.colors.secondaryText,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: theme.fontFamily.bodyMedium,
  },
  ghostLabel: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: theme.fontFamily.bodyMedium,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
});
