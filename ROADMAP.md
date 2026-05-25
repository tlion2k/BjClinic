# BJ Clinic — ROADMAP

Estado real del proyecto al 2026-05-25.

---

## Stack activo

| Capa | Tecnología | Estado |
|---|---|---|
| Plataforma | Electron 42 | ✅ |
| UI | React 19 + TypeScript 6 | ✅ |
| Build | Vite 5 | ✅ |
| Componentes | Material UI v6 | ✅ |
| Base de datos | SQLite via `node:sqlite` (sin compilación nativa) | ✅ |
| Estado global | Zustand | ✅ |
| Formularios | react-hook-form + Zod v4 | ✅ |
| Enrutamiento | react-router-dom v7 | ✅ |
| Empaquetado | electron-builder | ⬜ pendiente |

> **Nota:** Se descartó Prisma, better-sqlite3, drizzle-orm y @electron/rebuild por incompatibilidad con el V8 de Electron 42.

---

## Módulos — Estado

| Módulo | Estado | Notas |
|---|---|---|
| Login + sesión | ✅ Completo | Zustand, persiste en localStorage |
| MainLayout (AppBar + Sidebar) | ✅ Completo | Buscador global con popup contextual, theme toggle |
| Dashboard | ✅ Completo | 3 KPIs (consultas hoy, ventas, stock crítico) + agenda del día |
| Pacientes (`/personas`) | ✅ Completo | CRUD + soft delete + historial de consultas en popup |
| Profesionales (`/personal`) | ✅ Completo | CRUD + estado en chip + agenda del día en popup |
| Insumos (`/insumos`) | ✅ Completo | CRUD + movimientos de stock (INGRESO/EGRESO/AJUSTE) |
| Consultas (`/atenciones`) | ✅ Completo | Vista lista + vista agenda semanal; editar cita; insumos por consulta |
| Ventas (`/ventas`) | ✅ Completo | Líneas múltiples + métodos de pago + anulación con rollback de stock |
| Asistencia (`/asistencia`) | ✅ Completo | Registro de presencia por día; resumen mensual con % de asistencia |
| Buscador global | ✅ Completo | Popup contextual por paciente / profesional / insumo desde AppBar |
| Ajustes (`/ajustes`) | ✅ Completo | Moneda de trabajo configurable + backup de BD |
| Reportes (`/reportes`) | ✅ Completo | Resumen por período, rendimiento por profesional, insumos, ventas |
| Datos de ejemplo (seed) | ✅ Completo | Se ejecuta una vez al crear la BD |
| Moneda configurable | ✅ Completo | 10 monedas disponibles; persistida en `configuracion`; Zustand global |
| CRUD Usuarios | ⬜ Pendiente | Solo admin, actualmente credenciales hardcodeadas |
| Hash de contraseñas | ⬜ Pendiente | Reemplazar texto plano por bcrypt |
| electron-builder | ⬜ Pendiente | Empaquetado .exe Windows |
| Auditoría/logs | ⬜ Pendiente | Tabla `logs` creada, sin escritura aún |

---

## Flujo clínico implementado

```
Paciente → Consulta (citado)
               → Insumos utilizados → Total calculado → Atendido (completado)
               → Cancelado

Insumo  → Venta directa → Stock descontado → Completada
                       ↘ Anulada → Stock restaurado
```

---

## Estados del sistema

| Entidad | Estados posibles |
|---|---|
| Consulta | `citado` (Programado) → `completado` (Atendido) / `cancelado` |
| Profesional | `disponible` / `en consulta` / `no disponible` (se edita en formulario) |
| Venta | `pendiente` → `completada` / `anulada` |

---

## Terminología clínica integrada

| App | Significado clínico |
|---|---|
| Paciente | Persona que recibe atención |
| Profesional | Miembro del staff de salud |
| Consulta | Acto asistencial registrado |
| Programado | Consulta agendada, pendiente de atención |
| Atendido | Consulta completada |
| Cancelado | Consulta que no se realizó |
| Insumo | Material o producto clínico consumible |

---

## Próximos pasos (prioridad)

1. **Usuarios** — CRUD admin + hash de contraseñas con bcrypt
2. **electron-builder** — generación de instalador .exe para distribución
3. **Notificaciones** — alerta visual cuando hay citas próximas (siguiente hora)
4. **Filtros avanzados en Reportes** — por profesional, por insumo, exportar a CSV

---

## Fases futuras

- Exportación PDF / Excel desde Reportes
- Historial clínico extendido por paciente (adjuntos, alergias, antecedentes)
- Comisiones calculadas automáticamente por período (basado en `comision %`)
- Caja diaria / corte de caja
- Multi-sucursal (escalabilidad futura)
