import { Router } from 'express';
import { requireAuth, validate } from '../../common/middleware';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { catalogosController } from './catalogos.controller';
import { catalogosQuerySchema } from './catalogos.types';

export const catalogosRoutes: Router = Router();

catalogosRoutes.use(requireAuth);

catalogosRoutes.get('/', validate(catalogosQuerySchema, 'query'), asyncHandler(catalogosController.getCatalogos));
catalogosRoutes.get('/siex', asyncHandler(catalogosController.getSiex));
