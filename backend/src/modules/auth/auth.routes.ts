import { Router } from 'express';
import { requireAuth, validate } from '../../common/middleware';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authController } from './auth.controller';
import { borrarCuentaSchema } from './auth.types';

export const authRoutes: Router = Router();

authRoutes.get('/me', requireAuth, asyncHandler(authController.me));
authRoutes.get('/cuenta/borrado', requireAuth, asyncHandler(authController.resumenBorrado));
authRoutes.delete('/cuenta', requireAuth, validate(borrarCuentaSchema, 'body'), asyncHandler(authController.borrarCuenta));
