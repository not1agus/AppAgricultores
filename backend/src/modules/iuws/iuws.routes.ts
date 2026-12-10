import { Router } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { iuwsController } from './iuws.controller';

/** Con sesión de Campolivo (se montan después de requireAuth). */
export const iuwsRoutes: Router = Router();
iuwsRoutes.post('/conectar', asyncHandler(iuwsController.iniciar));
iuwsRoutes.get('/conexion', asyncHandler(iuwsController.estado));
iuwsRoutes.delete('/conexion', asyncHandler(iuwsController.desconectar));

/** Públicas: las abre el navegador del agricultor, sin la sesión de Campolivo. */
export const iuwsIr = asyncHandler(iuwsController.ir);
export const iuwsCallback = asyncHandler(iuwsController.callback);
