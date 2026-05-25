import type { DatabaseSync } from 'node:sqlite';

type Val = null | number | string | bigint | Uint8Array;
const v = (x: unknown): Val => (x == null ? null : (x as Val));

// Returns ISO date string offset by `days` from today
function daysAgo(days: number, time = '10:00'): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.toISOString().slice(0, 10)} ${time}`;
}

export function seedDb(db: DatabaseSync): void {
  const count = (db.prepare('SELECT COUNT(*) AS n FROM personas').get() as { n: number }).n;
  if (count > 0) return; // already seeded

  db.exec('BEGIN');
  try {
    // ── PERSONAS ─────────────────────────────────────────────────────────────
    const insPersona = db.prepare(`
      INSERT INTO personas (nombre, telefono, correo, direccion, fecha_nacimiento, observaciones, rut)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // [nombre, telefono, correo, direccion, fechaNacimiento, observaciones, rut]
    const personas: [string, string, string | null, string, string, string | null, string][] = [
      ['María García López',      '987654321', 'maria.garcia@gmail.com',    'Av. Larco 123, Miraflores',          '1990-03-15', 'Alérgica al níquel',             '12.345.678-9'],
      ['Carmen Rodríguez Flores', '976543210', 'carmen.r@hotmail.com',      'Jr. Quilca 45, Lima',                '1985-07-22', null,                             '9.876.543-2' ],
      ['Ana Torres Medina',       '965432109', null,                         'Av. Javier Prado 789, San Isidro',   '1978-11-08', 'Piel sensible',                  '11.234.567-K'],
      ['Lucía Hernández Vega',    '954321098', 'lucia.h@gmail.com',         'Calle Los Pinos 12, Surco',          '1995-05-30', null,                             '8.765.432-1' ],
      ['Patricia Quispe Mamani',  '943210987', null,                         'Jr. Huancayo 67, Breña',             '1988-09-14', 'Prefiere citas en la tarde',     '14.567.890-3'],
      ['Rosa Mendoza Cruz',       '932109876', 'rosa.mendoza@yahoo.com',    'Av. Brasil 234, Pueblo Libre',       '1972-01-20', null,                             '7.654.321-0' ],
      ['Sofía Vargas Ríos',       '921098765', 'sofia.v@gmail.com',         'Calle Las Begonias 55, San Isidro', '2000-12-05', 'Primera visita',                  '15.678.901-2'],
      ['Elena Castro Pinto',      '910987654', null,                         'Av. Universitaria 456, San Miguel', '1983-04-18', null,                             '10.987.654-K'],
    ];

    const pIds = personas.map(p => Number(insPersona.run(...p.map(v)).lastInsertRowid));

    // ── PERSONAL ─────────────────────────────────────────────────────────────
    const insPersonal = db.prepare(`
      INSERT OR IGNORE INTO personal (nombre, telefono, correo, especialidad, comision, estado)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const personalData: [string, string, string, string, number, string][] = [
      ['Dra. Sandra Lima',   '972345678', 'sandra.lima@bjclinic.com',    'Estética y cosmetología', 25.0, 'disponible'],
      ['Dr. Carlos Sánchez', '981234567', 'carlos.sanchez@bjclinic.com', 'Dermatología',            30.0, 'disponible'],
      ['Téc. Jorge Morales', '963456789', 'jorge.morales@bjclinic.com',  'Masajes terapéuticos',    20.0, 'disponible'],
      ['Lic. Valeria Díaz',  '954567890', 'valeria.diaz@bjclinic.com',   'Nutrición y bienestar',   28.0, 'ausente'   ],
    ];

    const peIds = personalData.map(p => {
      const res = insPersonal.run(...p.map(v));
      if (res.lastInsertRowid) return Number(res.lastInsertRowid);
      return (db.prepare('SELECT id FROM personal WHERE correo = ?').get(v(p[2])) as { id: number }).id;
    });

    // ── INSUMOS ──────────────────────────────────────────────────────────────
    // stock_infinito=1 → no descuenta stock; promo_cantidad + promo_precio → precio de paquete
    const insInsumo = db.prepare(`
      INSERT OR IGNORE INTO insumos
        (nombre, codigo, stock, precio_compra, precio_venta, categoria, stock_infinito, promo_cantidad, promo_precio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // [nombre, codigo, stock, precioCompra, precioVenta, categoria, stockInfinito, promoCantidad, promoPrecio]
    const insumosData: [string, string, number, number, number, string, number, number | null, number | null][] = [
      ['Crema hidratante facial SPF50', 'INS001', 15, 25.00,  45.00, 'Cremas',           0, null, null  ],
      ['Suero vitamina C 30ml',         'INS002',  8, 35.00,  65.00, 'Sueros',           0, null, null  ],
      ['Mascarilla de arcilla 100g',    'INS003',  6, 12.00,  25.00, 'Mascarillas',      0,    2, 40.00 ], // 2×40
      ['Aceite de argán 50ml',          'INS004', 20, 18.00,  35.00, 'Aceites',          0, null, null  ],
      ['Exfoliante corporal 200g',      'INS005',  4, 22.00,  40.00, 'Exfoliantes',      0, null, null  ],
      ['Colágeno en polvo 200g',        'INS006', 12, 45.00,  85.00, 'Suplementos',      0,    3, 220.00], // 3×220
      ['Tónico floral facial 100ml',    'INS007',  5, 20.00,  38.00, 'Tónicos',          0, null, null  ],
      ['Protector solar FPS70 60ml',    'INS008',  2, 30.00,  55.00, 'Protección solar', 0, null, null  ],
      ['Ampolla vitamina E x12',        'INS009', 30,  8.00,  18.00, 'Ampollas',         0,    2, 30.00 ], // 2×30
      ['Gel aloe vera 250ml',           'INS010', 18, 15.00,  28.00, 'Geles',            0, null, null  ],
      ['Guantes desechables (caja×100)','INS011',  5,  8.00,  15.00, 'Descartables',     0,    2, 25.00 ], // 2×25
      ['Papel camilla (rollo)',         'INS012',  0,  5.00,   0.00, 'Descartables',     1, null, null  ], // stock infinito
    ];

    const iIds = insumosData.map(i => {
      const res = insInsumo.run(...i.map(v));
      if (res.lastInsertRowid) return Number(res.lastInsertRowid);
      return (db.prepare('SELECT id FROM insumos WHERE codigo = ?').get(v(i[1])) as { id: number }).id;
    });

    // ── ATENCIONES ───────────────────────────────────────────────────────────
    const insAtencion = db.prepare(`
      INSERT INTO atenciones
        (persona_id, personal_id, fecha, hora_inicio, hora_fin, total, estado, observaciones, precio_servicio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insDetAten = db.prepare(`
      INSERT INTO detalle_atenciones (atencion_id, insumo_id, cantidad, precio, subtotal)
      VALUES (?, ?, ?, ?, ?)
    `);

    // [personaIdx, personalIdx, daysAgo, horaInicio, horaFin, estado, obs, precioServicio, detalles:[insumoIdx,cant,precio]]
    type AtenData = [number, number, number, string, string | null, string, string | null, number, [number, number, number][]];
    const atenciones: AtenData[] = [
      [0, 0, 28, '09:00', '10:30', 'completado', 'Facial completo + hidratación', 50, [[0,1,45],[1,1,65],[6,1,38]]],
      [2, 1, 25, '11:00', '12:00', 'completado', 'Revisión dermatológica',        60, [[7,1,55],[8,2,18]]        ],
      [1, 2, 20, '15:00', '16:30', 'completado', 'Masaje relajante',              45, [[3,2,35],[9,1,28]]        ],
      [3, 0, 15, '09:30', '11:00', 'completado', 'Tratamiento anti-acné',         55, [[2,1,25],[1,1,65],[8,3,18]]],
      [4, 1, 10, '14:00', '15:00', 'completado', 'Limpieza facial profunda',      50, [[0,1,45],[2,1,25]]        ],
      [5, 0,  7, '10:00', '11:30', 'completado', 'Hidratación y exfoliación',     50, [[4,1,40],[9,1,28],[6,1,38]]],
      [6, 2,  3, '16:00', '17:00', 'completado', 'Masaje terapéutico espalda',    45, [[3,1,35],[9,1,28]]        ],
      [7, 1,  2, '09:00', '10:00', 'completado', 'Evaluación de piel',            60, [[7,1,55]]                 ],
      [0, 0,  1, '11:00', '12:30', 'completado', 'Sesión de rejuvenecimiento',    70, [[1,2,65],[8,5,18]]        ],
      [3, 2,  0, '09:00', null,    'citado',     'Masaje deportivo',               0, []                         ],
      [2, 0,  0, '10:30', null,    'citado',     null,                             0, []                         ],
      [1, 1,  0, '14:00', null,    'cancelado',  'Cliente no se presentó',         0, []                         ],
    ];

    for (const [pi, pei, ago, hi, hf, estado, obs, precioServicio, dets] of atenciones) {
      const fecha = daysAgo(ago, hi);
      const insumoTotal = dets.reduce((s, [, cant, precio]) => s + cant * precio, 0);
      const total = precioServicio + insumoTotal;
      const res = insAtencion.run(
        v(pIds[pi]), v(peIds[pei]), v(fecha), v(hi), v(hf), v(total), v(estado), v(obs), v(precioServicio),
      );
      const atencionId = Number(res.lastInsertRowid);
      for (const [ii, cant, precio] of dets) {
        insDetAten.run(v(atencionId), v(iIds[ii]), v(cant), v(precio), v(cant * precio));
      }
    }

    // ── VENTAS ───────────────────────────────────────────────────────────────
    const insVenta = db.prepare(`
      INSERT INTO ventas (persona_id, personal_id, fecha, total, metodo_pago, estado)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insDetVenta = db.prepare(`
      INSERT INTO detalle_ventas (venta_id, insumo_id, cantidad, precio)
      VALUES (?, ?, ?, ?)
    `);
    const updStock = db.prepare(`UPDATE insumos SET stock = MAX(0, stock - ?) WHERE id = ? AND stock_infinito = 0`);
    const insMov = db.prepare(`
      INSERT INTO movimientos_insumos (insumo_id, tipo, cantidad, fecha, observacion)
      VALUES (?, 'EGRESO', ?, datetime('now'), 'Venta')
    `);

    // [personaIdx|null, personalIdx|null, daysAgo, metodo, estado, detalles:[insumoIdx,cant,precio]]
    const ventas: [number | null, number | null, number, string, string, [number, number, number][]][] = [
      [0,    0,    27, 'efectivo',      'completada', [[0,1,45],[6,1,38]]   ],
      [2,    1,    22, 'tarjeta',       'completada', [[7,1,55],[8,3,18]]   ],
      [1,    2,    18, 'efectivo',      'completada', [[9,2,28],[3,1,35]]   ],
      [null, 0,    12, 'transferencia', 'completada', [[1,1,65],[5,1,85]]   ],
      [4,    1,     8, 'tarjeta',       'completada', [[0,2,45],[2,1,25]]   ],
      [5,    0,     5, 'efectivo',      'completada', [[8,2,55],[9,1,28]]   ],
      [3,    2,     2, 'efectivo',      'anulada',    [[6,1,38]]            ],
      [null, null,  1, 'efectivo',      'completada', [[4,1,40],[9,1,28]]   ],
    ];

    for (const [pi, pei, ago, metodo, estado, dets] of ventas) {
      const fecha = daysAgo(ago, '12:00');
      const total = dets.reduce((s, [, cant, precio]) => s + cant * precio, 0);
      const res = insVenta.run(
        v(pi !== null ? pIds[pi] : null),
        v(pei !== null ? peIds[pei] : null),
        v(fecha), v(total), v(metodo), v(estado),
      );
      const ventaId = Number(res.lastInsertRowid);
      for (const [ii, cant, precio] of dets) {
        insDetVenta.run(v(ventaId), v(iIds[ii]), v(cant), v(precio));
        if (estado !== 'anulada') {
          updStock.run(v(cant), v(iIds[ii]));
          insMov.run(v(iIds[ii]), v(cant));
        }
      }
    }

    // ── ASISTENCIA ────────────────────────────────────────────────────────────
    const insAsist = db.prepare(`
      INSERT OR IGNORE INTO asistencia (personal_id, fecha)
      VALUES (?, ?)
    `);

    const hoy = new Date();
    for (let d = 0; d < 22; d++) {
      const fecha = new Date(hoy);
      fecha.setDate(fecha.getDate() - d);
      const dow = fecha.getDay(); // 0=Dom, 6=Sáb
      if (dow === 0 || dow === 6) continue;
      const dateStr = fecha.toISOString().slice(0, 10);

      // Dra. Sandra Lima — asistencia completa
      insAsist.run(v(peIds[0]), v(dateStr));
      // Dr. Carlos Sánchez — falta 2 días
      if (d !== 4 && d !== 9) insAsist.run(v(peIds[1]), v(dateStr));
      // Téc. Jorge Morales — días alternos
      if (d % 3 !== 0) insAsist.run(v(peIds[2]), v(dateStr));
      // Lic. Valeria Díaz — ausente (sin registros)
    }

    // ── CONFIGURACION DEFAULT ─────────────────────────────────────────────────
    db.prepare(`INSERT OR IGNORE INTO configuracion (clave, valor) VALUES ('moneda_codigo', 'PEN')`).run();

    db.exec('COMMIT');
    console.log('[seed] Base de datos inicializada con datos de ejemplo.');
  } catch (e) {
    db.exec('ROLLBACK');
    console.error('[seed] Error al insertar datos de ejemplo:', e);
  }
}
