import { ipcMain, dialog, app } from 'electron';
import { getDb } from '../db/index';
import * as fs from 'fs';
import * as path from 'path';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

export function registerAjustesHandlers(): void {
  const db = getDb();

  ipcMain.handle('ajustes:get', () => {
    const rows = db.prepare(`SELECT clave, valor FROM configuracion`).all() as { clave: string; valor: string }[];
    return Object.fromEntries(rows.map(r => [r.clave, r.valor]));
  });

  ipcMain.handle('ajustes:set', (_e, data: Record<string, string>) => {
    const upsert = db.prepare(`INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)`);
    db.exec('BEGIN');
    try {
      for (const [clave, valor] of Object.entries(data)) {
        upsert.run(v(clave), v(valor));
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return { ok: true };
  });

  ipcMain.handle('ajustes:backup', async () => {
    const dbPath = path.join(app.getPath('userData'), 'bjclinic.db');
    const fecha = new Date().toISOString().slice(0, 10);

    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Guardar respaldo',
      defaultPath: `bjclinic_backup_${fecha}.db`,
      filters: [{ name: 'Base de datos SQLite', extensions: ['db'] }],
    });

    if (canceled || !filePath) return { ok: false, mensaje: 'Cancelado' };

    fs.copyFileSync(dbPath, filePath);
    return { ok: true, mensaje: `Respaldo guardado en: ${filePath}` };
  });
}
