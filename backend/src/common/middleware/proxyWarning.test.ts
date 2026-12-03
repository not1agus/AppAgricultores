import type { NextFunction, Request, Response } from 'express';
import { createProxyWarning } from './proxyWarning';

function req(headers: Record<string, string> = {}): Request {
  return { headers } as unknown as Request;
}

describe('createProxyWarning', () => {
  it('avisa una sola vez si llega X-Forwarded-For y TRUST_PROXY es 0', () => {
    const warn = jest.fn();
    const next = jest.fn() as NextFunction;
    const mw = createProxyWarning(0, warn);

    mw(req({ 'x-forwarded-for': '1.2.3.4' }), {} as Response, next);
    mw(req({ 'x-forwarded-for': '5.6.7.8' }), {} as Response, next);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/TRUST_PROXY/);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('no avisa si TRUST_PROXY está configurado', () => {
    const warn = jest.fn();
    createProxyWarning(1, warn)(req({ 'x-forwarded-for': '1.2.3.4' }), {} as Response, jest.fn());
    expect(warn).not.toHaveBeenCalled();
  });

  it('no avisa si no hay proxy delante', () => {
    const warn = jest.fn();
    createProxyWarning(0, warn)(req(), {} as Response, jest.fn());
    expect(warn).not.toHaveBeenCalled();
  });
});
