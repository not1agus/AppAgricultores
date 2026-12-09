import { Router } from 'express';
import { requireAuth, validate } from '../../common/middleware';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { explotacionesController } from './explotaciones.controller';
import {
  createExplotacionSchema,
  explotacionIdParamsSchema,
  linkFincaSchema,
  medidasPreventivasSchema,
  medidasQuerySchema,
  sincronizarReaSchema,
  updateExplotacionSchema,
} from './explotaciones.types';

export const explotacionesRoutes: Router = Router();

explotacionesRoutes.use(requireAuth);

explotacionesRoutes.get('/', asyncHandler(explotacionesController.list));
explotacionesRoutes.post('/', validate(createExplotacionSchema, 'body'), asyncHandler(explotacionesController.create));
explotacionesRoutes.get('/:id', validate(explotacionIdParamsSchema, 'params'), asyncHandler(explotacionesController.getOne));
explotacionesRoutes.patch(
  '/:id',
  validate(explotacionIdParamsSchema, 'params'),
  validate(updateExplotacionSchema, 'body'),
  asyncHandler(explotacionesController.update),
);
explotacionesRoutes.post(
  '/:id/fincas',
  validate(explotacionIdParamsSchema, 'params'),
  validate(linkFincaSchema, 'body'),
  asyncHandler(explotacionesController.vincularFinca),
);
explotacionesRoutes.get(
  '/:id/medidas-preventivas',
  validate(explotacionIdParamsSchema, 'params'),
  validate(medidasQuerySchema, 'query'),
  asyncHandler(explotacionesController.getMedidas),
);
explotacionesRoutes.post(
  '/:id/medidas-preventivas',
  validate(explotacionIdParamsSchema, 'params'),
  validate(medidasPreventivasSchema, 'body'),
  asyncHandler(explotacionesController.setMedidas),
);
explotacionesRoutes.post(
  '/:id/sincronizar-rea',
  validate(explotacionIdParamsSchema, 'params'),
  validate(sincronizarReaSchema, 'body'),
  asyncHandler(explotacionesController.sincronizarRea),
);
