import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { IconCircle, IconName } from '@/components/IconCircle';
import { Screen } from '@/components/Screen';
import { focusedBorder, useInputFocus, webOutlineReset } from '@/components/useInputFocus';
import type { MainStackParamList } from '@/navigation/types';
import { ChatMessage, aiService } from '@/services/ai.service';
import { theme } from '@/theme';
import { typography } from '@/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'AiAssistant'>;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  error?: boolean;
}

// ─── Suggested prompts ────────────────────────────────────────────────────────

const SUGGESTIONS: Array<{ icon: IconName; text: string }> = [
  { icon: 'timer-sand', text: '¿Cuándo puedo cosechar tras el último tratamiento?' },
  { icon: 'clipboard-list-outline', text: '¿Qué campos son obligatorios en el CUE?' },
  { icon: 'spray', text: 'Revisa mis registros fitosanitarios recientes' },
  { icon: 'card-account-details-outline', text: '¿Qué es el carnet ROPO y es obligatorio?' },
];

// ─── Components ───────────────────────────────────────────────────────────────

function AiAvatar(): JSX.Element {
  return (
    <View style={styles.avatar}>
      <Icon name="creation" size={16} color={theme.colors.primaryText} />
    </View>
  );
}

function MessageBubble({ msg }: { msg: Message }): JSX.Element {
  const isUser = msg.role === 'user';
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowModel]}>
      {!isUser && <AiAvatar />}
      <View
        style={[
          styles.bubble,
          isUser ? styles.bubbleUser : styles.bubbleModel,
          msg.error && styles.bubbleError,
        ]}
      >
        {msg.error ? (
          <View style={styles.errorRow}>
            <Icon name="alert-circle-outline" size={16} color={theme.colors.danger} />
            <Text style={[styles.bubbleText, styles.bubbleTextError]}>{msg.text}</Text>
          </View>
        ) : (
          <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextModel]}>
            {msg.text}
          </Text>
        )}
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function AiAssistantScreen({ route }: Props): JSX.Element {
  const { fincaId, fincaName } = route.params;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const inputFocus = useInputFocus();
  const flatListRef = useRef<FlatList>(null);

  const historyForApi: ChatMessage[] = messages
    .filter((m) => !m.error)
    .map((m) => ({ role: m.role, text: m.text }));

  async function send(text: string): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: Message = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);

    try {
      const { reply } = await aiService.chat(fincaId, trimmed, historyForApi);
      const modelMsg: Message = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: reply,
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      const errMsg: Message = {
        id: `e_${Date.now()}`,
        role: 'model',
        text:
          err instanceof Error && err.message
            ? `No pude responder: ${err.message}`
            : 'Error al conectar con el asistente. Comprueba tu conexión.',
        error: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
    }
  }

  const showSuggestions = messages.length === 0;
  const canSend = input.trim().length > 0 && !loading;

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={80}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            showSuggestions ? (
              <View style={styles.welcomeWrap}>
                <IconCircle name="creation" size={64} />
                <Text style={styles.welcomeTitle}>Asistente CampoLivo</Text>
                <Text style={styles.welcomeSub}>
                  Pregúntame sobre normativa fitosanitaria, el Cuaderno Digital
                  (CUE/SIEX) o tus datos de {fincaName}.
                </Text>
                <View style={styles.suggestionsWrap}>
                  {SUGGESTIONS.map((s) => (
                    <Pressable
                      key={s.text}
                      onPress={() => void send(s.text)}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
                    >
                      <Icon name={s.icon} size={18} color={theme.colors.primary} />
                      <Text style={styles.suggestionText}>{s.text}</Text>
                      <Icon name="arrow-top-right" size={16} color={theme.colors.textMuted} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null
          }
          ListFooterComponent={
            loading ? (
              <View style={styles.typingRow}>
                <AiAvatar />
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <Text style={styles.typingText}>Pensando…</Text>
                </View>
              </View>
            ) : null
          }
        />

        <View style={styles.inputBar}>
          <TextInput
            style={[
              styles.textInput,
              webOutlineReset,
              inputFocus.focused ? focusedBorder(theme.spacing.md) : null,
            ]}
            onFocus={inputFocus.onFocus}
            onBlur={inputFocus.onBlur}
            value={input}
            onChangeText={setInput}
            placeholder="Escribe tu consulta…"
            placeholderTextColor={theme.colors.textMuted}
            multiline
            maxLength={2000}
            editable={!loading}
            onSubmitEditing={() => void send(input)}
            returnKeyType="send"
          />
          <Pressable
            onPress={() => void send(input)}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
          >
            <Icon name="send" size={20} color={theme.colors.primaryText} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },

  list: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    flexGrow: 1,
  },

  // Welcome / suggestions
  welcomeWrap: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  welcomeTitle: {
    ...typography.display,
    fontSize: 22,
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  welcomeSub: {
    ...typography.body,
    fontSize: 14,
    color: theme.colors.textMuted,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
  suggestionsWrap: { alignSelf: 'stretch', gap: theme.spacing.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
  },
  suggestionText: {
    ...typography.bodyMedium,
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
  },

  // Bubbles
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.sm,
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
  },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubbleRowModel: { justifyContent: 'flex-start' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 6,
  },
  bubbleModel: {
    backgroundColor: theme.colors.surface,
    borderBottomLeftRadius: 6,
  },
  bubbleError: { backgroundColor: 'rgba(178, 59, 59, 0.08)' },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  bubbleText: { ...typography.body, fontSize: 14, lineHeight: 20 },
  bubbleTextUser: { color: theme.colors.primaryText },
  bubbleTextModel: { color: theme.colors.text },
  bubbleTextError: { color: theme.colors.danger, flexShrink: 1 },

  // Typing indicator
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderBottomLeftRadius: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
  },
  typingText: {
    ...typography.body,
    fontSize: 13,
    color: theme.colors.textMuted,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceLow,
    gap: theme.spacing.sm,
  },
  textInput: {
    ...typography.body,
    flex: 1,
    backgroundColor: theme.colors.surface,
    // DESIGN.md "ghost border" for inputs: outline_variant at 20% opacity.
    borderWidth: 1,
    borderColor: 'rgba(197, 200, 184, 0.2)',
    borderRadius: theme.radius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: theme.colors.text,
    maxHeight: 120,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendBtnDisabled: { opacity: 0.4 },
});
