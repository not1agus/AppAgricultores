import { aiLimitReason } from './ai.types';

const geminiError = (status: number, text: string): Error =>
  Object.assign(new Error(`[GoogleGenerativeAI Error]: Error fetching from https://x: ${text}`), {
    status,
  });

describe('aiLimitReason', () => {
  it('detecta el crédito prepago agotado (402)', () => {
    const err = geminiError(402, '[402 Payment Required] Your prepayment credits are depleted.');
    expect(aiLimitReason(err)).toBe('credito');
  });

  it('detecta el límite de uso (429) por su status', () => {
    expect(aiLimitReason(geminiError(429, 'fallo'))).toBe('cupo');
  });

  it('detecta el límite de uso por el texto del error', () => {
    expect(
      aiLimitReason(new Error('[429 Too Many Requests] You exceeded your current quota')),
    ).toBe('cupo');
    expect(aiLimitReason(new Error('RESOURCE_EXHAUSTED'))).toBe('cupo');
  });

  it('no confunde otros fallos con un límite', () => {
    expect(aiLimitReason(geminiError(404, 'Not found'))).toBeNull();
    expect(aiLimitReason(new Error('timeout'))).toBeNull();
    expect(aiLimitReason('raro')).toBeNull();
  });
});
