import { ipcMain } from 'electron';
import { getDb } from '../db/index';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

export function registerAsistenciaHandlers(): void {
  const db = getDb();

  ipcMain.handle('asistencia:list', (_e, filtros?: { mes?: string; personalId?: number }) => {
    let q = `
      SELECT a.id, a.personal_id AS personalId, a.fecha,
             a.hora_entrada AS horaEntrada, a.hora_salida AS horaSalida,
             p.nombre AS personalNombre, p.especialidad
      FROM asistencia a
      JOIN personal p ON p.id = a.personal_id
      WHERE 1=1
    `;
    const params: Val[] = [];
    if (filtros?.mes)        { q += ` AND a.fecha LIKE ?`;      params.push(`${filtros.mes}%`); }
    if (filtros?.personalId) { q += ` AND a.personal_id = ?`;   params.push(filtros.personalId); }
    q += ` ORDER BY a.fecha DESC, p.nombre`;
    return db.prepare(q).all(...params);
  });

  ipcMain.handle('asistencia:registrar', (_e, data: {
    personalId: number;
    fecha: string;
    horaEntrada?: string | null;
    horaSalida?: string | null;
  }) => {
    db.prepare(`
      INSERT INTO asistencia (personal_id, fecha, hora_entrada, hora_salida)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(personal_id, fecha) DO UPDATE SET
        hora_entrada = COALESCE(excluded.hora_entrada, asistencia.hora_entrada),
        hora_salida  = COALESCE(excluded.hora_salida,  asistencia.hora_salida)
    `).run(v(data.personalId), v(data.fecha), v(data.horaEntrada ?? null), v(data.horaSalida ?? null));
    return { ok: true };
  });

  ipcMain.handle('asistencia:delete', (_e, id: number) => {
    db.prepare(`DELETE FROM asistencia WHERE id = ?`).run(v(id));
    return { ok: true };
  });

  ipcMain.handle('asistencia:resumen', (_e, mes: string) => {
    return db.prepare(`
      SELECT p.id, p.nombre, p.especialidad,
             COUNT(a.id) AS diasAsistidos
      FROM personal p
      LEFT JOIN asistencia a ON a.personal_id = p.id AND a.fecha LIKE ?
      WHERE p.activo = 1
      GROUP BY p.id
      ORDER BY diasAsistidos DESC, p.nombre
    `).all(`${mes}%`);
  });
}
