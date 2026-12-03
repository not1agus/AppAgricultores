import express from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createCors, resolveCorsOrigins, securityHeaders } from './security';

let server: Server | undefined;

async function start(allowed: string[]): Promise<string> {
  const app = express();
  app.use(securityHeaders, createCors(allowed));
  app.get('/x', (_req, res) => res.json({ ok: true }));
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe('resolveCorsOrigins', () => {
  it('en desarrollo, sin configurar, permite la web local de Expo', () => {
    expect(resolveCorsOrigins(undefined, 'development')).toEqual([
      'http://localhost:8081',
      'http://127.0.0.1:8081',
    ]);
  });

  it('en producción, sin configurar, no permite ninguna web', () => {
    expect(resolveCorsOrigins(undefined, 'production')).toEqual([]);
    expect(resolveCorsOrigins('  ', 'production')).toEqual([]);
  });

  it('lee una lista separada por comas', () => {
    expect(resolveCorsOrigins(' https://campolivo.es , https://app.campolivo.es ', 'production')).toEqual([
      'https://campolivo.es',
      'https://app.campolivo.es',
    ]);
  });

  it('rechaza lo que no sea un origen (con ruta, comodín o sin protocolo)', () => {
    expect(() => resolveCorsOrigins('https://campolivo.es/app', 'production')).toThrow(/CORS_ORIGINS/);
    expect(() => resolveCorsOrigins('*', 'production')).toThrow(/CORS_ORIGINS/);
    expect(() => resolveCorsOrigins('campolivo.es', 'production')).toThrow(/CORS_ORIGINS/);
  });
});

describe('createCors', () => {
  it('responde con el origen permitido', async () => {
    const base = await start(['https://campolivo.es']);
    const res = await fetch(`${base}/x`, { headers: { Origin: 'https://campolivo.es' } });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://campolivo.es');
  });

  it('no da permiso a otras webs', async () => {
    const base = await start(['https://campolivo.es']);
    const res = await fetch(`${base}/x`, { headers: { Origin: 'https://malo.example' } });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('deja pasar peticiones sin Origin (la app móvil)', async () => {
    const base = await start([]);
    const res = await fetch(`${base}/x`);
    expect(res.status).toBe(200);
  });
});

describe('securityHeaders', () => {
  it('añade las cabeceras de seguridad', async () => {
    const base = await start([]);
    const res = await fetch(`${base}/x`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('strict-transport-security')).toMatch(/max-age=/);
    expect(res.headers.get('x-frame-options')).not.toBeNull();
    expect(res.headers.get('x-powered-by')).toBeNull();
  });
});
