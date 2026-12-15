import { Request, Response } from 'express';
import { env } from '../../config';
import { legalService } from './legal.service';
import { DatosResponsable } from './legal.types';

function datosResponsable(): DatosResponsable {
  return {
    responsable: env.LEGAL_RESPONSABLE,
    nif: env.LEGAL_NIF,
    email: env.LEGAL_EMAIL,
    direccion: env.LEGAL_DIRECCION,
  };
}

export const legalController = {
  privacidad(_req: Request, res: Response): void {
    res.type('html').send(legalService.paginaPrivacidad(datosResponsable()));
  },

  borrarCuenta(_req: Request, res: Response): void {
    res.type('html').send(legalService.paginaBorrarCuenta(datosResponsable()));
  },
};
