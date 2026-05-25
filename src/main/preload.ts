import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    close:    () => ipcRenderer.invoke('window:close'),
  },
  auth: {
    login: (email: string, password: string) =>
      ipcRenderer.invoke('auth:login', email, password),
  },
  personas: {
    list: () => ipcRenderer.invoke('personas:list'),
    create: (data: unknown) => ipcRenderer.invoke('personas:create', data),
    update: (data: unknown) => ipcRenderer.invoke('personas:update', data),
    delete: (id: number) => ipcRenderer.invoke('personas:delete', id),
    historial: (personaId: number) => ipcRenderer.invoke('personas:historial', personaId),
  },
  personal: {
    list: () => ipcRenderer.invoke('personal:list'),
    create: (data: unknown) => ipcRenderer.invoke('personal:create', data),
    update: (data: unknown) => ipcRenderer.invoke('personal:update', data),
    delete: (id: number) => ipcRenderer.invoke('personal:delete', id),
    setEstado: (id: number, estado: string) => ipcRenderer.invoke('personal:setEstado', id, estado),
    agenda: (personalId: number, fecha: string) => ipcRenderer.invoke('personal:agenda', personalId, fecha),
  },
  insumos: {
    list: () => ipcRenderer.invoke('insumos:list'),
    create: (data: unknown) => ipcRenderer.invoke('insumos:create', data),
    update: (data: unknown) => ipcRenderer.invoke('insumos:update', data),
    delete: (id: number) => ipcRenderer.invoke('insumos:delete', id),
    movimiento: (data: unknown) => ipcRenderer.invoke('insumos:movimiento', data),
  },
  atenciones: {
    list: (filtros?: { estado?: string; fecha?: string }) =>
      ipcRenderer.invoke('atenciones:list', filtros),
    create: (data: unknown) => ipcRenderer.invoke('atenciones:create', data),
    update: (data: unknown) => ipcRenderer.invoke('atenciones:update', data),
    setEstado: (id: number, estado: string) => ipcRenderer.invoke('atenciones:setEstado', id, estado),
    getDetalles: (atencionId: number) => ipcRenderer.invoke('atenciones:getDetalles', atencionId),
    addDetalle: (data: unknown) => ipcRenderer.invoke('atenciones:addDetalle', data),
    removeDetalle: (detalleId: number, atencionId: number) =>
      ipcRenderer.invoke('atenciones:removeDetalle', detalleId, atencionId),
    confirmar: (data: unknown) => ipcRenderer.invoke('atenciones:confirmar', data),
  },
  ventas: {
    list: (filtros?: { fecha?: string; estado?: string }) =>
      ipcRenderer.invoke('ventas:list', filtros),
    create: (data: unknown) => ipcRenderer.invoke('ventas:create', data),
    setEstado: (id: number, estado: string) => ipcRenderer.invoke('ventas:setEstado', id, estado),
    getDetalles: (ventaId: number) => ipcRenderer.invoke('ventas:getDetalles', ventaId),
  },
  reportes: {
    resumen: (desde: string, hasta: string) =>
      ipcRenderer.invoke('reportes:resumen', desde, hasta),
  },
  ajustes: {
    get: () => ipcRenderer.invoke('ajustes:get'),
    set: (data: unknown) => ipcRenderer.invoke('ajustes:set', data),
    backup: () => ipcRenderer.invoke('ajustes:backup'),
  },
  dashboard: {
    stats: () => ipcRenderer.invoke('dashboard:stats'),
  },
  asistencia: {
    list: (filtros?: unknown) => ipcRenderer.invoke('asistencia:list', filtros),
    registrar: (data: unknown) => ipcRenderer.invoke('asistencia:registrar', data),
    delete: (id: number) => ipcRenderer.invoke('asistencia:delete', id),
    resumen: (mes: string) => ipcRenderer.invoke('asistencia:resumen', mes),
  },
});
