import { registerAuthHandlers } from './auth';
import { registerPersonasHandlers } from './personas';
import { registerPersonalHandlers } from './personal';
import { registerInsumosHandlers } from './insumos';
import { registerAtencionesHandlers } from './atenciones';
import { registerVentasHandlers } from './ventas';
import { registerReportesHandlers } from './reportes';
import { registerAjustesHandlers } from './ajustes';
import { registerDashboardHandlers } from './dashboard';
import { registerAsistenciaHandlers } from './asistencia';

export function registerAllHandlers(): void {
  registerAuthHandlers();
  registerPersonasHandlers();
  registerPersonalHandlers();
  registerInsumosHandlers();
  registerAtencionesHandlers();
  registerVentasHandlers();
  registerReportesHandlers();
  registerAjustesHandlers();
  registerDashboardHandlers();
  registerAsistenciaHandlers();
}
