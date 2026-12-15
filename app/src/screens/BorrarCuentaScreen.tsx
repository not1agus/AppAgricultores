import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ErrorBox } from '@/components/ErrorBox';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { authService, ResumenBorrado } from '@/services/auth.service';
import { useAuthStore } from '@/store/useAuthStore';
import { theme } from '@/theme';
import { typography } from '@/typography';

const PALABRA = 'BORRAR';

function personas(n: number): string {
  return n === 1 ? '1 persona más dejará de verla' : `${n} personas más dejarán de verla`;
}

export function BorrarCuentaScreen(): JSX.Element {
  const borrarCuenta = useAuthStore((s) => s.borrarCuenta);
  const [resumen, setResumen] = useState<ResumenBorrado | null>(null);
  const [errorResumen, setErrorResumen] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authService
      .resumenBorrado()
      .then(setResumen)
      .catch((e: unknown) => setErrorResumen(e instanceof Error ? e.message : 'No se ha podido cargar.'));
  }, []);

  async function borrar(): Promise<void> {
    if (texto.trim() !== PALABRA || borrando) return;
    setError(null);
    setBorrando(true);
    try {
      // Al terminar, la app vuelve sola a la pantalla de entrada.
      await borrarCuenta();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido borrar la cuenta.');
      setBorrando(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.aviso}>
          <Icon name="alert-outline" size={20} color={theme.colors.danger} />
          <Text style={[styles.avisoTexto, styles.flex]}>
            Se borra en el momento y no se puede deshacer. Si quieres guardar una copia, antes ve a Ajustes → Descargar mis
            datos.
          </Text>
        </View>

        <Text style={styles.titulo}>Se borrará</Text>
        {errorResumen ? <ErrorBox message={errorResumen} /> : null}
        {!resumen && !errorResumen ? <ActivityIndicator color={theme.colors.primary} style={styles.cargando} /> : null}
        {resumen ? (
          <View style={styles.panel}>
            <Text style={styles.linea}>• Tu cuenta y tu acceso a Campolivo.</Text>
            {resumen.fincas.length === 0 ? (
              <Text style={styles.linea}>• No eres dueño de ninguna finca.</Text>
            ) : (
              resumen.fincas.map((f) => (
                <Text key={f.id} style={styles.linea}>
                  • La finca «{f.name}» con todo lo que tiene
                  {f.otrosMiembros > 0 ? ` (${personas(f.otrosMiembros)})` : ''}.
                </Text>
              ))
            )}
            {resumen.explotaciones > 0 ? (
              <Text style={styles.linea}>
                • {resumen.explotaciones === 1 ? 'Tu explotación' : `Tus ${resumen.explotaciones} explotaciones`} y tu conexión
                con la Junta.
              </Text>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.titulo}>Se quedará</Text>
        <View style={styles.panel}>
          <Text style={styles.linea}>
            • Lo que apuntaste en fincas de otras personas: forma parte de su cuaderno y aparecerá como hecho por «usuario
            eliminado».
          </Text>
          <Text style={styles.linea}>• Lo que ya enviaste al Cuaderno Digital de la Junta, que es el registro oficial.</Text>
        </View>

        <TextField
          label={`Escribe ${PALABRA} para confirmar`}
          value={texto}
          onChangeText={setTexto}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {error ? <ErrorBox message={error} /> : null}
        <PillButton
          icon="account-remove-outline"
          label="Borrar mi cuenta para siempre"
          variant="danger"
          onPress={() => void borrar()}
          loading={borrando}
          disabled={texto.trim() !== PALABRA}
          style={styles.boton}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: theme.spacing.xl },
  flex: { flex: 1, minWidth: 0 },
  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(178, 59, 59, 0.08)',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  avisoTexto: { ...typography.bodyMedium, color: theme.colors.danger, fontSize: 13 },
  titulo: { ...typography.headline, fontSize: 16, color: theme.colors.text, marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm },
  cargando: { marginVertical: theme.spacing.md },
  panel: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: 6,
    marginBottom: theme.spacing.sm,
  },
  linea: { ...typography.body, color: theme.colors.text, fontSize: 14 },
  boton: { marginTop: theme.spacing.md, paddingVertical: 14 },
});
