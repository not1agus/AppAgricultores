import { createWorker } from 'tesseract.js';
import { env, getSupabaseServiceClient } from '../../config';
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors';
import { logger } from '../../common/utils/logger';
import { borrarFotos } from '../../common/utils/storageFotos';
import { assertOwnPhotos, signStorageUrls } from '../../common/utils/storageSigner';
import { storageObjectPath } from '../../common/utils/storageUrl';
import { actividadesService } from '../actividades/actividades.service';
import { fincasService } from '../fincas/fincas.service';
import { transaccionesService } from '../transacciones/transacciones.service';
import {
  avisosDelTicket,
  camposDelTicket,
  avisoCosechaDemasiadoGrande,
  cosechaNueva,
  datosVentaActualizados,
  dgcsDelTicket,
  mismasDgcs,
  type ParcelaParaTicket,
  resumenCosecha,
  ventaDesdeTicket,
} from './tickets.cuaderno';
import {
  ApuntarCuadernoInput,
  ConfirmTicketInput,
  PropuestaCuaderno,
  CreateTicketInput,
  ListTicketsQuery,
  OcrEngineResponse,
  OcrLineBox,
  Ticket,
  TicketFields,
  TicketRow,
  UpdateTicketInput,
  ocrServiceHeaders,
} from './tickets.types';
import { parseTicketFields } from './tickets.parser';

const TICKET_COLUMNS =
  'id, finca_id, campana_id, transaccion_id, venta_actividad_id, cosecha_actividad_id, image_url, status, kind, ' +
  'ocr_engine, ocr_raw_text, ocr_confidence, parsed, corrected, notes, ' +
  'created_by, created_at, updated_at';

class OcrServiceError extends AppError {
  constructor(message: string, code = 'OCR_SERVICE_ERROR', statusCode = 502) {
    super(message, statusCode, code);
  }
}

function toTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    fincaId: row.finca_id,
    campanaId: row.campana_id,
    transaccionId: row.transaccion_id,
    ventaActividadId: row.venta_actividad_id,
    cosechaActividadId: row.cosecha_actividad_id,
    imageUrl: row.image_url,
    status: row.status,
    kind: row.kind,
    ocrEngine: row.ocr_engine,
    ocrRawText: row.ocr_raw_text,
    ocrConfidence: row.ocr_confidence === null ? null : Number(row.ocr_confidence),
    parsed: row.parsed,
    corrected: row.corrected,
    notes: row.notes,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Tickets listos para la app: la foto va como enlace firmado que caduca. */
async function present(rows: TicketRow[]): Promise<Ticket[]> {
  const tickets = rows.map(toTicket);
  const signed = await signStorageUrls('tickets', tickets.map((t) => t.imageUrl));
  return tickets.map((t, i) => ({ ...t, imageUrl: signed[i] ?? '' }));
}

async function presentOne(row: TicketRow): Promise<Ticket> {
  const [ticket] = await present([row]);
  return ticket!;
}

async function loadOrThrow(ticketId: string): Promise<TicketRow> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('tickets')
    .select(TICKET_COLUMNS)
    .eq('id', ticketId)
    .single();
  if (error || !data) {
    throw new NotFoundError('Ticket no encontrado.', 'TICKET_NOT_FOUND');
  }
  return data as unknown as TicketRow;
}

async function assertCanMutate(
  row: TicketRow,
  userId: string,
  action: 'edit' | 'delete' | 'confirm',
): Promise<void> {
  const role = await fincasService.assertMember(row.finca_id, userId);
  if (row.created_by !== userId && role !== 'owner') {
    throw new ForbiddenError(
      `Solo quien lo subió o el dueño de la finca pueden ${{ edit: 'editar', delete: 'borrar', confirm: 'confirmar' }[action]} este ticket.`,
      'FORBIDDEN_TICKET',
    );
  }
}

// ---------- Cuaderno de la Junta ----------

async function parcelasParaTicket(fincaId: string): Promise<ParcelaParaTicket[]> {
  const supabase = getSupabaseServiceClient();
  const { data: parcelas, error } = await supabase.from('parcelas').select('id, sigpac_ref').eq('finca_id', fincaId);
  if (error) throw error;
  const ids = (parcelas ?? []).map((p) => p.id as string);
  if (ids.length === 0) return [];
  const { data: dgcs, error: e2 } = await supabase.from('dgcs').select('id, parcela_id').in('parcela_id', ids).is('fecha_fin', null);
  if (e2) throw e2;
  return (parcelas ?? []).map((p) => {
    const ref = p.sigpac_ref as { poligono?: string; parcela?: string; recinto?: string } | null;
    return {
      id: p.id as string,
      sigpacRef: ref?.poligono && ref.parcela && ref.recinto ? { poligono: ref.poligono, parcela: ref.parcela, recinto: ref.recinto } : null,
      dgcIds: (dgcs ?? []).filter((d) => d.parcela_id === p.id).map((d) => d.id as string),
    };
  });
}

async function campanaDeTicket(campanaId: string): Promise<{ inicio: string; fin: string | null }> {
  const { data, error } = await getSupabaseServiceClient().from('campanas').select('start_date, end_date').eq('id', campanaId).single();
  if (error || !data) throw new NotFoundError('Campaña no encontrada.', 'CAMPANA_NOT_FOUND');
  return { inicio: data.start_date as string, fin: (data.end_date as string | null) ?? null };
}

async function dgcsDeActividad(actividadId: string): Promise<string[]> {
  const { data, error } = await getSupabaseServiceClient().from('actividad_dgcs').select('dgc_id').eq('actividad_id', actividadId);
  if (error) throw error;
  return (data ?? []).map((d) => d.dgc_id as string);
}

async function campanaDeActividad(actividadId: string): Promise<string | null> {
  const { data, error } = await getSupabaseServiceClient().from('actividades').select('campana_id').eq('id', actividadId).maybeSingle();
  if (error) throw error;
  return (data?.campana_id as string | null | undefined) ?? null;
}

/** La cosecha de la campaña que ya usan otros tickets con las mismas DGC, si la hay. */
async function cosechaDeLasDgcs(campanaId: string, dgcIds: string[]): Promise<string | null> {
  const { data, error } = await getSupabaseServiceClient()
    .from('tickets')
    .select('cosecha_actividad_id')
    .eq('campana_id', campanaId)
    .not('cosecha_actividad_id', 'is', null);
  if (error) throw error;
  const ids = [...new Set((data ?? []).map((t) => t.cosecha_actividad_id as string))];
  for (const id of ids) {
    if ((await campanaDeActividad(id)) === campanaId && mismasDgcs(await dgcsDeActividad(id), dgcIds)) return id;
  }
  return null;
}

/**
 * La cosecha va del primer al último ticket que la usa y suma sus kg. Los tickets sin
 * fecha o sin kg no cuentan. Si ya no la usa ningún ticket, se borra.
 */
async function recalcularCosecha(cosechaId: string, userId: string): Promise<void> {
  const { data, error } = await getSupabaseServiceClient().from('tickets').select('parsed, corrected').eq('cosecha_actividad_id', cosechaId);
  if (error) throw error;
  if (!data || data.length === 0) {
    await actividadesService.remove(cosechaId, userId, { derivadaDeTicket: true });
    return;
  }
  const entregas = data
    .map((t) => camposDelTicket({ parsed: t.parsed as TicketFields | null, corrected: t.corrected as TicketFields | null }))
    .filter((c) => c.fecha && c.kgAceituna !== null && c.kgAceituna !== undefined)
    .map((c) => ({ fecha: c.fecha!, kg: c.kgAceituna! }));
  const resumen = resumenCosecha(entregas);
  if (!resumen) return;
  const exceso = avisoCosechaDemasiadoGrande(resumen.kg);
  if (exceso) throw new BadRequestError(exceso, 'COSECHA_DEMASIADO_GRANDE');
  const actual = await actividadesService.getById(cosechaId, userId);
  await actividadesService.update(
    cosechaId,
    userId,
    { performedAt: resumen.inicio, datosCue: { ...(actual.datosCue ?? {}), fechaFin: resumen.fin, cantidad: resumen.kg } },
    { derivadaDeTicket: true },
  );
}

/** Rehace la venta con los datos actuales del ticket (si se corrigió algo) y recalcula su cosecha. */
async function rehacerCuaderno(row: TicketRow, userId: string): Promise<void> {
  if (row.venta_actividad_id && row.campana_id) {
    const venta = await actividadesService.getById(row.venta_actividad_id, userId);
    const nueva = ventaDesdeTicket(camposDelTicket(row), await dgcsDeActividad(venta.id), row.campana_id);
    if (!('falta' in nueva)) {
      await actividadesService.update(
        venta.id,
        userId,
        { performedAt: nueva.performedAt, datosCue: datosVentaActualizados(venta.datosCue ?? {}, nueva.datosCue ?? {}) },
        { derivadaDeTicket: true },
      );
    }
  }
  if (row.cosecha_actividad_id) await recalcularCosecha(row.cosecha_actividad_id, userId);
}

// ---------- OCR engine ----------

// Descarga la imagen desde la URL y devuelve un Buffer.
// Tesseract.js en Node.js acepta URL directamente pero Supabase Storage
// puede requerir autenticación o dar problemas de CORS; descargar aquí
// es más seguro y evita redireccionamientos inesperados.
async function fetchImageBuffer(imageUrl: string): Promise<Buffer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(imageUrl, { signal: controller.signal });
    if (!res.ok) {
      throw new OcrServiceError(
        `Image download failed with status ${res.status}`,
        'OCR_IMAGE_FETCH_ERROR',
      );
    }
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    if (err instanceof OcrServiceError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new OcrServiceError('No se ha podido descargar la foto a tiempo. Inténtalo de nuevo.', 'OCR_IMAGE_TIMEOUT');
    }
    throw new OcrServiceError(
      err instanceof Error ? err.message : 'Image download failed',
      'OCR_IMAGE_FETCH_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }
}

// Tipos internos de Tesseract que el paquete no exporta en esta versión.
interface TesseractBbox { x0: number; y0: number; x1: number; y1: number }
interface TesseractLine { text: string; confidence: number; bbox: TesseractBbox }
interface TesseractData {
  text: string;
  confidence: number;
  lines: TesseractLine[];
}

// Motor integrado con Tesseract.js — no requiere sidecar externo.
// Descarga los datos de idioma (~12 MB spa+eng) en el primer uso y los
// cachea en disco; los usos posteriores arrancan en < 1 s.
async function runTesseractOcr(imageUrl: string): Promise<OcrEngineResponse> {
  const imageBuffer = await fetchImageBuffer(imageUrl);

  const worker = await createWorker('spa+eng', 1, {
    logger: (m: { status: string; progress?: number }) => {
      if (m.status !== 'recognizing text') return;
      logger.debug('Tesseract progress', { progress: m.progress });
    },
  });

  try {
    const result = await worker.recognize(imageBuffer);
    // Los typings del paquete en esta versión no exponen `lines` en Page;
    // el objeto en runtime sí lo incluye — usamos un cast explícito.
    const data = result.data as unknown as TesseractData;

    const lines: OcrLineBox[] = data.lines
      .map((line) => ({
        text: line.text.trim(),
        confidence: line.confidence,
        box: [
          line.bbox.x0,
          line.bbox.y0,
          line.bbox.x1,
          line.bbox.y1,
        ] as [number, number, number, number],
      }))
      .filter((l) => l.text.length > 0);

    return {
      engine: 'tesseract',
      text: data.text,
      avgConfidence: data.confidence > 0 ? data.confidence / 100 : null,
      lines,
    };
  } finally {
    await worker.terminate();
  }
}

// Motor externo PaddleOCR (sidecar). Se usa sólo si OCR_SERVICE_URL está
// configurado; en caso contrario se cae a Tesseract automáticamente.
async function callPaddleOcr(imageUrl: string): Promise<OcrEngineResponse> {
  const url = new URL('/ocr', env.OCR_SERVICE_URL!).toString();
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    env.OCR_SERVICE_TIMEOUT_MS,
  );
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: ocrServiceHeaders(env.OCR_SERVICE_TOKEN),
      body: JSON.stringify({ imageUrl }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new OcrServiceError(`Upstream returned status ${res.status}`);
    }
    const json = (await res.json()) as Partial<OcrEngineResponse>;
    if (typeof json.text !== 'string') {
      throw new OcrServiceError('El lector de tickets ha devuelto una respuesta no válida.');
    }
    return {
      engine: typeof json.engine === 'string' ? json.engine : 'paddleocr',
      text: json.text,
      avgConfidence:
        typeof json.avgConfidence === 'number' ? json.avgConfidence : null,
      lines: Array.isArray(json.lines) ? json.lines : undefined,
    };
  } catch (err) {
    if (err instanceof OcrServiceError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new OcrServiceError('El lector de tickets tarda demasiado. Inténtalo de nuevo.', 'OCR_TIMEOUT');
    }
    throw new OcrServiceError(
      err instanceof Error ? err.message : 'OCR request failed',
    );
  } finally {
    clearTimeout(timer);
  }
}

async function callOcrEngine(imageUrl: string): Promise<OcrEngineResponse> {
  if (env.OCR_SERVICE_URL) {
    return callPaddleOcr(imageUrl);
  }
  return runTesseractOcr(imageUrl);
}

// ---------- Heuristic parser (raw OCR text -> structured fields) ----------
// All parsing logic lives in tickets.parser.ts (pure, testable functions).
// parseTicketFields is imported above.

// ---------- OCR flow ----------

async function runOcr(ticketId: string, storedImageUrl: string): Promise<TicketRow> {
  // Solo se lee la foto desde nuestro Storage, con un enlace firmado de pocos
  // minutos: nunca se descarga una dirección que haya mandado el cliente.
  if (!storageObjectPath(storedImageUrl, env.SUPABASE_URL, 'tickets')) {
    throw new OcrServiceError('La foto del ticket no es válida.', 'OCR_IMAGE_INVALID', 400);
  }
  const [imageUrl] = await signStorageUrls('tickets', [storedImageUrl], 5 * 60);
  if (!imageUrl) {
    throw new OcrServiceError('No se encuentra la foto del ticket.', 'OCR_IMAGE_FETCH_ERROR');
  }
  const supabase = getSupabaseServiceClient();
  await supabase
    .from('tickets')
    .update({ status: 'processing' })
    .eq('id', ticketId);

  try {
    const result = await callOcrEngine(imageUrl);
    const parsed = parseTicketFields(result);
    const { data, error } = await supabase
      .from('tickets')
      .update({
        status: 'done',
        ocr_engine: result.engine,
        ocr_raw_text: result.text,
        ocr_confidence: result.avgConfidence,
        parsed,
      })
      .eq('id', ticketId)
      .select(TICKET_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new Error('Failed to persist OCR result');
    }
    return data as unknown as TicketRow;
  } catch (err) {
    logger.warn('Ticket OCR failed', {
      ticketId,
      error: err instanceof Error ? err.message : String(err),
    });
    await supabase
      .from('tickets')
      .update({ status: 'failed' })
      .eq('id', ticketId);
    throw err;
  }
}

// ---------- Public API ----------

export const ticketsService = {
  async list(userId: string, q: ListTicketsQuery): Promise<Ticket[]> {
    await fincasService.assertMember(q.fincaId, userId);

    const supabase = getSupabaseServiceClient();
    let query = supabase
      .from('tickets')
      .select(TICKET_COLUMNS)
      .eq('finca_id', q.fincaId)
      .order('created_at', { ascending: false });

    if (q.campanaId) query = query.eq('campana_id', q.campanaId);
    if (q.status) query = query.eq('status', q.status);

    const { data, error } = await query;
    if (error) throw error;
    return present((data ?? []) as unknown as TicketRow[]);
  },

  async getById(ticketId: string, userId: string): Promise<Ticket> {
    const row = await loadOrThrow(ticketId);
    await fincasService.assertMember(row.finca_id, userId);
    return presentOne(row);
  },

  async create(userId: string, input: CreateTicketInput): Promise<Ticket> {
    await fincasService.assertMember(input.fincaId, userId);

    // Sanity-check the optional campaña belongs to the same finca.
    if (input.campanaId) {
      const supabase = getSupabaseServiceClient();
      const { data, error } = await supabase
        .from('campanas')
        .select('finca_id')
        .eq('id', input.campanaId)
        .single();
      if (error || !data) {
        throw new NotFoundError('Campaña no encontrada.', 'CAMPANA_NOT_FOUND');
      }
      if (data.finca_id !== input.fincaId) {
        throw new BadRequestError(
          'La campaña no es de esta finca.',
          'CAMPANA_FINCA_MISMATCH',
        );
      }
    }

    // Tesseract.js está disponible incluso sin OCR_SERVICE_URL, así que
    // el OCR siempre puede correr si el cliente lo pide.
    const [imageUrl] = assertOwnPhotos('tickets', [input.imageUrl], userId);
    const shouldRunOcr = Boolean(input.runOcr);
    const initialStatus = shouldRunOcr ? 'pending' : 'manual';

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('tickets')
      .insert({
        finca_id: input.fincaId,
        campana_id: input.campanaId ?? null,
        image_url: imageUrl,
        status: initialStatus,
        kind: input.kind,
        notes: input.notes ?? null,
        created_by: userId,
      })
      .select(TICKET_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new Error('Failed to create ticket');
    }

    let row = data as unknown as TicketRow;
    if (shouldRunOcr) {
      // Synchronous: OCR usually completes within a few seconds per ticket,
      // and the client wants the parsed fields back in the same call. If
      // this becomes a latency problem, move to a job queue and poll.
      try {
        row = await runOcr(row.id, row.image_url);
      } catch {
        // OCR failed; ticket still exists with status='failed'. Surface the
        // latest persisted row so the client can show it in the UI.
        row = await loadOrThrow(row.id);
      }
    }
    return presentOne(row);
  },

  async update(
    ticketId: string,
    userId: string,
    input: UpdateTicketInput,
  ): Promise<Ticket> {
    const row = await loadOrThrow(ticketId);
    await assertCanMutate(row, userId, 'edit');

    // If the user reassigns campaña, ensure it still belongs to this finca.
    if (input.campanaId) {
      const supabase = getSupabaseServiceClient();
      const { data, error } = await supabase
        .from('campanas')
        .select('finca_id')
        .eq('id', input.campanaId)
        .single();
      if (error || !data) {
        throw new NotFoundError('Campaña no encontrada.', 'CAMPANA_NOT_FOUND');
      }
      if (data.finca_id !== row.finca_id) {
        throw new BadRequestError(
          'La campaña no es de la finca del ticket.',
          'CAMPANA_FINCA_MISMATCH',
        );
      }
    }

    const patch: Record<string, unknown> = {};
    if (input.campanaId !== undefined) patch['campana_id'] = input.campanaId;
    if (input.corrected !== undefined) patch['corrected'] = input.corrected;
    if (input.kind !== undefined) patch['kind'] = input.kind;
    if (input.notes !== undefined) patch['notes'] = input.notes;

    if (Object.keys(patch).length === 0) {
      return presentOne(row);
    }

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('tickets')
      .update(patch)
      .eq('id', ticketId)
      .select(TICKET_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new NotFoundError('Ticket no encontrado.', 'TICKET_NOT_FOUND');
    }
    const actualizado = data as unknown as TicketRow;
    // Si cambia la campaña de un ticket ya apuntado, se vuelve a apuntar en la nueva
    // (su venta pasa a ella y la cosecha es la de la nueva campaña).
    const cambiaCampana = input.campanaId !== undefined && input.campanaId !== row.campana_id;
    if (cambiaCampana && actualizado.campana_id && actualizado.cosecha_actividad_id) {
      await ticketsService.apuntarEnCuaderno(ticketId, userId, {
        dgcIds: await dgcsDeActividad(actualizado.cosecha_actividad_id),
        venta: actualizado.venta_actividad_id !== null,
      });
      return presentOne(await loadOrThrow(ticketId));
    }
    // Si el usuario corrige lo leído, la venta y la cosecha del cuaderno se rehacen.
    if (input.corrected !== undefined) await rehacerCuaderno(actualizado, userId);
    return presentOne(actualizado);
  },

  /** Lo que se apuntaría en el cuaderno desde este ticket, para revisarlo antes. */
  async propuestaCuaderno(ticketId: string, userId: string): Promise<PropuestaCuaderno> {
    const row = await loadOrThrow(ticketId);
    await fincasService.assertMember(row.finca_id, userId);
    const campos = camposDelTicket(row);
    const parcela = dgcsDelTicket(campos, await parcelasParaTicket(row.finca_id));
    const avisos = row.campana_id ? avisosDelTicket(campos, await campanaDeTicket(row.campana_id), new Date().toISOString().slice(0, 10)) : [];
    const falta = !row.campana_id ? 'campana' : !campos.fecha ? 'fecha' : campos.kgAceituna == null ? 'kg' : null;
    return {
      campos,
      parcelaId: parcela?.parcelaId ?? null,
      dgcIds: parcela?.dgcIds ?? [],
      avisos,
      falta,
      ventaId: row.venta_actividad_id,
      cosechaId: row.cosecha_actividad_id,
    };
  },

  /**
   * Apunta el ticket en el cuaderno: su venta (si la hay) y la cosecha de su parcela en
   * la campaña. Se puede repetir: no duplica nada.
   */
  async apuntarEnCuaderno(ticketId: string, userId: string, input: ApuntarCuadernoInput): Promise<{ ventaId: string | null; cosechaId: string }> {
    const row = await loadOrThrow(ticketId);
    await assertCanMutate(row, userId, 'confirm');
    if (!row.campana_id) throw new BadRequestError('Asigna una campaña al ticket antes de apuntarlo.', 'TICKET_SIN_CAMPANA');
    const disponibles = new Set((await parcelasParaTicket(row.finca_id)).flatMap((p) => p.dgcIds));
    if (!input.dgcIds.every((id) => disponibles.has(id))) {
      throw new BadRequestError('Algún recinto no es de la finca del ticket.', 'TICKET_DGC_AJENA');
    }
    const campos = camposDelTicket(row);
    const venta = ventaDesdeTicket(campos, input.dgcIds, row.campana_id);
    if ('falta' in venta) {
      throw new BadRequestError(
        venta.falta === 'fecha' ? 'Falta la fecha del ticket: corrígela antes.' : 'Faltan los kg de aceituna del ticket: corrígelos antes.',
        'TICKET_INCOMPLETO',
      );
    }

    // Venta: se crea, se actualiza o se quita según lo que diga el usuario.
    let ventaId = row.venta_actividad_id;
    if (input.venta) {
      if (ventaId) {
        const anterior = await actividadesService.getById(ventaId, userId);
        await actividadesService.update(
          ventaId,
          userId,
          {
            performedAt: venta.performedAt,
            campanaId: venta.campanaId,
            dgcs: venta.dgcs,
            datosCue: datosVentaActualizados(anterior.datosCue ?? {}, venta.datosCue ?? {}),
          },
          { derivadaDeTicket: true },
        );
      } else {
        ventaId = (await actividadesService.create(userId, venta)).id;
      }
    } else if (ventaId) {
      await actividadesService.remove(ventaId, userId, { derivadaDeTicket: true });
      ventaId = null;
    }

    // Cosecha: la de esta parcela en la campaña, o una nueva.
    const anteriorCosecha = row.cosecha_actividad_id;
    let cosechaId =
      anteriorCosecha &&
      (await campanaDeActividad(anteriorCosecha)) === row.campana_id &&
      mismasDgcs(await dgcsDeActividad(anteriorCosecha), input.dgcIds)
        ? anteriorCosecha
        : await cosechaDeLasDgcs(row.campana_id, input.dgcIds);
    if (!cosechaId) cosechaId = (await actividadesService.create(userId, cosechaNueva(input.dgcIds, venta.performedAt, row.campana_id))).id;

    const { error } = await getSupabaseServiceClient()
      .from('tickets')
      .update({ venta_actividad_id: ventaId, cosecha_actividad_id: cosechaId })
      .eq('id', ticketId);
    if (error) throw error;

    await recalcularCosecha(cosechaId, userId);
    if (anteriorCosecha && anteriorCosecha !== cosechaId) await recalcularCosecha(anteriorCosecha, userId);
    return { ventaId, cosechaId };
  },

  async rescan(ticketId: string, userId: string): Promise<Ticket> {
    const row = await loadOrThrow(ticketId);
    await assertCanMutate(row, userId, 'edit');
    const updated = await runOcr(ticketId, row.image_url);
    return presentOne(updated);
  },

  async confirm(
    ticketId: string,
    userId: string,
    input: ConfirmTicketInput,
  ): Promise<Ticket> {
    const row = await loadOrThrow(ticketId);
    await assertCanMutate(row, userId, 'confirm');

    if (row.transaccion_id) {
      throw new BadRequestError(
        'Este ticket ya está confirmado.',
        'TICKET_ALREADY_CONFIRMED',
      );
    }

    const fields: TicketFields = row.corrected ?? row.parsed ?? {};
    const amountEur =
      input.amountEur ??
      (fields.totalEur ?? undefined) ??
      undefined;
    if (amountEur === undefined || amountEur === null) {
      throw new BadRequestError(
        'Falta el importe del ticket: escríbelo antes de confirmar.',
        'TICKET_AMOUNT_MISSING',
      );
    }

    const occurredAt =
      input.occurredAt ??
      fields.fecha ??
      new Date().toISOString().slice(0, 10);

    const description =
      input.description ??
      (fields.almazara ? `Ticket almazara: ${fields.almazara}` : undefined);

    const transaccion = await transaccionesService.create(userId, {
      campanaId: input.campanaId,
      kind: input.kind,
      category: input.category,
      occurredAt,
      amountEur,
      description,
    });

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('tickets')
      .update({
        transaccion_id: transaccion.id,
        campana_id: input.campanaId,
      })
      .eq('id', ticketId)
      .select(TICKET_COLUMNS)
      .single();
    if (error || !data) {
      throw error ?? new NotFoundError('Ticket no encontrado.', 'TICKET_NOT_FOUND');
    }
    return presentOne(data as unknown as TicketRow);
  },

  async remove(ticketId: string, userId: string): Promise<void> {
    const row = await loadOrThrow(ticketId);
    await assertCanMutate(row, userId, 'delete');

    // Su venta es de este ticket: se va con él. La cosecha se recalcula sin él.
    if (row.venta_actividad_id) await actividadesService.remove(row.venta_actividad_id, userId, { derivadaDeTicket: true });
    const supabase = getSupabaseServiceClient();
    const { error } = await supabase.from('tickets').delete().eq('id', ticketId);
    if (error) throw error;
    await borrarFotos(supabase, env.SUPABASE_URL, 'tickets', row.image_url ? [row.image_url] : []);
    if (row.cosecha_actividad_id) await recalcularCosecha(row.cosecha_actividad_id, userId);
  },
};
