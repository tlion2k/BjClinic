import { ipcMain } from 'electron';
import { getDb } from '../db/index';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

const VENTA_COLS = `
  v.id,
  v.persona_id   AS personaId,
  v.personal_id  AS personalId,
  v.fecha,
  v.total,
  v.metodo_pago  AS metodoPago,
  v.estado,
  p.nombre       AS personaNombre,
  pe.nombre      AS personalNombre
`;

export function registerVentasHandlers(): void {
  const db = getDb();

  ipcMain.handle('ventas:list', (_e, filtros?: { fecha?: string; estado?: string }) => {
    let sql = `
      SELECT ${VENTA_COLS}
      FROM ventas v
      LEFT JOIN personas  p  ON p.id  = v.persona_id
      LEFT JOIN personal  pe ON pe.id = v.personal_id
      WHERE 1=1
    `;
    const params: Val[] = [];

    if (filtros?.fecha) {
      sql += ` AND date(v.fecha) = ?`;
      params.push(filtros.fecha);
    }
    if (filtros?.estado) {
      sql += ` AND v.estado = ?`;
      params.push(filtros.estado);
    }

    sql += ` ORDER BY v.fecha DESC, v.id DESC`;
    return db.prepare(sql).all(...params);
  });

  ipcMain.handle('ventas:create', (_e, data: {
    personaId?: number | null;
    personalId?: number | null;
    fecha: string;
    metodoPago: string;
    detalles: { insumoId: number; cantidad: number; precio: number }[];
  }) => {
    const { personaId, personalId, fecha, metodoPago, detalles } = data;

    if (!detalles || detalles.length === 0) {
      throw new Error('La venta debe tener al menos un item');
    }

    const total = detalles.reduce((sum, d) => sum + d.cantidad * d.precio, 0);

    const insertVenta = db.prepare(`
      INSERT INTO ventas (persona_id, personal_id, fecha, total, metodo_pago, estado)
      VALUES (?, ?, ?, ?, ?, 'completada')
    `);
    const insertDetalle = db.prepare(`
      INSERT INTO detalle_ventas (venta_id, insumo_id, cantidad, precio)
      VALUES (?, ?, ?, ?)
    `);
    const updateStock = db.prepare(`
      UPDATE insumos SET stock = MAX(0, stock - ?) WHERE id = ? AND stock_infinito = 0
    `);
    const insertMovimiento = db.prepare(`
      INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion)
      VALUES (?, 'EGRESO', ?, datetime('now'), 'Venta')
    `);

    db.exec('BEGIN');
    try {
      const result = insertVenta.run(
        v(personaId ?? null),
        v(personalId ?? null),
        v(fecha),
        v(total),
        v(metodoPago),
      );
      const ventaId = Number(result.lastInsertRowid);

      for (const d of detalles) {
        insertDetalle.run(v(ventaId), v(d.insumoId), v(d.cantidad), v(d.precio));
        // Solo descontar y registrar movimiento si no es stock infinito
        const inf = (db.prepare('SELECT stock_infinito FROM insumos WHERE id = ?').get(v(d.insumoId)) as { stock_infinito: number } | undefined)?.stock_infinito;
        if (!inf) {
          updateStock.run(v(d.cantidad), v(d.insumoId));
          insertMovimiento.run(v(d.insumoId), v(d.cantidad));
        }
      }

      db.exec('COMMIT');

      return db.prepare(`
        SELECT ${VENTA_COLS}
        FROM ventas v
        LEFT JOIN personas  p  ON p.id  = v.persona_id
        LEFT JOIN personal  pe ON pe.id = v.personal_id
        WHERE v.id = ?
      `).get(v(ventaId));
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  });

  ipcMain.handle('ventas:setEstado', (_e, id: number, estado: string) => {
    if (estado === 'anulada') {
      // Restore stock for each detalle
      const detalles = db.prepare(
        `SELECT insumo_id, cantidad FROM detalle_ventas WHERE venta_id = ?`
      ).all(v(id)) as { insumo_id: number; cantidad: number }[];

      const restoreStock = db.prepare(
        `UPDATE insumos SET stock = stock + ? WHERE id = ? AND stock_infinito = 0`
      );
      const insertMovimiento = db.prepare(`
        INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion)
        VALUES (?, 'INGRESO', ?, datetime('now'), 'Anulación de venta')
      `);

      db.exec('BEGIN');
      try {
        for (const d of detalles) {
          // Solo restaurar y registrar movimiento si no es stock infinito
          const inf = (db.prepare('SELECT stock_infinito FROM insumos WHERE id = ?').get(v(d.insumo_id)) as { stock_infinito: number } | undefined)?.stock_infinito;
          if (!inf) {
            restoreStock.run(v(d.cantidad), v(d.insumo_id));
            insertMovimiento.run(v(d.insumo_id), v(d.cantidad));
          }
        }
        db.prepare(`UPDATE ventas SET estado = ? WHERE id = ?`).run(v(estado), v(id));
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    } else {
      db.prepare(`UPDATE ventas SET estado = ? WHERE id = ?`).run(v(estado), v(id));
    }

    return { ok: true };
  });

  ipcMain.handle('ventas:getDetalles', (_e, ventaId: number) => {
    return db.prepare(`
      SELECT
        dv.id,
        dv.venta_id    AS ventaId,
        dv.insumo_id   AS insumoId,
        dv.cantidad,
        dv.precio,
        i.nombre       AS insumoNombre
      FROM detalle_ventas dv
      JOIN insumos i ON i.id = dv.insumo_id
      WHERE dv.venta_id = ?
    `).all(v(ventaId));
  });
}
