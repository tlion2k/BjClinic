import { useEffect, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, InputAdornment, MenuItem, Paper, Snackbar,
  Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography, alpha,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import AllInclusiveIcon from '@mui/icons-material/AllInclusive';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import { z } from 'zod';
import type { InsumoRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

const schema = z.object({
  codigo: z.string().optional(),
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  categoria: z.string().optional(),
  stock: z.number().int().min(0),
  precioCompra: z.number().min(0).optional().nullable(),
  precioVenta: z.number().min(0).optional().nullable(),
  stockInfinito: z.boolean(),
  promoCantidad: z.number().int().min(2).optional().nullable(),
  promoPrecio: z.number().min(0).optional().nullable(),
  promoActivo: z.boolean(),
  promoFechaInicio: z.string().optional(),
  promoFechaFin: z.string().optional(),
});

type FormData = z.infer<typeof schema>;
const EMPTY: FormData = {
  codigo: '', nombre: '', categoria: '',
  stock: 0, precioCompra: null, precioVenta: null,
  stockInfinito: false,
  promoCantidad: null, promoPrecio: null,
  promoActivo: true, promoFechaInicio: '', promoFechaFin: '',
};

const movSchema = z.object({
  tipo: z.enum(['INGRESO', 'EGRESO', 'AJUSTE']),
  cantidad: z.number().int().min(1, 'Mínimo 1'),
  observacion: z.string().optional(),
});
type MovData = z.infer<typeof movSchema>;

function stockColor(stock: number): 'success' | 'warning' | 'error' | 'default' {
  if (stock === 0) return 'error';
  if (stock <= 5) return 'warning';
  return 'success';
}

function StockChip({ row }: { row: InsumoRow }) {
  if (row.stockInfinito) {
    return <Chip icon={<AllInclusiveIcon />} label="∞" size="small" color="info" variant="outlined" />;
  }
  return <Chip label={row.stock} size="small" color={stockColor(row.stock)} variant="outlined" />;
}

export default function Insumos() {
  const fmt = useFmt();
  const [rows, setRows] = useState<InsumoRow[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [movOpen, setMovOpen] = useState(false);
  const [movInsumo, setMovInsumo] = useState<InsumoRow | null>(null);
  const [editing, setEditing] = useState<InsumoRow | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY);
  const [mov, setMov] = useState<MovData>({ tipo: 'INGRESO', cantidad: 1, observacion: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const load = () => window.api.insumos.list().then(setRows);
  useEffect(() => { load(); }, []);

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    return r.nombre.toLowerCase().includes(q) || (r.codigo ?? '').toLowerCase().includes(q) || (r.categoria ?? '').toLowerCase().includes(q);
  });

  const openNew = () => { setEditing(null); setForm(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (row: InsumoRow) => {
    setEditing(row);
    setForm({
      codigo: row.codigo ?? '',
      nombre: row.nombre,
      categoria: row.categoria ?? '',
      stock: row.stock,
      precioCompra: row.precioCompra,
      precioVenta: row.precioVenta,
      stockInfinito: !!row.stockInfinito,
      promoCantidad: row.promoCantidad ?? null,
      promoPrecio: row.promoPrecio ?? null,
      promoActivo: row.promoActivo !== 0,
      promoFechaInicio: row.promoFechaInicio ?? '',
      promoFechaFin: row.promoFechaFin ?? '',
    });
    setErrors({});
    setOpen(true);
  };

  const openMov = (row: InsumoRow) => {
    setMovInsumo(row);
    setMov({ tipo: 'INGRESO', cantidad: 1, observacion: '' });
    setMovOpen(true);
  };

  const handleSave = async () => {
    const parsed = schema.safeParse({
      ...form,
      stock: Number(form.stock),
      precioCompra: form.precioCompra ? Number(form.precioCompra) : null,
      precioVenta: form.precioVenta ? Number(form.precioVenta) : null,
      promoCantidad: form.promoCantidad ? Number(form.promoCantidad) : null,
      promoPrecio: form.promoPrecio ? Number(form.promoPrecio) : null,
    });
    if (!parsed.success) {
      const map: Partial<Record<keyof FormData, string>> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      parsed.error.issues.forEach((e: any) => { if (e.path[0]) map[e.path[0] as keyof FormData] = e.message; });
      setErrors(map);
      return;
    }
    const d = parsed.data;
    const clean = {
      codigo:          d.codigo          || null,
      nombre:          d.nombre,
      categoria:       d.categoria       || null,
      stock:           d.stock,
      precioCompra:    d.precioCompra    ?? null,
      precioVenta:     d.precioVenta     ?? null,
      stockInfinito:   d.stockInfinito   ? 1 : 0,
      promoCantidad:   d.promoCantidad   ?? null,
      promoPrecio:     d.promoPrecio     ?? null,
      promoActivo:     d.promoActivo     ? 1 : 0,
      promoFechaInicio: d.promoFechaInicio || null,
      promoFechaFin:   d.promoFechaFin   || null,
    };
    setLoading(true);
    try {
      if (editing) {
        await window.api.insumos.update({ ...clean, id: editing.id });
        setSnack('Insumo actualizado');
      } else {
        await window.api.insumos.create(clean);
        setSnack('Insumo creado');
      }
      setOpen(false);
      load();
    } catch { setSnack('Error al guardar'); }
    finally { setLoading(false); }
  };

  const handleDelete = (id: number) => {
    setConfirm({
      title: '¿Eliminar insumo?',
      description: 'Esta acción no se puede deshacer. Los movimientos de stock asociados se perderán.',
      confirmLabel: 'Eliminar',
      onConfirm: async () => {
        await window.api.insumos.delete(id);
        setSnack('Insumo eliminado');
        load();
      },
    });
  };

  const handleMovimiento = async () => {
    const parsed = movSchema.safeParse({ ...mov, cantidad: Number(mov.cantidad) });
    if (!parsed.success || !movInsumo) return;
    await window.api.insumos.movimiento({ insumoId: movInsumo.id, ...parsed.data });
    setMovOpen(false);
    setSnack(`Movimiento registrado`);
    load();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Inventory2OutlinedIcon color="primary" />
          <Typography variant="h4">Insumos</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openNew}>Nuevo insumo</Button>
      </Box>

      <Paper sx={{ p: 2, mb: 2 }} elevation={0}>
        <TextField
          placeholder="Buscar por nombre, código o categoría…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
          sx={{ width: 340 }}
        />
      </Paper>

      <Paper elevation={0}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nombre</TableCell>
                <TableCell>Código</TableCell>
                <TableCell>Categoría</TableCell>
                <TableCell>Stock</TableCell>
                <TableCell>Precio venta</TableCell>
                <TableCell>Promo</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    {search ? 'Sin resultados' : 'No hay insumos registrados'}
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{row.nombre}</TableCell>
                  <TableCell>{row.codigo ?? '—'}</TableCell>
                  <TableCell>{row.categoria ?? '—'}</TableCell>
                  <TableCell><StockChip row={row} /></TableCell>
                  <TableCell>{row.precioVenta != null ? fmt(row.precioVenta) : '—'}</TableCell>
                  <TableCell>
                    {row.promoCantidad && row.promoPrecio ? (
                      <Chip
                        icon={<LocalOfferOutlinedIcon />}
                        size="small" variant="outlined" color="secondary"
                        label={`${row.promoCantidad}u → ${fmt(row.promoPrecio)}`}
                      />
                    ) : <Typography variant="caption" color="text.disabled">—</Typography>}
                  </TableCell>
                  <TableCell align="right">
                    {!row.stockInfinito && (
                      <Tooltip title="Movimiento de stock">
                        <IconButton size="small" color="info" onClick={() => openMov(row)}>
                          <SwapVertIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Editar">
                      <IconButton size="small" onClick={() => openEdit(row)}><EditOutlinedIcon fontSize="small" /></IconButton>
                    </Tooltip>
                    <Tooltip title="Eliminar">
                      <IconButton size="small" color="error" onClick={() => handleDelete(row.id)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Dialog Insumo */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar insumo' : 'Nuevo insumo'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          {/* Código · Nombre */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 2 }}>
            <TextField
              label="Código" value={form.codigo}
              onChange={e => setForm(p => ({ ...p, codigo: e.target.value }))}
              placeholder="ej: VITA-C"
              helperText="Identificador único"
            />
            <TextField
              label="Nombre *" value={form.nombre}
              onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))}
              error={!!errors.nombre} helperText={errors.nombre}
            />
          </Box>

          {/* Categoría */}
          <TextField
            label="Categoría" value={form.categoria}
            onChange={e => setForm(p => ({ ...p, categoria: e.target.value }))}
            placeholder="ej: Vitaminas, Cosméticos…"
            fullWidth
          />

          {/* Control de stock */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={form.stockInfinito}
                  onChange={e => setForm(p => ({ ...p, stockInfinito: e.target.checked }))}
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <AllInclusiveIcon fontSize="small" />
                  <span>Stock ilimitado</span>
                </Box>
              }
            />
            {!form.stockInfinito && (
              <TextField
                label="Stock" type="number" value={form.stock}
                onChange={e => setForm(p => ({ ...p, stock: Number(e.target.value) }))}
                error={!!errors.stock} helperText={errors.stock}
                inputProps={{ min: 0 }} sx={{ width: 140 }}
              />
            )}
          </Box>

          {/* Precios */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField
              label="Precio de compra" type="number"
              value={form.precioCompra ?? ''}
              onChange={e => setForm(p => ({ ...p, precioCompra: e.target.value ? Number(e.target.value) : null }))}
              inputProps={{ min: 0 }} fullWidth
            />
            <TextField
              label="Precio de venta (unit.)" type="number"
              value={form.precioVenta ?? ''}
              onChange={e => setForm(p => ({ ...p, precioVenta: e.target.value ? Number(e.target.value) : null }))}
              inputProps={{ min: 0 }} fullWidth
            />
          </Box>

          {/* Promoción */}
          <Box sx={{
            p: 1.5, borderRadius: 1,
            border: '1px dashed',
            borderColor: form.promoActivo && (form.promoCantidad || form.promoPrecio) ? 'secondary.main' : 'divider',
            bgcolor: form.promoActivo && (form.promoCantidad || form.promoPrecio)
              ? t => alpha(t.palette.secondary.main, 0.05)
              : 'transparent',
          }}>
            {/* Encabezado promo */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LocalOfferOutlinedIcon fontSize="small" color={form.promoActivo ? 'secondary' : 'disabled'} />
                <Typography variant="body2" fontWeight={600} color={form.promoActivo ? 'text.primary' : 'text.disabled'}>
                  Promoción por cantidad
                </Typography>
              </Box>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={form.promoActivo}
                    onChange={e => setForm(p => ({ ...p, promoActivo: e.target.checked }))}
                    color="secondary"
                  />
                }
                label={<Typography variant="caption">{form.promoActivo ? 'Activa' : 'Inactiva'}</Typography>}
                labelPlacement="start"
                sx={{ m: 0 }}
              />
            </Box>

            {/* Cantidad + Precio del paquete */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField
                label="Cant. mínima" type="number"
                value={form.promoCantidad ?? ''}
                onChange={e => setForm(p => ({ ...p, promoCantidad: e.target.value ? Number(e.target.value) : null }))}
                error={!!errors.promoCantidad} helperText={errors.promoCantidad || 'ej: 3 unidades'}
                inputProps={{ min: 2 }} fullWidth disabled={!form.promoActivo}
              />
              <TextField
                label="Precio del paquete" type="number"
                value={form.promoPrecio ?? ''}
                onChange={e => setForm(p => ({ ...p, promoPrecio: e.target.value ? Number(e.target.value) : null }))}
                helperText="Precio total del paquete"
                inputProps={{ min: 0 }} fullWidth disabled={!form.promoActivo}
              />
            </Box>

            {/* Fechas de vigencia */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mt: 1.5 }}>
              <TextField
                label="Válida desde" type="date"
                value={form.promoFechaInicio}
                onChange={e => setForm(p => ({ ...p, promoFechaInicio: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                helperText="Dejar vacío = sin límite"
                fullWidth disabled={!form.promoActivo}
              />
              <TextField
                label="Válida hasta" type="date"
                value={form.promoFechaFin}
                onChange={e => setForm(p => ({ ...p, promoFechaFin: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                helperText="Dejar vacío = sin límite"
                fullWidth disabled={!form.promoActivo}
              />
            </Box>

            {/* Preview de la promo */}
            {form.promoActivo && form.promoCantidad && form.promoPrecio && form.precioVenta && (
              <Box sx={{ mt: 1.5, p: 1, borderRadius: 1, bgcolor: 'secondary.main', color: 'secondary.contrastText' }}>
                <Typography variant="caption" fontWeight={600}>
                  🏷️ Lleva {form.promoCantidad}u por {fmt(form.promoPrecio)}
                  {' '}— ahorro vs normal: {fmt(form.precioVenta * form.promoCantidad - form.promoPrecio)}
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave} disabled={loading}>{loading ? 'Guardando…' : 'Guardar'}</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Movimiento */}
      <Dialog open={movOpen} onClose={() => setMovOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Movimiento de stock — {movInsumo?.nombre}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField select label="Tipo" value={mov.tipo} onChange={(e) => setMov((p) => ({ ...p, tipo: e.target.value as MovData['tipo'] }))} fullWidth>
            <MenuItem value="INGRESO">Ingreso (+)</MenuItem>
            <MenuItem value="EGRESO">Egreso (−)</MenuItem>
            <MenuItem value="AJUSTE">Ajuste (=)</MenuItem>
          </TextField>
          <TextField label="Cantidad" type="number" value={mov.cantidad} onChange={(e) => setMov((p) => ({ ...p, cantidad: Number(e.target.value) }))} fullWidth inputProps={{ min: 1 }} />
          <TextField label="Observación" value={mov.observacion} onChange={(e) => setMov((p) => ({ ...p, observacion: e.target.value }))} fullWidth multiline rows={2} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setMovOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleMovimiento}>Registrar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} message={snack} />
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </Box>
  );
}
