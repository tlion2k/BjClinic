import { ipcMain } from 'electron';
import { getDb } from '../db';

export function registerDashboardHandlers(): void {
  ipcMain.handle('dashboard:stats', () => {
    try {
      const db = getDb();
      const hoy = new Date().toISOString().slice(0, 10);

      const totalPersonas  = (db.prepare('SELECT COUNT(*) as c FROM personas WHERE activo = 1').get() as { c: number }).c;
      const totalPersonal  = (db.prepare('SELECT COUNT(*) as c FROM personal WHERE activo = 1').get() as { c: number }).c;
      const totalInsumos   = (db.prepare('SELECT COUNT(*) as c FROM insumos WHERE activo = 1').get() as { c: number }).c;
      // Excluir insumos de stock infinito del alerta crítico
      const stockCritico   = (db.prepare('SELECT COUNT(*) as c FROM insumos WHERE stock <= 5 AND activo = 1 AND stock_infinito = 0').get() as { c: number }).c;
      const atencionesHoy  = (db.prepare("SELECT COUNT(*) as c FROM atenciones WHERE date(fecha) = ?").get(hoy) as { c: number }).c;
      // Solo ventas completadas (no anuladas)
      const ventasHoy      = (db.prepare("SELECT COALESCE(SUM(total), 0) as t FROM ventas WHERE date(fecha) = ? AND estado = 'completada'").get(hoy) as { t: number }).t;
      // Ingresos totales del día: consultas completadas + ventas completadas
      const consultasHoy   = (db.prepare("SELECT COALESCE(SUM(total), 0) as t FROM atenciones WHERE date(fecha) = ? AND estado = 'completado'").get(hoy) as { t: number }).t;
      const ingresosHoy    = Number(ventasHoy) + Number(consultasHoy);

      return { totalPersonas, totalPersonal, totalInsumos, stockCritico, atencionesHoy, ventasHoy: Number(ventasHoy), ingresosHoy };
    } catch (err) {
      console.error('dashboard:stats error:', err);
      throw err;
    }
  });
}
