import type { NextFunction, Request, Response } from 'express';

jest.mock('../../modules/auth/auth.service', () => ({
  authService: { verifyAccessToken: jest.fn() },
}));

import { authService } from '../../modules/auth/auth.service';
import { requireAuth } from './auth';

describe('requireAuth', () => {
  it('no vuelve a comprobar la sesión si ya hay usuario', async () => {
    const req = {
      headers: { authorization: 'Bearer abc' },
      user: { id: 'u1' },
    } as unknown as Request;
    const next = jest.fn() as NextFunction;

    await requireAuth(req, {} as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(authService.verifyAccessToken).not.toHaveBeenCalled();
  });
});
