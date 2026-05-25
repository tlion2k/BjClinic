import { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, Paper,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import ShoppingBasketOutlinedIcon from '@mui/icons-material/ShoppingBasketOutlined';
import VisibilityIcon from '@mui/icons-material/Visibility';
import BlockIcon from '@mui/icons-material/Block';
import type { VentaRow, DetalleVentaRow, PersonaRow, PersonalRow, InsumoRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';
import VentaCartDialog from '@/renderer/components/VentaCartDialog';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

type EstadoFilter = 'todos' | 'completada' | 'anulada';

const estadoColor = (e: string) =>
  e === 'completada' ? 'success' : e === 'anulada' ? 'error' : 'default';

export default function Ventas() {
  const fmt = useFmt();
  const [ventas, setVentas]       = useState<VentaRow[]>([]);
  const [loading, setLoading]     = useState(true);
  const [estadoFilter, setEstadoFilter] = useState<EstadoFilter>('todos');
  const [fechaFilter, setFechaFilter]   = useState('');

  // Catálogos (precargados para el cart dialog)
  const [insumos, setInsumos]   = useState<InsumoRow[]>([]);
  const [personas, setPersonas] = useState<PersonaRow[]>([]);
  const [personal, setPersonal] = useState<PersonalRow[]>([]);

  // Dialogs
  const [cartOpen, setCartOpen]       = useState(false);
  const [openDetail, setOpenDetail]   = useState(false);
  const [confirm, setConfirm]         = useState<ConfirmState | null>(null);
  const [detailVenta, setDetailVenta] = useState<VentaRow | null>(null);
  const [detalles, setDetalles]       = useState<DetalleVentaRow[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // ── Carga ─────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const filtros: { fecha?: string; estado?: string } = {};
      if (fechaFilter) filtros.fecha = fechaFilter;
      if (estadoFilter !== 'todos') filtros.estado = estadoFilter;
      setVentas(await window.api.ventas.list(filtros));
    } finally {
      setLoading(false);
    }
  }, [fechaFilter, estadoFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([
      window.api.insumos.list(),
      window.api.personas.list(),
      window.api.personal.list(),
    ]).then(([ins, ps, pe]) => {
      setInsumos(ins.filter(i => i.activo));
      setPersonas(ps.filter(p => p.activo));
      setPersonal(pe.filter(p => p.activo));
    });
  }, []);

  // ── Detalle ───────────────────────────────────────────────────────────────

  async function openDetailFor(venta: VentaRow) {
    setDetailVenta(venta);
    setOpenDetail(true);
    setLoadingDetail(true);
    try {
      setDetalles(await window.api.ventas.getDetalles(venta.id));
    } finally {
      setLoadingDetail(false);
    }
  }

  function anularVenta(id: number) {
    setConfirm({
      title: '¿Anular esta venta?',
      description: 'Se restaurará el stock de los insumos involucrados. Esta acción no se puede deshacer.',
      confirmLabel: 'Anular venta',
      onConfirm: async () => {
        await window.api.ventas.setEstado(id, 'anulada');
        load();
        if (detailVenta?.id === id) setOpenDetail(false);
      },
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ShoppingBasketOutlinedIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>Ventas</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<ShoppingBasketOutlinedIcon />}
          onClick={() => setCartOpen(true)}
        >
          Nueva venta
        </Button>
      </Box>

      {/* Filtros */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <ToggleButtonGroup
          value={estadoFilter} exclusive size="small"
          onChange={(_e, v) => v && setEstadoFilter(v)}
        >
          <ToggleButton value="todos">Todos</ToggleButton>
          <ToggleButton value="completada">Completadas</ToggleButton>
          <ToggleButton value="anulada">Anuladas</ToggleButton>
        </ToggleButtonGroup>

        <TextField
          type="date" size="small" label="Fecha"
          InputLabelProps={{ shrink: true }}
          value={fechaFilter}
          onChange={e => setFechaFilter(e.target.value)}
          sx={{ minWidth: 160 }}
        />
        {fechaFilter && (
          <Button size="small" onClick={() => setFechaFilter('')}>Limpiar</Button>
        )}
      </Box>

      {/* Tabla */}
      <Paper elevation={0} sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>#</TableCell>
                <TableCell>Fecha</TableCell>
                <TableCell>Cliente</TableCell>
                <TableCell>Vendedor</TableCell>
                <TableCell>Método</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="center">Estado</TableCell>
                <TableCell align="center">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <CircularProgress size={28} />
                  </TableCell>
                </TableRow>
              ) : ventas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    Sin ventas registradas
                  </TableCell>
                </TableRow>
              ) : ventas.map(v => (
                <TableRow key={v.id} hover>
                  <TableCell sx={{ color: 'text.disabled' }}>#{v.id}</TableCell>
                  <TableCell>{new Date(v.fecha).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}</TableCell>
                  <TableCell>{v.personaNombre ?? '—'}</TableCell>
                  <TableCell>{v.personalNombre ?? '—'}</TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{v.metodoPago}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>{fmt(v.total)}</TableCell>
                  <TableCell align="center">
                    <Chip
                      label={v.estado === 'completada' ? 'Completada' : 'Anulada'}
                      color={estadoColor(v.estado) as 'success' | 'error' | 'default'}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="Ver detalle">
                      <IconButton size="small" onClick={() => openDetailFor(v)}>
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {v.estado !== 'anulada' && (
                      <Tooltip title="Anular venta">
                        <IconButton size="small" color="error" onClick={() => anularVenta(v.id)}>
                          <BlockIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Cart dialog */}
      <VentaCartDialog
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCreated={() => { setCartOpen(false); load(); }}
        insumos={insumos}
        personas={personas}
        personal={personal}
      />

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {/* Detalle dialog */}
      <Dialog open={openDetail} onClose={() => setOpenDetail(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography fontWeight={700}>Venta #{detailVenta?.id}</Typography>
          <Chip
            label={detailVenta?.estado === 'completada' ? 'Completada' : 'Anulada'}
            color={estadoColor(detailVenta?.estado ?? '') as 'success' | 'error' | 'default'}
            size="small" variant="outlined"
          />
        </DialogTitle>
        <DialogContent>
          {detailVenta && (
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 2 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">Fecha</Typography>
                <Typography>{new Date(detailVenta.fecha).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Método de pago</Typography>
                <Typography sx={{ textTransform: 'capitalize' }}>{detailVenta.metodoPago}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Cliente</Typography>
                <Typography>{detailVenta.personaNombre ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Vendedor</Typography>
                <Typography>{detailVenta.personalNombre ?? '—'}</Typography>
              </Box>
            </Box>
          )}

          <Divider sx={{ mb: 2 }} />
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
            Detalle de productos
          </Typography>

          {loadingDetail ? (
            <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={24} /></Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Producto</TableCell>
                    <TableCell align="center">Cant.</TableCell>
                    <TableCell align="right">P. Unit.</TableCell>
                    <TableCell align="right">Subtotal</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {detalles.map(d => (
                    <TableRow key={d.id}>
                      <TableCell>{d.insumoNombre}</TableCell>
                      <TableCell align="center">{d.cantidad}</TableCell>
                      <TableCell align="right">{fmt(d.precio)}</TableCell>
                      <TableCell align="right">{fmt(d.cantidad * d.precio)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={3} align="right" sx={{ fontWeight: 700 }}>Total</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: 'primary.main' }}>
                      {fmt(detailVenta?.total ?? 0)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, justifyContent: 'space-between' }}>
          {detailVenta?.estado !== 'anulada' && (
            <Button color="error" startIcon={<BlockIcon />}
              onClick={() => detailVenta && anularVenta(detailVenta.id)}>
              Anular venta
            </Button>
          )}
          <Button onClick={() => setOpenDetail(false)} sx={{ ml: 'auto' }}>Cerrar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
