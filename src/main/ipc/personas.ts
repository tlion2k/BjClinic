import { ipcMain } from 'electron';
import { getDb } from '../db';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

const COLS = `id, nombre, telefono, correo, direccion, rut,
              fecha_nacimiento AS fechaNacimiento,
              observaciones, activo`;

export function registerPersonasHandlers(): void {
  ipcMain.handle('personas:list', () => {
    try {
      return getDb().prepare(`SELECT ${COLS} FROM personas WHERE activo = 1 ORDER BY nombre`).all();
    } catch (err) {
      console.error('personas:list error:', err);
      throw err;
    }
  });

  ipcMain.handle('personas:create', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      const info = db.prepare(
        'INSERT INTO personas (nombre, telefono, correo, direccion, fecha_nacimiento, observaciones, rut) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(v(data.nombre), v(data.telefono), v(data.correo), v(data.direccion), v(data.fechaNacimiento), v(data.observaciones), v(data.rut));
      return db.prepare(`SELECT ${COLS} FROM personas WHERE id = ?`).get(info.lastInsertRowid as bigint);
    } catch (err) {
      console.error('personas:create error:', err);
      throw err;
    }
  });

  ipcMain.handle('personas:update', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      db.prepare(
        'UPDATE personas SET nombre=?, telefono=?, correo=?, direccion=?, fecha_nacimiento=?, observaciones=?, rut=? WHERE id=?'
      ).run(v(data.nombre), v(data.telefono), v(data.correo), v(data.direccion), v(data.fechaNacimiento), v(data.observaciones), v(data.rut), v(data.id));
      return db.prepare(`SELECT ${COLS} FROM personas WHERE id = ?`).get(v(data.id));
    } catch (err) {
      console.error('personas:update error:', err);
      throw err;
    }
  });

  ipcMain.handle('personas:delete', (_event, id: number) => {
    try {
      getDb().prepare('UPDATE personas SET activo = 0 WHERE id = ?').run(id);
      return { ok: true };
    } catch (err) {
      console.error('personas:delete error:', err);
      throw err;
    }
  });

  ipcMain.handle('personas:historial', (_event, personaId: number) => {
    try {
      return getDb().prepare(`
        SELECT a.id, a.fecha, a.hora_inicio AS horaInicio, a.hora_fin AS horaFin,
               a.estado, a.total, a.observaciones,
               p.nombre AS personalNombre, p.especialidad
        FROM atenciones a
        JOIN personal p ON p.id = a.personal_id
        WHERE a.persona_id = ?
        ORDER BY a.fecha DESC
        LIMIT 20
      `).all(v(personaId));
    } catch (err) {
      console.error('personas:historial error:', err);
      throw err;
    }
  });
}
