import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Chip } from '@/components/Chip';
import { IconCircle, IconName } from '@/components/IconCircle';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { SectionTitle } from '@/components/SectionTitle';
import { TextField } from '@/components/TextField';
import type { MainStackParamList } from '@/navigation/types';
import { Member, MemberRole, membersService } from '@/services/members.service';
import { useAuthStore } from '@/store/useAuthStore';
import { theme } from '@/theme';
import { typography } from '@/typography';
import { confirmDestructive } from '@/utils/confirm';

type Props = NativeStackScreenProps<MainStackParamList, 'FincaMembers'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function FincaMembersScreen({ route }: Props): JSX.Element {
  const { fincaId } = route.params;
  const currentUserId = useAuthStore((s) => s.user?.id ?? null);

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add form state
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<MemberRole>('worker');
  const [adding, setAdding] = useState(false);

  // Row-level busy tracking so one row's spinner doesn't block the others.
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const me = useMemo(
    () => members.find((m) => m.userId === currentUserId) ?? null,
    [members, currentUserId],
  );
  const canManage = me?.role === 'owner';

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      setMembers(await membersService.list(fincaId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando miembros');
    }
  }, [fincaId]);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  async function onAdd(): Promise<void> {
    const email = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setError('Email inválido.');
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const created = await membersService.add({
        fincaId,
        email,
        role: newRole,
      });
      setMembers((prev) => [...prev, created]);
      setNewEmail('');
      setNewRole('worker');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo añadir');
    } finally {
      setAdding(false);
    }
  }

  async function toggleRole(member: Member): Promise<void> {
    if (busyUserId) return;
    const nextRole: MemberRole =
      member.role === 'owner' ? 'worker' : 'owner';
    setBusyUserId(member.userId);
    setError(null);
    try {
      const updated = await membersService.updateRole(
        fincaId,
        member.userId,
        nextRole,
      );
      setMembers((prev) =>
        prev.map((m) => (m.userId === updated.userId ? updated : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el rol');
    } finally {
      setBusyUserId(null);
    }
  }

  async function confirmRemove(member: Member): Promise<void> {
    const ok = await confirmDestructive({
      title: 'Quitar miembro',
      message: `¿Quitar a ${member.email} de la finca? Perderá el acceso inmediatamente.`,
      confirmLabel: 'Quitar',
    });
    if (ok) void doRemove(member);
  }

  async function doRemove(member: Member): Promise<void> {
    if (busyUserId) return;
    setBusyUserId(member.userId);
    setError(null);
    try {
      await membersService.remove(fincaId, member.userId);
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar');
    } finally {
      setBusyUserId(null);
    }
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={members}
        keyExtractor={(m) => m.userId}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        // Element, not component: keeps the email input focused while typing.
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Miembros</Text>
            <Text style={styles.subtitle}>
              {canManage
                ? 'Añade trabajadores por email para que puedan acceder a esta finca.'
                : 'Sólo los dueños pueden gestionar miembros.'}
            </Text>

            {canManage ? (
              <View style={styles.addCard}>
                <View style={styles.addHeader}>
                  <IconCircle name="account-plus-outline" />
                  <Text style={styles.addTitle}>Añadir miembro</Text>
                </View>
                <TextField
                  label="Email del nuevo miembro"
                  value={newEmail}
                  onChangeText={(v) => {
                    setNewEmail(v);
                    setError(null);
                  }}
                  placeholder="correo@dominio.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />
                <Text style={styles.label}>Rol</Text>
                <View style={styles.chipsRow}>
                  {(['worker', 'owner'] as MemberRole[]).map((r) => (
                    <Chip
                      key={r}
                      icon={ROLE_ICON[r]}
                      label={ROLE_LABEL[r]}
                      selected={r === newRole}
                      onPress={() => setNewRole(r)}
                      onCard
                    />
                  ))}
                </View>
                <PillButton
                  icon="account-plus-outline"
                  label="Añadir"
                  variant="primary"
                  onPress={() => void onAdd()}
                  loading={adding}
                />
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <SectionTitle icon="account-group-outline" title={`Con acceso (${members.length})`} />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <IconCircle name="account-group-outline" size={64} />
            <Text style={styles.emptyText}>Aún no hay miembros.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isSelf = item.userId === currentUserId;
          const rowBusy = busyUserId === item.userId;
          return (
            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {item.email.trim().charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.email} numberOfLines={1}>
                    {item.email}
                    {isSelf ? ' (tú)' : ''}
                  </Text>
                  <View style={styles.roleRow}>
                    <Icon name={ROLE_ICON[item.role]} size={13} color={theme.colors.textMuted} />
                    <Text style={styles.role}>{ROLE_LABEL[item.role]}</Text>
                  </View>
                </View>
                {rowBusy ? <ActivityIndicator color={theme.colors.primary} /> : null}
              </View>
              {canManage && !isSelf ? (
                <View style={styles.rowActions}>
                  <PillButton
                    icon={item.role === 'owner' ? 'account-hard-hat' : 'account-tie'}
                    label={item.role === 'owner' ? 'Pasar a trabajador' : 'Hacer dueño'}
                    onPress={() => void toggleRole(item)}
                    disabled={rowBusy}
                    style={styles.flex}
                  />
                  <PillButton
                    icon="account-remove-outline"
                    label="Quitar"
                    variant="danger"
                    onPress={() => void confirmRemove(item)}
                    disabled={rowBusy}
                  />
                </View>
              ) : null}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const ROLE_LABEL: Record<MemberRole, string> = {
  owner: 'Dueño',
  worker: 'Trabajador',
};

const ROLE_ICON: Record<MemberRole, IconName> = {
  owner: 'account-tie',
  worker: 'account-hard-hat',
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  listContent: { gap: theme.spacing.sm, paddingBottom: theme.spacing.xl },
  title: {
    ...typography.display,
    fontSize: 26,
    color: theme.colors.text,
  },
  subtitle: {
    ...typography.body,
    color: theme.colors.textMuted,
    marginTop: 2,
    marginBottom: theme.spacing.md,
  },
  addCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  addHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  addTitle: {
    ...typography.headline,
    fontSize: 16,
    color: theme.colors.text,
  },
  label: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 12,
    marginBottom: theme.spacing.xs,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.headline,
    fontSize: 16,
    color: theme.colors.primary,
  },
  email: {
    ...typography.bodyMedium,
    fontSize: 15,
    color: theme.colors.text,
  },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  role: {
    ...typography.body,
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  rowActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  empty: { alignItems: 'center', marginTop: theme.spacing.lg, gap: theme.spacing.md },
  emptyText: {
    ...typography.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  error: {
    color: theme.colors.danger,
    marginBottom: theme.spacing.md,
  },
});
