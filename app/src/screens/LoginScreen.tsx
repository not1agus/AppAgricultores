import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AuthHeader } from '@/components/AuthHeader';
import { Button } from '@/components/Button';
import { ErrorBox } from '@/components/ErrorBox';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { AuthStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/store/useAuthStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

export function LoginScreen(): JSX.Element {
  const navigation = useNavigation<Nav>();
  const signIn = useAuthStore((s) => s.signIn);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    email.trim().length > 0 && password.length > 0 && !submitting;

  async function onSubmit(): Promise<void> {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch {
      // Error already captured in the store.
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <AuthHeader title="CampoLivo" subtitle="Cuaderno de campo y almazara" />

        <View style={styles.panel}>
          <TextField
            label="Email"
            icon="email-outline"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextField
            label="Contraseña"
            icon="lock-outline"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            textContentType="password"
          />
        </View>

        {error ? <ErrorBox message={error} /> : null}

        <Button
          title="Entrar"
          icon="login"
          onPress={() => void onSubmit()}
          loading={submitting}
          disabled={!canSubmit}
        />

        <Pressable
          onPress={() => {
            clearError();
            navigation.navigate('SignUp');
          }}
          accessibilityRole="link"
          style={styles.link}
        >
          <Text style={styles.linkText}>
            ¿Aún no tienes cuenta? <Text style={styles.linkAction}>Crear una</Text>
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
});
