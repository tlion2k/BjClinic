import { ipcMain } from 'electron';
import { getDb } from '../db';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

export function registerPersonalHandlers(): void {
  ipcMain.handle('personal:list', () => {
    try {
      return getDb().prepare('SELECT * FROM personal WHERE activo = 1 ORDER BY nombre').all();
    } catch (err) {
      console.error('personal:list error:', err);
      throw err;
    }
  });

  ipcMain.handle('personal:create', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      const info = db.prepare(
        'INSERT INTO personal (nombre, telefono, correo, especialidad, comision, estado) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(v(data.nombre), v(data.telefono), v(data.correo), v(data.especialidad), v(data.comision) ?? 0, v(data.estado) ?? 'disponible');

      return db.prepare('SELECT * FROM personal WHERE id = ?').get(info.lastInsertRowid as bigint);
    } catch (err) {
      console.error('personal:create error:', err);
      throw err;
    }
  });

  ipcMain.handle('personal:update', (_event, data: Record<string, unknown>) => {
    try {
      const db = getDb();
      db.prepare(
        'UPDATE personal SET nombre=?, telefono=?, correo=?, especialidad=?, comision=?, estado=? WHERE id=?'
      ).run(v(data.nombre), v(data.telefono), v(data.correo), v(data.especialidad), v(data.comision) ?? 0, v(data.estado) ?? 'disponible', v(data.id));

      return db.prepare('SELECT * FROM personal WHERE id = ?').get(v(data.id));
    } catch (err) {
      console.error('personal:update error:', err);
      throw err;
    }
  });

  ipcMain.handle('personal:delete', (_event, id: number) => {
    try {
      getDb().prepare('UPDATE personal SET activo = 0 WHERE id = ?').run(id);
      return { ok: true };
    } catch (err) {
      console.error('personal:delete error:', err);
      throw err;
    }
  });

  ipcMain.handle('personal:setEstado', (_event, id: number, estado: string) => {
    try {
      getDb().prepare('UPDATE personal SET estado = ? WHERE id = ?').run(estado, id);
      return { ok: true };
    } catch (err) {
      console.error('personal:setEstado error:', err);
      throw err;
    }
  });

  ipcMain.handle('personal:agenda', (_event, personalId: number, fecha: string) => {
    try {
      return getDb().prepare(`
        SELECT a.id, a.fecha, a.hora_inicio AS horaInicio, a.hora_fin AS horaFin,
               a.estado, a.total, a.observaciones,
               pe.nombre AS personaNombre, pe.telefono AS personaTelefono
        FROM atenciones a
        JOIN personas pe ON pe.id = a.persona_id
        WHERE a.personal_id = ? AND a.fecha LIKE ?
        ORDER BY a.hora_inicio
      `).all(v(personalId), `${fecha}%`);
    } catch (err) {
      console.error('personal:agenda error:', err);
      throw err;
    }
  });
}
