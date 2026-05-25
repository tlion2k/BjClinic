export interface PersonaRow {
  id: number;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  rut: string | null;
  fechaNacimiento: string | null;
  observaciones: string | null;
  activo: number;
}

export interface PersonalRow {
  id: number;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  especialidad: string | null;
  comision: number;
  estado: string | null;
  activo: number;
}

export interface InsumoRow {
  id: number;
  nombre: string;
  codigo: string | null;
  stock: number;
  precioCompra: number | null;
  precioVenta: number | null;
  categoria: string | null;
  stockInfinito: number;        // 0 = controla stock, 1 = ilimitado
  promoCantidad: number | null;  // unidades que activan la promo
  promoPrecio: number | null;    // precio para ese paquete
  promoActivo: number;           // 1 = promo vigente, 0 = desactivada
  promoFechaInicio: string | null;
  promoFechaFin: string | null;
  activo: number;
}

export interface AtencionRow {
  id: number;
  personaId: number;
  personalId: number;
  fecha: string;
  horaInicio: string | null;
  horaFin: string | null;
  precioServicio: number;
  total: number;
  estado: string | null;
  observaciones: string | null;
  personaNombre: string | null;
  personalNombre: string | null;
}

export interface DetalleAtencionRow {
  id: number;
  atencionId: number;
  insumoId: number;
  cantidad: number;
  precio: number;
  subtotal: number | null;
  insumoNombre: string;
}

export interface VentaRow {
  id: number;
  personaId: number | null;
  personalId: number | null;
  fecha: string;
  total: number;
  metodoPago: string;
  estado: string;
  personaNombre: string | null;
  personalNombre: string | null;
}

export interface DetalleVentaRow {
  id: number;
  ventaId: number;
  insumoId: number;
  cantidad: number;
  precio: number;
  insumoNombre: string;
}

export interface HistorialRow {
  id: number;
  fecha: string;
  horaInicio: string | null;
  horaFin: string | null;
  estado: string;
  total: number;
  observaciones: string | null;
  personalNombre: string;
  especialidad: string | null;
}

export interface AgendaRow {
  id: number;
  fecha: string;
  horaInicio: string | null;
  horaFin: string | null;
  estado: string;
  total: number;
  observaciones: string | null;
  personaNombre: string;
  personaTelefono: string | null;
}

export interface AsistenciaRow {
  id: number;
  personalId: number;
  personalNombre: string;
  especialidad: string | null;
  fecha: string;
  horaEntrada: string | null;
  horaSalida: string | null;
}

export interface AsistenciaResumenRow {
  id: number;
  nombre: string;
  especialidad: string | null;
  diasAsistidos: number;
}

export interface DashboardStats {
  totalPersonas: number;
  totalPersonal: number;
  totalInsumos: number;
  stockCritico: number;
  atencionesHoy: number;
  ventasHoy: number;
  ingresosHoy: number;
}

declare global {
  interface Window {
    api: {
      window: {
        minimize: () => Promise<void>;
        close:    () => Promise<void>;
      };
      auth: {
        login: (email: string, password: string) => Promise<{ correo: string; rol: 'ADMINISTRADOR' | 'EMPLEADO' } | null>;
      };
      personas: {
        list: () => Promise<PersonaRow[]>;
        create: (data: Omit<PersonaRow, 'id' | 'activo'>) => Promise<PersonaRow>;
        update: (data: Omit<PersonaRow, 'activo'>) => Promise<PersonaRow>;
        delete: (id: number) => Promise<{ ok: boolean }>;
        historial: (personaId: number) => Promise<HistorialRow[]>;
      };
      personal: {
        list: () => Promise<PersonalRow[]>;
        create: (data: Omit<PersonalRow, 'id' | 'activo'>) => Promise<PersonalRow>;
        update: (data: Omit<PersonalRow, 'activo'>) => Promise<PersonalRow>;
        delete: (id: number) => Promise<{ ok: boolean }>;
        setEstado: (id: number, estado: string) => Promise<{ ok: boolean }>;
        agenda: (personalId: number, fecha: string) => Promise<AgendaRow[]>;
      };
      insumos: {
        list: () => Promise<InsumoRow[]>;
        create: (data: Omit<InsumoRow, 'id' | 'activo'>) => Promise<InsumoRow>;
        update: (data: Omit<InsumoRow, 'activo'>) => Promise<InsumoRow>;
        delete: (id: number) => Promise<{ ok: boolean }>;
        movimiento: (data: { insumoId: number; tipo: 'INGRESO' | 'EGRESO' | 'AJUSTE'; cantidad: number; observacion?: string }) => Promise<{ ok: boolean; stock: number }>;
      };
      atenciones: {
        list: (filtros?: { estado?: string; fecha?: string; fechaDesde?: string; fechaHasta?: string }) => Promise<AtencionRow[]>;
        create: (data: Omit<AtencionRow, 'id' | 'personaNombre' | 'personalNombre'>) => Promise<AtencionRow>;
        update: (data: { id: number; personaId: number; personalId: number; fecha: string; horaInicio: string; precioServicio: number; observaciones: string | null }) => Promise<AtencionRow>;
        setEstado: (id: number, estado: string) => Promise<{ ok: boolean }>;
        getDetalles: (atencionId: number) => Promise<DetalleAtencionRow[]>;
        addDetalle: (data: { atencionId: number; insumoId: number; cantidad: number; precio: number; subtotal?: number }) => Promise<{ ok: boolean; total: number }>;
        removeDetalle: (detalleId: number, atencionId: number) => Promise<{ ok: boolean; total: number }>;
        confirmar: (data: { atencionId: number; precioServicio: number; items: { insumoId: number; cantidad: number; precio: number; subtotal: number }[] }) => Promise<AtencionRow>;
      };
      ventas: {
        list: (filtros?: { fecha?: string; estado?: string }) => Promise<VentaRow[]>;
        create: (data: {
          personaId?: number | null;
          personalId?: number | null;
          fecha: string;
          metodoPago: string;
          detalles: { insumoId: number; cantidad: number; precio: number }[];
        }) => Promise<VentaRow>;
        setEstado: (id: number, estado: string) => Promise<{ ok: boolean }>;
        getDetalles: (ventaId: number) => Promise<DetalleVentaRow[]>;
      };
      reportes: {
        resumen: (desde: string, hasta: string) => Promise<{
          totalConsultas: number;
          totalVentas: number;
          ingresoConsultas: number;
          ingresoVentas: number;
          totalIngresos: number;
          consultasPorEstado: { estado: string; cantidad: number }[];
          consultasPorProfesional: { nombre: string; consultas: number; total: number }[];
          ventasPorMetodo: { metodo: string; cantidad: number; total: number }[];
          insumosMasUsados: { nombre: string; cantidad: number }[];
          pacientesFrecuentes: { nombre: string; visitas: number }[];
        }>;
      };
      ajustes: {
        get: () => Promise<Record<string, string>>;
        set: (data: Record<string, string>) => Promise<{ ok: boolean }>;
        backup: () => Promise<{ ok: boolean; mensaje: string }>;
      };
      dashboard: {
        stats: () => Promise<DashboardStats>;
      };
      asistencia: {
        list: (filtros?: { mes?: string; personalId?: number }) => Promise<AsistenciaRow[]>;
        registrar: (data: { personalId: number; fecha: string }) => Promise<{ ok: boolean }>;
        delete: (id: number) => Promise<{ ok: boolean }>;
        resumen: (mes: string) => Promise<AsistenciaResumenRow[]>;
      };
    };
  }
}
