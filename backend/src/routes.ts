import { Router } from 'express';
import { requireAuth } from './common/middleware';
import { userLimiter } from './common/middleware/rateLimit';
import { aiRoutes } from './modules/ai/ai.routes';
import { actividadesRoutes } from './modules/actividades/actividades.routes';
import { authRoutes } from './modules/auth/auth.routes';
import { campanasRoutes } from './modules/campanas/campanas.routes';
import { catalogosRoutes } from './modules/catalogos/catalogos.routes';
import { cdeRoutes } from './modules/cde/cde.routes';
import { cueRoutes } from './modules/cue/cue.routes';
import { explotacionesRoutes } from './modules/explotaciones/explotaciones.routes';
import { fincasRoutes } from './modules/fincas/fincas.routes';
import { iuwsCallback, iuwsIr, iuwsRoutes } from './modules/iuws/iuws.routes';
import { membersRoutes } from './modules/members/members.routes';
import { parcelasRoutes } from './modules/parcelas/parcelas.routes';
import { rentabilidadRoutes } from './modules/rentabilidad/rentabilidad.routes';
import { sigpacRoutes } from './modules/sigpac/sigpac.routes';
import { ticketsRoutes } from './modules/tickets/tickets.routes';
import { transaccionesRoutes } from './modules/transacciones/transacciones.routes';
import { weatherRoutes } from './modules/weather/weather.routes';

export const apiRouter: Router = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

// Conexión del agricultor con la Junta: las abre su navegador, sin la sesión de Campolivo.
// `ir` deja una marca en el navegador y lo lleva a la Junta; `callback` solo acepta la
// vuelta en ese navegador y con una petición creada antes por un usuario con sesión.
apiRouter.get('/iuws/ir/:peticion', iuwsIr);
apiRouter.get('/iuws/callback', iuwsCallback);

// Todo lo que sigue necesita sesión: se comprueba una vez aquí y se aplica el
// tope general por usuario. Las rutas de cada módulo mantienen su requireAuth
// (no repite la consulta).
apiRouter.use(requireAuth, userLimiter);

apiRouter.use('/auth', authRoutes);
apiRouter.use('/explotaciones', explotacionesRoutes);
apiRouter.use('/fincas', fincasRoutes);
apiRouter.use('/members', membersRoutes);
apiRouter.use('/parcelas', parcelasRoutes);
apiRouter.use('/actividades', actividadesRoutes);
apiRouter.use('/campanas', campanasRoutes);
apiRouter.use('/catalogos', catalogosRoutes);
apiRouter.use('/transacciones', transaccionesRoutes);
apiRouter.use('/rentabilidad', rentabilidadRoutes);
apiRouter.use('/tickets', ticketsRoutes);
apiRouter.use('/sigpac', sigpacRoutes);
apiRouter.use('/weather', weatherRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/cde', cdeRoutes);
apiRouter.use('/cue', cueRoutes);
apiRouter.use('/iuws', iuwsRoutes);
