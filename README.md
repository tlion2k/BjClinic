# BJ Clinic — Sistema de Gestión para Consultorios

> Aplicación de escritorio **100% offline** para la administración interna de clínicas estéticas y centros de salud. Construida con Electron + React + TypeScript. No requiere internet, servidor ni instalación de dependencias en el equipo del usuario final.

---

## Módulos

| Módulo | Descripción |
|---|---|
| **Dashboard** | Indicadores del día: pacientes, consultas, ventas, stock crítico |
| **Pacientes** | CRUD de fichas clínicas con historial de consultas |
| **Profesionales** | Gestión de especialistas con estado, comisión y agenda diaria |
| **Insumos** | Catálogo de productos con control de stock y movimientos |
| **Consultas** | Programación y seguimiento de atenciones (Programado → Atendido / Cancelado) |
| **Ventas** | Registro de ventas con líneas de productos, métodos de pago y anulaciones |
| **Reportes** | Indicadores financieros y operativos por período personalizable |
| **Asistencia** | Registro diario de entrada/salida de profesionales con resumen mensual |
| **Ajustes** | Datos del consultorio, moneda de trabajo, tema visual y respaldo de BD |

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Shell de escritorio | Electron 42 (frameless, maximizado) |
| UI | React 19 + MUI v6 + Zustand |
| Lenguaje | TypeScript 6 |
| Bundler renderer | Vite 5 |
| Bundler main | tsc |
| Base de datos | `node:sqlite` (DatabaseSync) — SQLite integrado en Node.js, sin compilación nativa |
| Validación | Zod v4 |

---

## Arquitectura

```
Usuario
  │
  ▼
Renderer (React + Vite)          Main (Electron + Node.js)
  │  window.api.*()    ──IPC──►  ipcMain.handle()
  │  contextBridge                    │
  │                                   ▼
  │                              ipc/*.ts  →  db/index.ts (DatabaseSync)
  │                                              │
  │                                              ▼
  │                                         bjclinic.db (SQLite)
  │
  ▼
src/renderer/store/    (Zustand: auth, theme, currency)
src/renderer/pages/    (Dashboard, Personas, Personal, …)
src/renderer/components/ (SearchPopup, ProtectedRoute)
```

### Comunicación IPC

El renderer nunca accede directamente a Node.js. Todo pasa por `contextBridge.exposeInMainWorld('api', {...})` en `preload.ts`. Los handlers en `src/main/ipc/` reciben las llamadas y ejecutan SQL.

**Transacciones**: `node:sqlite` no tiene `.transaction()`. Se usan bloques `db.exec('BEGIN') / COMMIT / ROLLBACK` manuales.

---

## Tablas de base de datos

```sql
usuarios          -- credenciales de acceso (correo + contraseña + rol)
personas          -- fichas de pacientes
personal          -- profesionales del consultorio
insumos           -- catálogo de productos/materiales
movimientos_insumos -- historial de entradas/salidas de stock
atenciones        -- consultas médicas/estéticas
detalle_atenciones -- insumos usados por consulta
ventas            -- transacciones de venta directa
detalle_ventas    -- líneas de cada venta
asistencia        -- registro diario de entrada/salida del personal
configuracion     -- clave-valor: nombre, moneda, RUC, etc.
logs              -- auditoría de acciones (preparado)
```

---

## Estructura del proyecto

```
BjClinic/
├── assets/                  Íconos y logotipos
├── src/
│   ├── main/
│   │   ├── index.ts         Punto de entrada Electron (BrowserWindow)
│   │   ├── preload.ts       Bridge IPC → renderer (contextBridge)
│   │   ├── db/
│   │   │   ├── index.ts     initDb() — crea tablas
│   │   │   └── seed.ts      Datos de ejemplo para arranque
│   │   └── ipc/
│   │       ├── index.ts     registerAllHandlers()
│   │       ├── auth.ts
│   │       ├── personas.ts
│   │       ├── personal.ts
│   │       ├── insumos.ts
│   │       ├── atenciones.ts
│   │       ├── ventas.ts
│   │       ├── reportes.ts
│   │       ├── ajustes.ts
│   │       ├── dashboard.ts
│   │       └── asistencia.ts  (+ historial paciente + agenda profesional)
│   └── renderer/
│       ├── electron.d.ts    Tipos globales de window.api
│       ├── routes.tsx       Definición de rutas (HashRouter)
│       ├── store/
│       │   ├── auth.ts      Sesión de usuario (Zustand)
│       │   ├── theme.ts     Modo claro/oscuro (Zustand + localStorage)
│       │   └── currency.ts  Moneda activa + useFmt() (Zustand)
│       ├── layout/
│       │   └── MainLayout.tsx  AppBar + Sidebar + GlobalSearch + SearchPopup
│       ├── components/
│       │   ├── ProtectedRoute.tsx
│       │   └── SearchPopup.tsx  Vista contextual desde búsqueda global
│       └── pages/
│           ├── Login.tsx
│           ├── Dashboard.tsx
│           ├── Personas.tsx
│           ├── Personal.tsx
│           ├── Insumos.tsx
│           ├── Atenciones.tsx
│           ├── Ventas.tsx
│           ├── Reportes.tsx
│           ├── Asistencia.tsx
│           └── Ajustes.tsx
├── public/                  Assets estáticos del renderer
├── package.json
├── tsconfig.json
├── tsconfig.main.json
└── vite.config.ts
```

---

## Inicio rápido (desarrollo)

```bash
# 1. Instalar dependencias
npm install

# 2. Compilar el proceso principal
npm run build:main

# 3. Iniciar en modo desarrollo
npm run dev
```

> La base de datos se crea automáticamente en `%APPDATA%\bjclinic\bjclinic.db` al primer arranque.  
> Si es la primera vez, se cargan datos de ejemplo (pacientes, profesionales, insumos, consultas, ventas, asistencia).

**Credenciales por defecto:**
```
Correo:     admin@bjclinic.com
Contraseña: admin123
```

---

## Build para distribución

```bash
npm run build
```

> Pendiente: configurar `electron-builder` para generar instalador `.exe` para Windows.

---

## Pendientes / roadmap

- [ ] electron-builder — instalador `.exe` para distribución
- [ ] Export PDF desde Reportes
- [ ] CRUD de usuarios (gestión de cuentas desde la interfaz)
- [ ] Auditoría completa usando la tabla `logs`
- [ ] Respaldo automático al cerrar la aplicación
