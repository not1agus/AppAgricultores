/** Quién responde de los datos. Viene de variables de entorno; lo que falte se muestra como pendiente. */
export interface DatosResponsable {
  responsable: string | undefined;
  nif: string | undefined;
  email: string | undefined;
  direccion: string | undefined;
}
