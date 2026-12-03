import express, { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { errorHandler } from './errorHandler';
import { createRateLimiter, RATE_RULES, RateRule } from './rateLimit';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function rule(overrides: Partial<RateRule> = {}): RateRule {
  return { windowMs: MINUTE, limit: 2, by: 'user', code: 'X', message: 'Demasiadas.', ...overrides };
}

/** Pone req.user a partir de la cabecera x-test-user (como haría requireAuth). */
function fakeAuth(req: Request, _res: Response, next: NextFunction): void {
  const id = req.header('x-test-user');
  if (id) req.user = { id } as Request['user'];
  next();
}

let server: Server | undefined;

async function start(mount: (app: express.Express) => void): Promise<string> {
  const app = express();
  mount(app);
  app.use(errorHandler);
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function ok(_req: Request, res: Response): void {
  res.json({ success: true });
}

type ErrorBody = { success: boolean; error: { code: string; message: string } };

async function hit(url: string, user?: string): Promise<globalThis.Response> {
  return fetch(url, { headers: user ? { 'x-test-user': user } : {} });
}

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe('createRateLimiter', () => {
  it('responde 429 con el código y el mensaje de la regla al pasar el tope', async () => {
    const base = await start((app) => app.get('/x', fakeAuth, createRateLimiter(rule()), ok));
    expect((await hit(`${base}/x`, 'u1')).status).toBe(200);
    expect((await hit(`${base}/x`, 'u1')).status).toBe(200);
    const third = await hit(`${base}/x`, 'u1');
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).not.toBeNull();
    const body = (await third.json()) as ErrorBody;
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('X');
    expect(body.error.message).toBe('Demasiadas.');
  });

  it('cuenta por usuario: otro usuario no se ve afectado', async () => {
    const base = await start((app) => app.get('/x', fakeAuth, createRateLimiter(rule()), ok));
    await hit(`${base}/x`, 'u1');
    await hit(`${base}/x`, 'u1');
    expect((await hit(`${base}/x`, 'u1')).status).toBe(429);
    expect((await hit(`${base}/x`, 'u2')).status).toBe(200);
  });

  it('sin usuario cuenta por IP y no lanza', async () => {
    const base = await start((app) => app.get('/x', fakeAuth, createRateLimiter(rule()), ok));
    expect((await hit(`${base}/x`)).status).toBe(200);
    expect((await hit(`${base}/x`)).status).toBe(200);
    expect((await hit(`${base}/x`)).status).toBe(429);
  });

  it('el tope diario corta aunque el de minuto esté libre', async () => {
    const chain: RequestHandler[] = [
      createRateLimiter(rule({ limit: 5, code: 'MINUTO' })),
      createRateLimiter(rule({ limit: 2, windowMs: DAY, code: 'DIA' })),
    ];
    const base = await start((app) => app.get('/x', fakeAuth, ...chain, ok));
    await hit(`${base}/x`, 'u1');
    await hit(`${base}/x`, 'u1');
    const third = await hit(`${base}/x`, 'u1');
    expect(third.status).toBe(429);
    expect(((await third.json()) as ErrorBody).error.code).toBe('DIA');
  });

  it('/api/health no cuenta', async () => {
    const base = await start((app) => {
      app.use('/api', createRateLimiter(rule({ by: 'ip', limit: 1 })));
      app.get('/api/health', ok);
      app.get('/api/otra', ok);
    });
    expect((await hit(`${base}/api/health`)).status).toBe(200);
    expect((await hit(`${base}/api/health`)).status).toBe(200);
    expect((await hit(`${base}/api/otra`)).status).toBe(200);
    expect((await hit(`${base}/api/otra`)).status).toBe(429);
  });
});

describe('RATE_RULES', () => {
  it('tiene los valores del spec', () => {
    const summary = Object.fromEntries(
      Object.entries(RATE_RULES).map(([k, r]) => [k, [r.by, r.limit, r.windowMs]]),
    );
    expect(summary).toEqual({
      ip: ['ip', 600, MINUTE],
      user: ['user', 300, MINUTE],
      aiMinute: ['user', 10, MINUTE],
      aiDay: ['user', 50, DAY],
      ocrWindow: ['user', 20, 10 * MINUTE],
      ocrDay: ['user', 200, DAY],
      sigpac: ['user', 30, MINUTE],
    });
  });
});
