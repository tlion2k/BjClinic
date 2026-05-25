import { DatabaseSync } from 'node:sqlite';
import * as path from 'path';
import { app } from 'electron';
import { seedDb } from './seed';

let db: DatabaseSync;

export function initDb(): void {
  const dbPath = path.join(app.getPath('userData'), 'bjclinic.db');
  db = new DatabaseSync(dbPath);

  db.exec(`PRAGMA journal_mode = WAL`);
  db.exec(`PRAGMA foreign_keys = ON`);

  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      correo TEXT NOT NULL UNIQUE,
      contrasena TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'EMPLEADO',
      activo INTEGER NOT NULL DEFAULT 1,
      fecha_creacion TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS personas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT,
      correo TEXT,
      direccion TEXT,
      fecha_nacimiento TEXT,
      observaciones TEXT,
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS personal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT,
      correo TEXT UNIQUE,
      especialidad TEXT,
      comision REAL NOT NULL DEFAULT 0,
      estado TEXT DEFAULT 'disponible',
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS insumos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      codigo TEXT UNIQUE,
      stock INTEGER NOT NULL DEFAULT 0,
      precio_compra REAL,
      precio_venta REAL,
      categoria TEXT,
      activo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS movimientos_insumos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      insumo_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      observacion TEXT,
      FOREIGN KEY (insumo_id) REFERENCES insumos(id)
    );

    CREATE TABLE IF NOT EXISTS atenciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      persona_id INTEGER NOT NULL,
      personal_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      hora_inicio TEXT,
      hora_fin TEXT,
      observaciones TEXT,
      total REAL NOT NULL DEFAULT 0,
      estado TEXT DEFAULT 'citado',
      FOREIGN KEY (persona_id) REFERENCES personas(id),
      FOREIGN KEY (personal_id) REFERENCES personal(id)
    );

    CREATE TABLE IF NOT EXISTS detalle_atenciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      atencion_id INTEGER NOT NULL,
      insumo_id INTEGER NOT NULL,
      cantidad INTEGER NOT NULL,
      precio REAL,
      FOREIGN KEY (atencion_id) REFERENCES atenciones(id),
      FOREIGN KEY (insumo_id) REFERENCES insumos(id)
    );

    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      persona_id INTEGER,
      personal_id INTEGER,
      fecha TEXT NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      metodo_pago TEXT DEFAULT 'efectivo',
      estado TEXT DEFAULT 'completada'
    );

    CREATE TABLE IF NOT EXISTS detalle_ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venta_id INTEGER NOT NULL,
      insumo_id INTEGER NOT NULL,
      cantidad INTEGER NOT NULL,
      precio REAL NOT NULL,
      FOREIGN KEY (venta_id) REFERENCES ventas(id),
      FOREIGN KEY (insumo_id) REFERENCES insumos(id)
    );

    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER,
      accion TEXT NOT NULL,
      fecha TEXT NOT NULL,
      descripcion TEXT
    );

    CREATE TABLE IF NOT EXISTS configuracion (
      clave TEXT PRIMARY KEY,
      valor TEXT
    );

    CREATE TABLE IF NOT EXISTS asistencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      personal_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      hora_entrada TEXT,
      hora_salida TEXT,
      FOREIGN KEY (personal_id) REFERENCES personal(id),
      UNIQUE(personal_id, fecha)
    );

    INSERT OR IGNORE INTO usuarios (correo, contrasena, rol, fecha_creacion)
    VALUES ('admin@bjclinic.com', 'admin123', 'ADMINISTRADOR', datetime('now'));
  `);

  // Migraciones: agregar columnas nuevas si no existen (bases de datos anteriores)
  const migrations = [
    `ALTER TABLE atenciones         ADD COLUMN precio_servicio     REAL    NOT NULL DEFAULT 0`,
    `ALTER TABLE insumos            ADD COLUMN stock_infinito      INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE insumos            ADD COLUMN promo_cantidad      INTEGER`,
    `ALTER TABLE insumos            ADD COLUMN promo_precio        REAL`,
    `ALTER TABLE detalle_atenciones ADD COLUMN subtotal            REAL`,
    `ALTER TABLE personas           ADD COLUMN rut                 TEXT`,
    // Promociones con estado y fechas de vigencia
    `ALTER TABLE insumos            ADD COLUMN promo_activo        INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE insumos            ADD COLUMN promo_fecha_inicio  TEXT`,
    `ALTER TABLE insumos            ADD COLUMN promo_fecha_fin     TEXT`,
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch { /* columna ya existe */ }
  }

  seedDb(db);
}

export function getDb(): DatabaseSync {
  return db;
}
