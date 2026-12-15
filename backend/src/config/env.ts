import 'dotenv/config';
import { z } from 'zod';

function vacioANada(v: unknown): unknown {
  return typeof v === 'string' && v.trim() === '' ? undefined : v;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SIGPAC_WFS_URL: z.string().url().optional(),
  // PaddleOCR sidecar. Optional: when unset, tickets are created with
  // status='manual' and OCR endpoints return 503.
  OCR_SERVICE_URL: z.string().url().optional(),
  OCR_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  // Gemini Flash 2.0 for the AI assistant. Optional: when unset all /ai
  // endpoints return 503 with a clear message.
  GEMINI_API_KEY: z.string().min(1).optional(),
  // Número de proxies delante del backend (el del hosting). Hace que req.ip
  // sea la IP real del cliente para los topes por IP. 0 en local.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Webs que pueden llamar a la API desde un navegador (separadas por comas).
  // Ver resolveCorsOrigins: sin configurar, en producción no se permite ninguna.
  CORS_ORIGINS: z.string().optional(),
  // Clave compartida con el servicio OCR (cabecera Authorization: Bearer).
  // Debe ser la misma que OCR_SERVICE_TOKEN en el servicio Python.
  OCR_SERVICE_TOKEN: z.string().min(32).optional(),
  // CIF de la entidad que gestiona los cuadernos (UnidadGestora, modo CUE comercial).
  // Sin él, la cabecera usa el NIF del titular (productor particular).
  CUE_UNIDAD_GESTORA_CIF: z.string().regex(/^[A-Z0-9]{9}$/).optional(),
  // Conexión con el IUWS del FEGA. Opcional: sin ella, lo que habla con la Junta da 503.
  // El certificado (.pfx/.p12) va en Base64 o como ruta a un archivo fuera del repo.
  IUWS_BASE_URL: z.string().url().optional(),
  IUWS_APP_CUE: z.string().min(1).optional(),
  IUWS_NIF: z.string().regex(/^[A-Za-z0-9]{9}$/).optional(),
  IUWS_ENTORNO: z.enum(['integracion', 'produccion']).default('integracion'),
  IUWS_CERT_PFX_BASE64: z.string().min(1).optional(),
  IUWS_CERT_PFX_PATH: z.string().min(1).optional(),
  IUWS_CERT_PASSWORD: z.string().min(1).optional(),
  // Clave para cifrar el permiso diario de cada agricultor (32 bytes en Base64).
  IUWS_TOKEN_KEY: z.string().min(1).optional(),
  // Responsable de los datos para la política de privacidad (fuera del código: el repositorio es público).
  // Vacío cuenta como no puesto (así se puede quitar un dato sin borrar la variable).
  LEGAL_RESPONSABLE: z.preprocess(vacioANada, z.string().min(1).optional()),
  LEGAL_NIF: z.preprocess(vacioANada, z.string().min(1).optional()),
  LEGAL_EMAIL: z.preprocess(vacioANada, z.string().email().optional()),
  LEGAL_DIRECCION: z.preprocess(vacioANada, z.string().min(1).optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment variables:',
    JSON.stringify(parsed.error.flatten().fieldErrors, null, 2),
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
