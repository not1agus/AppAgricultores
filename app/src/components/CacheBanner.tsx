import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { formatCacheAge } from '@/services/offlineCache.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

/** Aviso de que la pantalla muestra datos guardados porque no hay conexión. */
export function CacheBanner({ savedAt }: { savedAt: string }): JSX.Element {
  return (
    <View style={styles.banner}>
      <MaterialCommunityIcons name="wifi-off" size={16} color={TEXT} />
      <Text style={styles.text}>Sin conexión · Datos guardados {formatCacheAge(savedAt)}</Text>
    </View>
  );
}

const TEXT = '#7A5000';

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFF3CD',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    marginBottom: theme.spacing.sm,
  },
  text: {
    ...typography.bodyMedium,
    color: TEXT,
    fontSize: 12,
  },
});
