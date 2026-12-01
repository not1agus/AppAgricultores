import { Request, Response } from 'express';
import { catalogosService } from './catalogos.service';

export const catalogosController = {
  async getSiex(_req: Request, res: Response): Promise<void> {
    const data = await catalogosService.getSiex();
    res.json({ success: true, data });
  },
};
