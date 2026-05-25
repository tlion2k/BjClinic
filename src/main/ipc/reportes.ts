import { ipcMain } from 'electron';
import { getDb } from '../db/index';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

export function registerReportesHandlers(): void {
  const db = getDb();

  ipcMain.handle('reportes:resumen', (_e, desde: string, hasta: string) => {
    const totalConsultas = (db.prepare(`
      SELECT COUNT(*) AS n FROM atenciones
      WHERE date(fecha) BETWEEN ? AND ? AND estado = 'completado'
    `).get(v(desde), v(hasta)) as { n: number }).n;

    const totalVentas = (db.prepare(`
      SELECT COUNT(*) AS n FROM ventas
      WHERE date(fecha) BETWEEN ? AND ? AND estado = 'completada'
    `).get(v(desde), v(hasta)) as { n: number }).n;

    const ingresoConsultas = (db.prepare(`
      SELECT COALESCE(SUM(total), 0) AS s FROM atenciones
      WHERE date(fecha) BETWEEN ? AND ? AND estado = 'completado'
    `).get(v(desde), v(hasta)) as { s: number }).s;

    const ingresoVentas = (db.prepare(`
      SELECT COALESCE(SUM(total), 0) AS s FROM ventas
      WHERE date(fecha) BETWEEN ? AND ? AND estado = 'completada'
    `).get(v(desde), v(hasta)) as { s: number }).s;

    const consultasPorEstado = db.prepare(`
      SELECT estado, COUNT(*) AS cantidad
      FROM atenciones
      WHERE date(fecha) BETWEEN ? AND ?
      GROUP BY estado
      ORDER BY cantidad DESC
    `).all(v(desde), v(hasta)) as { estado: string; cantidad: number }[];

    const consultasPorProfesional = db.prepare(`
      SELECT pe.nombre, COUNT(a.id) AS consultas, COALESCE(SUM(a.total), 0) AS total
      FROM atenciones a
      JOIN personal pe ON pe.id = a.personal_id
      WHERE date(a.fecha) BETWEEN ? AND ? AND a.estado != 'cancelado'
      GROUP BY a.personal_id
      ORDER BY consultas DESC
    `).all(v(desde), v(hasta)) as { nombre: string; consultas: number; total: number }[];

    const ventasPorMetodo = db.prepare(`
      SELECT metodo_pago AS metodo, COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
      FROM ventas
      WHERE date(fecha) BETWEEN ? AND ? AND estado = 'completada'
      GROUP BY metodo_pago
      ORDER BY total DESC
    `).all(v(desde), v(hasta)) as { metodo: string; cantidad: number; total: number }[];

    const insumosMasUsados = db.prepare(`
      SELECT i.nombre, SUM(da.cantidad) AS cantidad
      FROM detalle_atenciones da
      JOIN insumos i ON i.id = da.insumo_id
      JOIN atenciones a ON a.id = da.atencion_id
      WHERE date(a.fecha) BETWEEN ? AND ? AND a.estado = 'completado'
      GROUP BY da.insumo_id
      ORDER BY cantidad DESC
      LIMIT 10
    `).all(v(desde), v(hasta)) as { nombre: string; cantidad: number }[];

    const pacientesFrecuentes = db.prepare(`
      SELECT p.nombre, COUNT(a.id) AS visitas
      FROM atenciones a
      JOIN personas p ON p.id = a.persona_id
      WHERE date(a.fecha) BETWEEN ? AND ? AND a.estado = 'completado'
      GROUP BY a.persona_id
      ORDER BY visitas DESC
      LIMIT 8
    `).all(v(desde), v(hasta)) as { nombre: string; visitas: number }[];

    return {
      totalConsultas,
      totalVentas,
      ingresoConsultas: Number(ingresoConsultas),
      ingresoVentas: Number(ingresoVentas),
      totalIngresos: Number(ingresoConsultas) + Number(ingresoVentas),
      consultasPorEstado,
      consultasPorProfesional,
      ventasPorMetodo,
      insumosMasUsados,
      pacientesFrecuentes,
    };
  });
}
