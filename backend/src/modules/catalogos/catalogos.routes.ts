import { Router } from 'express';
import { requireAuth } from '../../common/middleware';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { catalogosController } from './catalogos.controller';

export const catalogosRoutes: Router = Router();

catalogosRoutes.use(requireAuth);

catalogosRoutes.get('/siex', asyncHandler(catalogosController.getSiex));
