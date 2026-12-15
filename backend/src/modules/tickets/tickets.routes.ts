import { Router } from 'express';
import { requireAuth, validate } from '../../common/middleware';
import { ocrLimiters } from '../../common/middleware/rateLimit';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { ticketsController } from './tickets.controller';
import {
  apuntarCuadernoSchema,
  confirmTicketSchema,
  createTicketSchema,
  listTicketsQuerySchema,
  ticketIdParamsSchema,
  updateTicketSchema,
} from './tickets.types';

export const ticketsRoutes: Router = Router();

ticketsRoutes.use(requireAuth);

ticketsRoutes.get(
  '/',
  validate(listTicketsQuerySchema, 'query'),
  asyncHandler(ticketsController.list),
);

ticketsRoutes.post(
  '/',
  ...ocrLimiters,
  validate(createTicketSchema, 'body'),
  asyncHandler(ticketsController.create),
);

ticketsRoutes.get(
  '/:id',
  validate(ticketIdParamsSchema, 'params'),
  asyncHandler(ticketsController.getOne),
);

ticketsRoutes.patch(
  '/:id',
  validate(ticketIdParamsSchema, 'params'),
  validate(updateTicketSchema, 'body'),
  asyncHandler(ticketsController.update),
);

ticketsRoutes.post(
  '/:id/rescan',
  validate(ticketIdParamsSchema, 'params'),
  ...ocrLimiters,
  asyncHandler(ticketsController.rescan),
);

ticketsRoutes.post(
  '/:id/confirm',
  validate(ticketIdParamsSchema, 'params'),
  validate(confirmTicketSchema, 'body'),
  asyncHandler(ticketsController.confirm),
);

ticketsRoutes.delete(
  '/:id',
  validate(ticketIdParamsSchema, 'params'),
  asyncHandler(ticketsController.remove),
);

ticketsRoutes.get(
  '/:id/cuaderno',
  validate(ticketIdParamsSchema, 'params'),
  asyncHandler(ticketsController.propuestaCuaderno),
);

ticketsRoutes.post(
  '/:id/cuaderno',
  validate(ticketIdParamsSchema, 'params'),
  validate(apuntarCuadernoSchema, 'body'),
  asyncHandler(ticketsController.apuntarEnCuaderno),
);
