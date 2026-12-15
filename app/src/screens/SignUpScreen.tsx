import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AuthHeader } from '@/components/AuthHeader';
import { Button } from '@/components/Button';
import { ErrorBox } from '@/components/ErrorBox';
import { IconCircle } from '@/components/IconCircle';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { AuthStackParamList } from '@/navigation/types';
import { URL_PRIVACIDAD } from '@/services/auth.service';
import { useAuthStore } from '@/store/useAuthStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

export function SignUpScreen({ navigation }: Props): JSX.Element {
  const signUp = useAuthStore((s) => s.signUp);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  // Shown after a successful sign-up if Supabase requires email confirmation
  // (no session is created). The store-driven `onAuthStateChange` would
  // otherwise just navigate us into the app.
  const [confirmationNotice, setConfirmationNotice] = useState(false);

  function validate(): string | null {
    if (!EMAIL_RE.test(email.trim())) return 'Email inválido.';
    if (password.length < MIN_PASSWORD)
      return `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
    if (password !== confirmPassword) return 'Las contraseñas no coinciden.';
    return null;
  }

  async function onSubmit(): Promise<void> {
    const v = validate();
    if (v) {
      setLocalError(v);
      return;
    }
    setLocalError(null);
    setSubmitting(true);
    try {
      await signUp(email.trim(), password);
      // If a session was created automatically, the auth store has already
      // flipped to authenticated and the root navigator will swap stacks.
      // Otherwise show a "verify your email" notice.
      setConfirmationNotice(true);
    } catch {
      // Error already captured in the store.
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmationNotice) {
    return (
      <Screen>
        <View style={styles.notice}>
          <IconCircle name="email-check-outline" size={72} />
          <Text style={styles.noticeTitle}>Revisa tu email</Text>
          <Text style={styles.noticeText}>
            Te hemos enviado un enlace de confirmación a{' '}
            <Text style={styles.emailEmphasis}>{email.trim()}</Text>. Una vez
            verificada la cuenta podrás entrar.
          </Text>
        </View>
        <Button
          title="Volver al login"
          icon="arrow-left"
          onPress={() => {
            clearError();
            navigation.navigate('Login');
          }}
        />
      </Screen>
    );
  }

  const message = localError ?? error;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <AuthHeader title="Crear cuenta" subtitle="Gestión de tu olivar, del campo a la almazara" />

        <View style={styles.panel}>
          <TextField
            label="Email"
            icon="email-outline"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setLocalError(null);
            }}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextField
            label="Contraseña (mínimo 8 caracteres)"
            icon="lock-outline"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setLocalError(null);
            }}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
          />
          <TextField
            label="Repite la contraseña"
            icon="lock-check-outline"
            value={confirmPassword}
            onChangeText={(v) => {
              setConfirmPassword(v);
              setLocalError(null);
            }}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
          />
        </View>

        {message ? <ErrorBox message={message} /> : null}

        <Text style={styles.privacidad}>
          Al crear la cuenta aceptas que tratemos tus datos para llevar tu cuaderno de campo, como se explica en la{' '}
          <Text style={styles.linkAction} accessibilityRole="link" onPress={() => void Linking.openURL(URL_PRIVACIDAD)}>
            política de privacidad
          </Text>
          .
        </Text>

        <Button
          title="Crear cuenta"
          icon="account-plus-outline"
          onPress={() => void onSubmit()}
          loading={submitting}
          disabled={submitting}
        />

        <Pressable
          onPress={() => {
            clearError();
            navigation.navigate('Login');
          }}
          accessibilityRole="link"
          style={styles.link}
        >
          <Text style={styles.linkText}>
            ¿Ya tienes cuenta? <Text style={styles.linkAction}>Entrar</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  privacidad: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginBottom: theme.spacing.md,
  },
  link: {
    marginTop: theme.spacing.lg,
    alignItems: 'center',
  },
  linkText: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 14,
  },
  linkAction: {
    ...typography.bodyMedium,
    color: theme.colors.primary,
  },
  notice: {
    alignItems: 'center',
    gap: theme.spacing.md,
    marginTop: theme.spacing.xl * 2,
    marginBottom: theme.spacing.xl,
  },
  noticeTitle: {
    ...typography.display,
    fontSize: 26,
    color: theme.colors.text,
  },
  noticeText: {
    ...typography.body,
    fontSize: 14,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  emailEmphasis: {
    ...typography.bodyMedium,
    color: theme.colors.text,
  },
});
