import { Request, Response } from 'express';
import { catalogosService } from './catalogos.service';
import type { CatalogosQuery } from './catalogos.types';

export const catalogosController = {
  async getSiex(_req: Request, res: Response): Promise<void> {
    const data = await catalogosService.getSiex();
    res.json({ success: true, data });
  },

  async getCatalogos(req: Request, res: Response): Promise<void> {
    const { nombres } = req.query as unknown as CatalogosQuery;
    const data = await catalogosService.getCatalogos(nombres);
    res.json({ success: true, data });
  },
};
