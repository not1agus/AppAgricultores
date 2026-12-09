import { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import { explotacionesService } from './explotaciones.service';
import type {
  CreateExplotacionInput,
  LinkFincaInput,
  MedidasPreventivasInput,
  SincronizarReaInput,
  UpdateExplotacionInput,
} from './explotaciones.types';

function requireUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
  return req.user.id;
}

export const explotacionesController = {
  async list(req: Request, res: Response): Promise<void> {
    const data = await explotacionesService.listForUser(requireUserId(req));
    res.json({ success: true, data });
  },

  async getOne(req: Request, res: Response): Promise<void> {
    const data = await explotacionesService.getById(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async create(req: Request, res: Response): Promise<void> {
    const data = await explotacionesService.create(requireUserId(req), req.body as CreateExplotacionInput);
    res.status(201).json({ success: true, data });
  },

  async update(req: Request, res: Response): Promise<void> {
    const data = await explotacionesService.update(req.params.id as string, requireUserId(req), req.body as UpdateExplotacionInput);
    res.json({ success: true, data });
  },

  async vincularFinca(req: Request, res: Response): Promise<void> {
    const { fincaId } = req.body as LinkFincaInput;
    const data = await explotacionesService.vincularFinca(req.params.id as string, requireUserId(req), fincaId);
    res.json({ success: true, data });
  },

  async sincronizarRea(req: Request, res: Response): Promise<void> {
    const { fincaIdParaNuevas } = req.body as SincronizarReaInput;
    const data = await explotacionesService.sincronizarRea(req.params.id as string, requireUserId(req), fincaIdParaNuevas);
    res.json({ success: true, data });
  },

  async getMedidas(req: Request, res: Response): Promise<void> {
    const anio = (req.query as unknown as { anio: number }).anio;
    const data = await explotacionesService.getMedidas(req.params.id as string, requireUserId(req), anio);
    res.json({ success: true, data });
  },

  async setMedidas(req: Request, res: Response): Promise<void> {
    const data = await explotacionesService.setMedidas(req.params.id as string, requireUserId(req), req.body as MedidasPreventivasInput);
    res.json({ success: true, data });
  },
};
