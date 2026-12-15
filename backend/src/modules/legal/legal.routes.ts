import { Router } from 'express';
import { legalController } from './legal.controller';

/** Páginas públicas (sin sesión) que piden Google Play y el RGPD: api.campolivo.es/privacidad y /borrar-cuenta. */
export const legalRoutes: Router = Router();

legalRoutes.get('/privacidad', legalController.privacidad);
legalRoutes.get('/borrar-cuenta', legalController.borrarCuenta);
