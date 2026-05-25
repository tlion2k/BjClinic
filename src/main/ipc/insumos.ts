import { ipcMain } from 'electron';
import { getDb } from '../db';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

const COLS = `id, nombre, codigo, stock,
              precio_compra      AS precioCompra,
              precio_venta       AS precioVenta,
              categoria,
              stock_infinito     AS stockInfinito,
              promo_cantidad     AS promoCantidad,
              promo_precio       AS promoPrecio,
              promo_activo       AS promoActivo,
              promo_fecha_inicio AS promoFechaInicio,
              promo_fecha_fin    AS promoFechaFin,
              activo`;

export function registerInsumosHandlers(): void {
  ipcMain.handle('insumos:list', () => {
    try {
      // Primero los que tienen código (ordenados por código), luego los sin código (por nombre)
      return getDb().prepare(
        `SELECT ${COLS} FROM insumos WHERE activo = 1
         ORDER BY CASE WHEN codigo IS NULL OR codigo = '' THEN 1 ELSE 0 END ASC,
                  codigo ASC, nombre ASC`
      ).all();
    } catch (err) {
      console.error('insumos:list error:', err);
      throw err;
    }
  });

  ipcMain.handle('insumos:create', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      const info = db.prepare(
        `INSERT INTO insumos
           (nombre, codigo, stock, precio_compra, precio_venta, categoria,
            stock_infinito, promo_cantidad, promo_precio,
            promo_activo, promo_fecha_inicio, promo_fecha_fin)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        v(data.nombre), v(data.codigo), v(data.stock) ?? 0,
        v(data.precioCompra), v(data.precioVenta), v(data.categoria),
        data.stockInfinito ? 1 : 0, v(data.promoCantidad), v(data.promoPrecio),
        data.promoActivo !== 0 ? 1 : 0,
        v(data.promoFechaInicio), v(data.promoFechaFin),
      );
      return db.prepare(`SELECT ${COLS} FROM insumos WHERE id = ?`).get(info.lastInsertRowid as bigint);
    } catch (err) {
      console.error('insumos:create error:', err);
      throw err;
    }
  });

  ipcMain.handle('insumos:update', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      db.prepare(
        `UPDATE insumos
         SET nombre=?, codigo=?, stock=?, precio_compra=?, precio_venta=?, categoria=?,
             stock_infinito=?, promo_cantidad=?, promo_precio=?,
             promo_activo=?, promo_fecha_inicio=?, promo_fecha_fin=?
         WHERE id=?`
      ).run(
        v(data.nombre), v(data.codigo), v(data.stock) ?? 0,
        v(data.precioCompra), v(data.precioVenta), v(data.categoria),
        data.stockInfinito ? 1 : 0, v(data.promoCantidad), v(data.promoPrecio),
        data.promoActivo !== 0 ? 1 : 0,
        v(data.promoFechaInicio), v(data.promoFechaFin),
        v(data.id),
      );
      return db.prepare(`SELECT ${COLS} FROM insumos WHERE id = ?`).get(v(data.id));
    } catch (err) {
      console.error('insumos:update error:', err);
      throw err;
    }
  });

  ipcMain.handle('insumos:delete', (_event, id: number) => {
    try {
      getDb().prepare('UPDATE insumos SET activo = 0 WHERE id = ?').run(id);
      return { ok: true };
    } catch (err) {
      console.error('insumos:delete error:', err);
      throw err;
    }
  });

  ipcMain.handle('insumos:movimiento', (_event, data: { insumoId: number; tipo: string; cantidad: number; observacion?: string }) => {
    try {
      const db = getDb();
      db.prepare(
        'INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion) VALUES (?, ?, ?, ?, ?)'
      ).run(data.insumoId, data.tipo, data.cantidad, new Date().toISOString(), data.observacion ?? null);

      const row = db.prepare('SELECT stock, stock_infinito AS stockInfinito FROM insumos WHERE id = ?').get(data.insumoId) as { stock: number; stockInfinito: number } | undefined;
      // Si stock infinito no se modifica
      if (row?.stockInfinito) return { ok: true, stock: -1 };

      let nuevoStock = row?.stock ?? 0;
      if (data.tipo === 'INGRESO') nuevoStock += data.cantidad;
      else if (data.tipo === 'EGRESO') nuevoStock -= data.cantidad;
      else nuevoStock = data.cantidad;
      nuevoStock = Math.max(0, nuevoStock);

      db.prepare('UPDATE insumos SET stock = ? WHERE id = ?').run(nuevoStock, data.insumoId);
      return { ok: true, stock: nuevoStock };
    } catch (err) {
      console.error('insumos:movimiento error:', err);
      throw err;
    }
  });
}
