import { Router } from 'express';
import { requireAuth, validate } from '../../common/middleware';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { cueController } from './cue.controller';
import { cueIdParamsSchema } from './cue.types';

export const cueRoutes: Router = Router();

cueRoutes.use(requireAuth);

cueRoutes.get('/actividades/:id', validate(cueIdParamsSchema, 'params'), asyncHandler(cueController.estadoActividad));
cueRoutes.get('/explotaciones/:id/resumen', validate(cueIdParamsSchema, 'params'), asyncHandler(cueController.resumenExplotacion));
cueRoutes.get('/actividades/:id/propuesta', validate(cueIdParamsSchema, 'params'), asyncHandler(cueController.propuesta));
