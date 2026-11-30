import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SearchField } from '@/components/SearchField';
import type { SiexCatalogoItem } from '@/services/catalogos.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

/** Minúsculas y sin tildes, para buscar "fenologico" y encontrar "Fenológico". */
function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Selector de códigos de un catálogo oficial SIEX. Nunca elige nada por su
 * cuenta: sin catálogo cargado solo muestra el aviso y deja el campo vacío.
 */
export function CatalogPicker({
  label,
  items,
  value,
  onChange,
  multiple = false,
  loading = false,
  optional = false,
  emptyText = 'Catálogos oficiales sin cargar',
}: {
  label: string;
  items: SiexCatalogoItem[];
  value: number[];
  onChange: (v: number[]) => void;
  multiple?: boolean;
  loading?: boolean;
  optional?: boolean;
  /** Texto cuando no hay catálogo (sin cargar o sin conexión). */
  emptyText?: string;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const byCodigo = useMemo(() => new Map(items.map((i) => [i.codigo, i])), [items]);
  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return items;
    return items.filter(
      (i) => normalize(i.descripcion).includes(q) || String(i.codigo).startsWith(q),
    );
  }, [items, query]);

  const unavailable = items.length === 0 && !loading;

  function chipLabel(codigo: number): string {
    const item = byCodigo.get(codigo);
    return item ? `${codigo} · ${item.descripcion}` : `Código ${codigo}`;
  }

  function pick(codigo: number): void {
    if (!multiple) {
      onChange(value[0] === codigo ? [] : [codigo]);
      setOpen(false);
      return;
    }
    onChange(value.includes(codigo) ? value.filter((c) => c !== codigo) : [...value, codigo]);
  }

  function close(): void {
    setOpen(false);
    setQuery('');
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        {label}
        {optional ? <Text style={styles.optional}> (opcional)</Text> : null}
      </Text>

      {value.length > 0 ? (
        <View style={styles.chips}>
          {value.map((c) => (
            <Chip
              key={c}
              label={chipLabel(c)}
              selected
              onCard
              onPress={() => onChange(value.filter((v) => v !== c))}
            />
          ))}
        </View>
      ) : null}

      {unavailable ? (
        <View style={styles.notice}>
          <MaterialCommunityIcons
            name="database-off-outline"
            size={16}
            color={theme.colors.textMuted}
          />
          <Text style={styles.noticeText}>{emptyText}</Text>
        </View>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={`Elegir ${label}`}
          style={styles.open}
        >
          <MaterialCommunityIcons
            name={value.length > 0 && !multiple ? 'swap-horizontal' : 'plus'}
            size={18}
            color={theme.colors.primary}
          />
          <Text style={styles.openText}>
            {loading
              ? 'Cargando catálogo…'
              : value.length > 0 && !multiple
                ? 'Cambiar'
                : 'Elegir de la lista oficial'}
          </Text>
        </Pressable>
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <SearchField value={query} onChangeText={setQuery} placeholder="Buscar por nombre o código" />
            <FlatList
              data={filtered}
              keyExtractor={(i) => String(i.codigo)}
              keyboardShouldPersistTaps="handled"
              style={styles.list}
              ListEmptyComponent={<Text style={styles.noticeText}>Sin resultados.</Text>}
              renderItem={({ item }) => {
                const selected = value.includes(item.codigo);
                return (
                  <Pressable
                    onPress={() => pick(item.codigo)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.item, selected && styles.itemSelected]}
                  >
                    <Text style={styles.itemCode}>{item.codigo}</Text>
                    <Text style={styles.itemText}>{item.descripcion}</Text>
                    {selected ? (
                      <MaterialCommunityIcons name="check" size={18} color={theme.colors.primary} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
            <Button title={multiple ? 'Listo' : 'Cerrar'} icon="check" onPress={close} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: theme.spacing.md },
  label: {
    ...typography.label,
    color: theme.colors.textMuted,
    fontSize: 13,
    marginBottom: theme.spacing.xs,
  },
  optional: { ...typography.body, fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, marginBottom: theme.spacing.xs },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(62, 82, 25, 0.10)',
  },
  openText: { ...typography.bodyMedium, color: theme.colors.primary, fontSize: 14 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  noticeText: { ...typography.body, color: theme.colors.textMuted, fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    padding: theme.spacing.md,
    maxHeight: '85%',
  },
  sheetTitle: {
    ...typography.display,
    fontSize: 18,
    color: theme.colors.text,
    marginBottom: theme.spacing.sm,
  },
  list: { marginBottom: theme.spacing.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  itemSelected: { backgroundColor: 'rgba(62, 82, 25, 0.10)' },
  itemCode: { ...typography.bodyMedium, color: theme.colors.textMuted, fontSize: 13, minWidth: 36 },
  itemText: { ...typography.body, flex: 1, color: theme.colors.text, fontSize: 15 },
});
