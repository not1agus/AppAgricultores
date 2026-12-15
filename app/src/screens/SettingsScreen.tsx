import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconCircle } from '@/components/IconCircle';
import { ListRow } from '@/components/ListRow';
import { OfflineBadge } from '@/components/OfflineBadge';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { authService, URL_PRIVACIDAD } from '@/services/auth.service';
import { exportBackup } from '@/services/backup.service';
import {
  mutationQueue,
  QueuedMutation,
} from '@/services/mutationQueue.service';
import { useAuthStore } from '@/store/useAuthStore';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { confirmDestructive } from '@/utils/confirm';

type Props = NativeStackScreenProps<MainStackParamList, 'Settings'>;

const ROLE_LABEL: Record<string, string> = {
  superadmin: 'Superadministrador',
  owner: 'Propietario',
  worker: 'Trabajador',
};

const MIN_PASSWORD_LENGTH = 8;

export function SettingsScreen({ navigation }: Props): JSX.Element {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const signOutEverywhere = useAuthStore((s) => s.signOutEverywhere);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [signingOut, setSigningOut] = useState(false);
  const [signingOutEverywhere, setSigningOutEverywhere] = useState(false);

  const [exportingBackup, setExportingBackup] = useState(false);
  const [backupStage, setBackupStage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [pending, setPending] = useState<QueuedMutation[]>([]);

  useEffect(() => mutationQueue.subscribe(setPending), []);

  async function handleExportBackup(): Promise<void> {
    if (exportingBackup || !user) return;
    setBackupError(null);
    setExportingBackup(true);
    setBackupStage('Preparando…');
    try {
      await exportBackup(user, (p) => {
        setBackupStage(p.stage);
      });
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'No se pudo descargar el backup.',
      );
    } finally {
      setExportingBackup(false);
      setBackupStage(null);
    }
  }

  function resetPasswordForm(): void {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
  }

  function validatePassword(): string | null {
    if (currentPassword.length === 0)
      return 'Introduce tu contraseña actual.';
    if (newPassword.length < MIN_PASSWORD_LENGTH)
      return `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    if (newPassword === currentPassword)
      return 'La nueva contraseña debe ser distinta de la actual.';
    if (newPassword !== confirmPassword)
      return 'La confirmación no coincide.';
    return null;
  }

  async function handleSavePassword(): Promise<void> {
    const validationError = validatePassword();
    if (validationError) {
      setPasswordError(validationError);
      return;
    }
    setPasswordError(null);
    setPasswordSuccess(false);
    setSavingPassword(true);
    try {
      await authService.updatePassword(currentPassword, newPassword);
      setPasswordSuccess(true);
      resetPasswordForm();
      setShowPasswordForm(false);
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.',
      );
    } finally {
      setSavingPassword(false);
    }
  }

  async function confirmSignOut(): Promise<void> {
    if (signingOut) return;
    const ok = await confirmDestructive({
      title: 'Cerrar sesión',
      message: '¿Seguro que quieres cerrar sesión en este dispositivo?',
      confirmLabel: 'Cerrar sesión',
    });
    if (ok) {
      setSigningOut(true);
      void signOut();
    }
  }

  async function confirmSignOutEverywhere(): Promise<void> {
    if (signingOutEverywhere) return;
    const ok = await confirmDestructive({
      title: 'Cerrar sesión en todos los dispositivos',
      message:
        'Se cerrarán todas las sesiones activas, incluida esta. Tendrás que volver a iniciar sesión en cada dispositivo.',
      confirmLabel: 'Cerrar todas',
    });
    if (ok) {
      setSigningOutEverywhere(true);
      void signOutEverywhere();
    }
  }

  function fmtRelative(iso: string): string {
    const ms = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms < 0) return iso;
    const mins = Math.floor(ms / 60_000);
    if (mins < 1) return 'justo ahora';
    if (mins < 60) return `hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    return `hace ${days} d`;
  }

  async function confirmRemovePending(entry: QueuedMutation): Promise<void> {
    const ok = await confirmDestructive({
      title: 'Descartar cambio',
      message: `Se eliminará "${entry.label}" de la cola. Esta acción no se puede deshacer y la operación nunca llegará al servidor.`,
      confirmLabel: 'Descartar',
    });
    if (ok) void mutationQueue.remove(entry.id);
  }

  const roleLabel = user ? (ROLE_LABEL[user.role] ?? user.role) : '—';
  const initial = user?.email?.trim().charAt(0).toUpperCase() ?? '?';

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Perfil */}
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email ?? '—'}
            </Text>
            <View style={styles.roleChip}>
              <Icon
                name={user?.role === 'worker' ? 'account-hard-hat' : 'account-tie'}
                size={14}
                color={theme.colors.primary}
              />
              <Text style={styles.roleText}>{roleLabel}</Text>
            </View>
          </View>
        </View>
        {user?.isBlocked ? (
          // The backend already enforces blocking; this hint explains why
          // writes might fail. Read access can still be useful, so no sign-out.
          <View style={styles.blocked}>
            <Icon name="account-lock-outline" size={18} color={theme.colors.danger} />
            <Text style={[styles.blockedText, styles.flex]}>
              Tu cuenta está bloqueada. Contacta con el administrador.
            </Text>
          </View>
        ) : null}

        {/* Sincronización: only when there are queued offline changes. */}
        {pending.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle icon="cloud-sync-outline" title="Sincronización" />
            <OfflineBadge />
            <View style={styles.panel}>
              <Text style={styles.helper}>
                Estos cambios se guardaron sin conexión y aún no han llegado al
                servidor. Se reenvían automáticamente cuando recuperas internet.
              </Text>
              {pending.map((entry) => {
                const blocked = entry.attempts >= 5;
                return (
                  <View key={entry.id} style={styles.pendingRow}>
                    <IconCircle
                      name={blocked ? 'cloud-alert' : 'cloud-upload-outline'}
                      tone={blocked ? 'danger' : 'warning'}
                      size={36}
                    />
                    <View style={styles.flex}>
                      <Text style={styles.pendingLabel}>{entry.label}</Text>
                      <Text style={styles.pendingMeta}>
                        {entry.method} · {fmtRelative(entry.createdAt)}
                        {entry.attempts > 0
                          ? ` · ${entry.attempts} intento${entry.attempts === 1 ? '' : 's'}`
                          : ''}
                      </Text>
                      {entry.lastError ? (
                        <Text style={styles.pendingError} numberOfLines={2}>
                          {entry.lastError}
                        </Text>
                      ) : null}
                      <View style={styles.pendingActions}>
                        {blocked ? (
                          <PillButton
                            icon="refresh"
                            label="Reintentar"
                            onPress={() => void mutationQueue.retry(entry.id)}
                          />
                        ) : null}
                        <PillButton
                          icon="close"
                          label="Descartar"
                          variant="danger"
                          onPress={() => void confirmRemovePending(entry)}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Seguridad */}
        <View style={styles.section}>
          <SectionTitle icon="shield-lock-outline" title="Seguridad" />
          {passwordSuccess ? (
            <View style={styles.success}>
              <Icon name="check-circle-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.successText}>Contraseña actualizada correctamente.</Text>
            </View>
          ) : null}
          {!showPasswordForm ? (
            <ListRow
              icon="lock-reset"
              title="Cambiar contraseña"
              onPress={() => {
                setPasswordSuccess(false);
                setShowPasswordForm(true);
              }}
            />
          ) : (
            <View style={[styles.panel, styles.formPanel]}>
              <TextField
                label="Contraseña actual"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
              />
              <TextField
                label="Nueva contraseña"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <TextField
                label="Repite la nueva contraseña"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
              />
              {passwordError ? <Text style={styles.error}>{passwordError}</Text> : null}
              <View style={styles.formActions}>
                <PillButton
                  icon="close"
                  label="Cancelar"
                  onPress={() => {
                    resetPasswordForm();
                    setShowPasswordForm(false);
                  }}
                  disabled={savingPassword}
                  style={styles.flex}
                />
                <PillButton
                  icon="content-save-outline"
                  label="Guardar"
                  variant="primary"
                  onPress={handleSavePassword}
                  loading={savingPassword}
                  style={styles.flex}
                />
              </View>
            </View>
          )}
          <ListRow
            icon="devices"
            title="Cerrar todas las sesiones"
            meta="Si crees que alguien ha entrado en tu cuenta: invalida el acceso en todos los dispositivos, incluido este."
            metaLines={3}
            onPress={() => void confirmSignOutEverywhere()}
            loading={signingOutEverywhere}
            disabled={signingOut || exportingBackup}
          />
        </View>

        {/* Datos */}
        <View style={styles.section}>
          <SectionTitle icon="database-outline" title="Datos" />
          <ListRow
            icon="database-export-outline"
            title="Descargar mis datos"
            meta={
              exportingBackup && backupStage
                ? backupStage
                : 'Fincas, parcelas, campañas, actividades y tickets en un archivo JSON (fotos como enlaces).'
            }
            metaLines={3}
            onPress={() => void handleExportBackup()}
            loading={exportingBackup}
            disabled={signingOut || signingOutEverywhere}
          />
          {backupError ? <Text style={styles.error}>{backupError}</Text> : null}
        </View>

        {/* Privacidad */}
        <View style={styles.section}>
          <SectionTitle icon="shield-account-outline" title="Privacidad" />
          <ListRow
            icon="file-document-outline"
            title="Política de privacidad"
            meta="Qué datos guardamos, para qué y tus derechos."
            onPress={() => void Linking.openURL(URL_PRIVACIDAD)}
          />
          <ListRow
            icon="account-remove-outline"
            title="Borrar mi cuenta"
            meta="Borra tu cuenta y las fincas de las que eres dueño. No se puede deshacer."
            metaLines={3}
            onPress={() => navigation.navigate('BorrarCuenta')}
            disabled={signingOut || signingOutEverywhere || exportingBackup}
          />
        </View>

        {/* Ayuda */}
        <View style={styles.section}>
          <SectionTitle icon="help-circle-outline" title="Ayuda" />
          <ListRow
            icon="book-open-variant"
            title="Guías: cómo hacer…"
            meta="Apuntar un tratamiento, pasar un ticket al cuaderno, enviar a la Junta… y qué hacer si algo no está."
            metaLines={3}
            onPress={() => navigation.navigate('Ayuda')}
          />
          <ListRow
            icon="school-outline"
            title="Ver tutorial de nuevo"
            meta="Repasa en un minuto dónde está cada función de la app."
            onPress={() => navigation.navigate('Onboarding')}
          />
        </View>

        <PillButton
          icon="logout"
          label="Cerrar sesión"
          variant="danger"
          onPress={() => void confirmSignOut()}
          loading={signingOut}
          disabled={signingOutEverywhere || exportingBackup}
          style={styles.signOut}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  flex: { flex: 1, minWidth: 0 },
  section: { marginTop: theme.spacing.lg },

  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.display,
    fontSize: 24,
    color: theme.colors.primaryText,
  },
  email: {
    ...typography.headline,
    fontSize: 16,
    color: theme.colors.text,
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
  },
  roleText: {
    ...typography.label,
    fontSize: 12,
    color: theme.colors.primary,
  },
  blocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  blockedText: {
    ...typography.bodyMedium,
    color: theme.colors.danger,
    fontSize: 13,
  },

  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  formPanel: { paddingBottom: theme.spacing.md },
  helper: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginBottom: theme.spacing.sm,
  },
  formActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  error: {
    color: theme.colors.danger,
    marginBottom: theme.spacing.sm,
    fontSize: 13,
  },
  success: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.sm,
  },
  successText: {
    ...typography.bodyMedium,
    color: theme.colors.primary,
    fontSize: 13,
  },

  pendingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  pendingLabel: {
    ...typography.bodyMedium,
    color: theme.colors.text,
    fontSize: 14,
  },
  pendingMeta: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  pendingError: {
    ...typography.body,
    color: theme.colors.danger,
    fontSize: 12,
    marginTop: 2,
  },
  pendingActions: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },

  signOut: { marginTop: theme.spacing.xl, paddingVertical: 14 },
});
