import { ipcMain } from 'electron';
import { getDb } from '../db';

export function registerAuthHandlers(): void {
  ipcMain.handle('auth:login', (_event, email: string, password: string) => {
    try {
      const db = getDb();
      const user = db.prepare(
        'SELECT correo, contrasena, rol FROM usuarios WHERE correo = ? AND activo = 1'
      ).get(email.trim().toLowerCase()) as { correo: string; contrasena: string; rol: string } | undefined;

      if (!user || user.contrasena !== password) return null;
      return { correo: user.correo, rol: user.rol };
    } catch (err) {
      console.error('auth:login error:', err);
      throw err;
    }
  });
}
