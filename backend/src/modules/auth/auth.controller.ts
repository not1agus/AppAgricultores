import { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import { authService } from './auth.service';
import { MeResponse } from './auth.types';

export const authController = {
  async me(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
    }
    const body: MeResponse = {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      isBlocked: req.user.isBlocked,
    };
    res.json({ success: true, data: body });
  },

  async resumenBorrado(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
    }
    const data = await authService.resumenBorrado(req.user.id);
    res.json({ success: true, data });
  },

  async borrarCuenta(req: Request, res: Response): Promise<void> {
    if (!req.user) {
      throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
    }
    await authService.borrarCuenta(req.user.id);
    res.json({ success: true, data: { borrada: true } });
  },
};
