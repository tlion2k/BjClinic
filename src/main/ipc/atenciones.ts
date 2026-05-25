import { ipcMain } from 'electron';
import { getDb } from '../db';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

const ATENCION_COLS = `
  a.id,
  a.persona_id      AS personaId,
  a.personal_id     AS personalId,
  a.fecha,
  a.hora_inicio     AS horaInicio,
  a.hora_fin        AS horaFin,
  a.precio_servicio AS precioServicio,
  a.total,
  a.estado,
  a.observaciones,
  p.nombre          AS personaNombre,
  pe.nombre         AS personalNombre
`;

export function registerAtencionesHandlers(): void {
  ipcMain.handle('atenciones:list', (_event, filtros?: { estado?: string; fecha?: string; fechaDesde?: string; fechaHasta?: string }) => {
    try {
      const db = getDb();
      const conditions: string[] = [];
      const params: (string | number | null)[] = [];

      if (filtros?.estado && filtros.estado !== 'todos') {
        conditions.push('a.estado = ?');
        params.push(filtros.estado);
      }
      if (filtros?.fecha) {
        conditions.push("date(a.fecha) = ?");
        params.push(filtros.fecha);
      }
      if (filtros?.fechaDesde) {
        conditions.push("date(a.fecha) >= ?");
        params.push(filtros.fechaDesde);
      }
      if (filtros?.fechaHasta) {
        conditions.push("date(a.fecha) <= ?");
        params.push(filtros.fechaHasta);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const sql = `
        SELECT ${ATENCION_COLS}
        FROM atenciones a
        LEFT JOIN personas  p  ON a.persona_id  = p.id
        LEFT JOIN personal  pe ON a.personal_id = pe.id
        ${where}
        ORDER BY a.fecha DESC
        LIMIT 500
      `;

      return db.prepare(sql).all(...(params as Val[]));
    } catch (err) {
      console.error('atenciones:list error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:create', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      const fecha = (data.fecha as string) || new Date().toISOString();
      const precioServicio = Number(data.precioServicio ?? 0);
      const info = db.prepare(
        'INSERT INTO atenciones (persona_id, personal_id, fecha, hora_inicio, observaciones, precio_servicio, total, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(v(data.personaId), v(data.personalId), fecha, v(data.horaInicio), v(data.observaciones), precioServicio, precioServicio, v(data.estado) ?? 'citado');

      return db.prepare(`
        SELECT ${ATENCION_COLS}
        FROM atenciones a
        LEFT JOIN personas  p  ON a.persona_id  = p.id
        LEFT JOIN personal  pe ON a.personal_id = pe.id
        WHERE a.id = ?
      `).get(info.lastInsertRowid as bigint);
    } catch (err) {
      console.error('atenciones:create error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:setEstado', (_event, id: number, estado: string) => {
    try {
      const db = getDb();
      if (estado === 'completado') {
        db.prepare("UPDATE atenciones SET estado = ?, hora_fin = datetime('now') WHERE id = ?").run(estado, id);
      } else {
        db.prepare('UPDATE atenciones SET estado = ? WHERE id = ?').run(estado, id);
      }
      return { ok: true };
    } catch (err) {
      console.error('atenciones:setEstado error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:update', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      const fecha = (data.fecha as string) || new Date().toISOString();
      const precioServicio = Number(data.precioServicio ?? 0);
      const { total } = recomputeTotal(db, v(data.id) as number, precioServicio);
      db.prepare(
        'UPDATE atenciones SET persona_id=?, personal_id=?, fecha=?, hora_inicio=?, observaciones=?, precio_servicio=?, total=? WHERE id=?'
      ).run(v(data.personaId), v(data.personalId), fecha, v(data.horaInicio), v(data.observaciones), precioServicio, total, v(data.id));
      return db.prepare(`
        SELECT ${ATENCION_COLS}
        FROM atenciones a
        LEFT JOIN personas  p  ON a.persona_id  = p.id
        LEFT JOIN personal  pe ON a.personal_id = pe.id
        WHERE a.id = ?
      `).get(v(data.id));
    } catch (err) {
      console.error('atenciones:update error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:getDetalles', (_event, atencionId: number) => {
    try {
      return getDb().prepare(`
        SELECT da.id,
               da.atencion_id AS atencionId,
               da.insumo_id   AS insumoId,
               da.cantidad,
               da.precio,
               da.subtotal,
               i.nombre       AS insumoNombre
        FROM detalle_atenciones da
        JOIN insumos i ON da.insumo_id = i.id
        WHERE da.atencion_id = ?
        ORDER BY da.id
      `).all(atencionId);
    } catch (err) {
      console.error('atenciones:getDetalles error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:addDetalle', (_event, data: { atencionId: number; insumoId: number; cantidad: number; precio: number; subtotal?: number }) => {
    try {
      const db = getDb();
      const subtotal = data.subtotal ?? data.cantidad * data.precio;
      db.prepare(
        'INSERT INTO detalle_atenciones (atencion_id, insumo_id, cantidad, precio, subtotal) VALUES (?, ?, ?, ?, ?)'
      ).run(data.atencionId, data.insumoId, data.cantidad, data.precio, subtotal);

      // Descontar stock y registrar movimiento si no es infinito
      const inf = (db.prepare('SELECT stock_infinito FROM insumos WHERE id = ?').get(data.insumoId) as { stock_infinito: number } | undefined)?.stock_infinito;
      if (!inf) {
        db.prepare('UPDATE insumos SET stock = MAX(0, stock - ?) WHERE id = ?').run(data.cantidad, data.insumoId);
        db.prepare("INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion) VALUES (?, 'EGRESO', ?, datetime('now'), 'Consulta')").run(data.insumoId, data.cantidad);
      }

      const { total } = recomputeTotal(db, data.atencionId);
      db.prepare('UPDATE atenciones SET total = ? WHERE id = ?').run(total, data.atencionId);
      return { ok: true, total };
    } catch (err) {
      console.error('atenciones:addDetalle error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:removeDetalle', (_event, detalleId: number, atencionId: number) => {
    try {
      const db = getDb();
      // Restaurar stock antes de eliminar
      const det = db.prepare('SELECT insumo_id, cantidad FROM detalle_atenciones WHERE id = ?').get(detalleId) as { insumo_id: number; cantidad: number } | undefined;
      if (det) {
        db.prepare('UPDATE insumos SET stock = stock + ? WHERE id = ? AND stock_infinito = 0').run(det.cantidad, det.insumo_id);
      }
      db.prepare('DELETE FROM detalle_atenciones WHERE id = ?').run(detalleId);

      const { total } = recomputeTotal(db, atencionId);
      db.prepare('UPDATE atenciones SET total = ? WHERE id = ?').run(total, atencionId);
      return { ok: true, total };
    } catch (err) {
      console.error('atenciones:removeDetalle error:', err);
      throw err;
    }
  });

  ipcMain.handle('atenciones:confirmar', (_event, data: {
    atencionId: number;
    precioServicio: number;
    items: { insumoId: number; cantidad: number; precio: number; subtotal: number }[];
  }) => {
    const db = getDb();
    db.exec('BEGIN');
    try {
      const insertDet = db.prepare(
        'INSERT INTO detalle_atenciones (atencion_id, insumo_id, cantidad, precio, subtotal) VALUES (?, ?, ?, ?, ?)'
      );
      const insMov = db.prepare("INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion) VALUES (?, 'EGRESO', ?, datetime('now'), 'Consulta')");
      for (const item of data.items) {
        insertDet.run(data.atencionId, item.insumoId, item.cantidad, item.precio, item.subtotal);
        // Descontar stock y registrar movimiento si no es infinito
        const inf = (db.prepare('SELECT stock_infinito FROM insumos WHERE id = ?').get(item.insumoId) as { stock_infinito: number } | undefined)?.stock_infinito;
        if (!inf) {
          db.prepare('UPDATE insumos SET stock = MAX(0, stock - ?) WHERE id = ?').run(item.cantidad, item.insumoId);
          insMov.run(item.insumoId, item.cantidad);
        }
      }

      const { total } = recomputeTotal(db, data.atencionId, data.precioServicio);
      db.prepare(
        `UPDATE atenciones
         SET estado = 'completado', hora_fin = datetime('now'), precio_servicio = ?, total = ?
         WHERE id = ?`
      ).run(data.precioServicio, total, data.atencionId);

      db.exec('COMMIT');

      return db.prepare(`
        SELECT ${ATENCION_COLS}
        FROM atenciones a
        LEFT JOIN personas  p  ON a.persona_id  = p.id
        LEFT JOIN personal  pe ON a.personal_id = pe.id
        WHERE a.id = ?
      `).get(data.atencionId);
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });
}

// ── helpers ───────────────────────────────────────────────────────────────────

import type { DatabaseSync } from 'node:sqlite';

function recomputeTotal(db: DatabaseSync, atencionId: number | bigint, overridePrecioServicio?: number): { total: number } {
  const { insumos } = db.prepare(
    `SELECT COALESCE(SUM(COALESCE(subtotal, cantidad * precio)), 0) AS insumos
     FROM detalle_atenciones WHERE atencion_id = ?`
  ).get(atencionId) as { insumos: number };

  let ps: number;
  if (overridePrecioServicio !== undefined) {
    ps = overridePrecioServicio;
  } else {
    const row = db.prepare('SELECT COALESCE(precio_servicio, 0) AS ps FROM atenciones WHERE id = ?').get(atencionId) as { ps: number };
    ps = row.ps;
  }
  return { total: ps + insumos };
}
