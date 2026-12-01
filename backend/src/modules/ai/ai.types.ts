import { z } from 'zod';

export const chatMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z.string().min(1).max(4000),
});

export const chatRequestSchema = z
  .object({
    fincaId: z.string().uuid(),
    message: z.string().min(1).max(2000),
    history: z.array(chatMessageSchema).max(20).optional(),
  })
  .strict();

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export interface ChatResponse {
  reply: string;
}

export interface CdeReviewResponse {
  review: string;
}

export type AiLimitReason = 'credito' | 'cupo';

/**
 * Gemini responde 402 cuando se acaba el crédito prepago del proyecto y 429
 * (RESOURCE_EXHAUSTED) cuando se supera el límite de uso. null = otro fallo.
 */
export function aiLimitReason(err: unknown): AiLimitReason | null {
  if (!(err instanceof Error)) return null;
  const status = (err as { status?: unknown }).status;
  if (status === 402 || /\b402\b|prepayment credits/i.test(err.message)) return 'credito';
  if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED|exceeded your current quota/i.test(err.message)) {
    return 'cupo';
  }
  return null;
}
