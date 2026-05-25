/**
 * CartDialog — Carrito de insumos al confirmar una consulta.
 *
 * Se abre cuando el profesional quiere marcar una consulta como Atendida.
 * Permite agregar insumos con cálculo automático de promociones (2×precio, etc.)
 * y confirma todo en una sola transacción atómica.
 */
import { useEffect, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, IconButton,
  TextField, Tooltip, Typography,
} from '@mui/material';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import type { AtencionRow, InsumoRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

// ── Helpers ───────────────────────────────────────────────────────────────────

export interface CartItem {
  key: string;
  insumoId: number;
  insumoNombre: string;
  cantidad: number;
  precioUnitario: number;
  promoCantidad: number | null;
  promoPrecio: number | null;
  subtotal: number;
  promoTexto: string | null;
}

export function calcPromo(
  cantidad: number,
  precioUnitario: number,
  promoCantidad: number | null,
  promoPrecio: number | null,
  promoActivo?: number | null,
  promoFechaInicio?: string | null,
  promoFechaFin?: string | null,
): { subtotal: number; promoTexto: string | null } {
  // Verificar si la promo está desactivada
  if (promoActivo === 0) {
    return { subtotal: cantidad * precioUnitario, promoTexto: null };
  }
  // Verificar vigencia por fechas
  if (promoFechaInicio || promoFechaFin) {
    const today = new Date().toISOString().slice(0, 10);
    if (promoFechaInicio && today < promoFechaInicio) {
      return { subtotal: cantidad * precioUnitario, promoTexto: null };
    }
    if (promoFechaFin && today > promoFechaFin) {
      return { subtotal: cantidad * precioUnitario, promoTexto: null };
    }
  }
  if (!promoCantidad || !promoPrecio || cantidad < promoCantidad) {
    return { subtotal: cantidad * precioUnitario, promoTexto: null };
  }
  const pares = Math.floor(cantidad / promoCantidad);
  const sobrantes = cantidad % promoCantidad;
  const subtotal = pares * promoPrecio + sobrantes * precioUnitario;
  const promoTexto = sobrantes > 0
    ? `${pares}× promo(${promoCantidad}u) + ${sobrantes}u normal`
    : `${pares}× promo(${promoCantidad}u)`;
  return { subtotal, promoTexto };
}

// ── Sub-componente: fila del carrito ──────────────────────────────────────────

function CartRow({ item, fmt, onRemove }: { item: CartItem; fmt: (n: number) => string; onRemove: () => void }) {
  return (
    <Box sx={{
      display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 1.5, py: 1,
      borderRadius: 1, bgcolor: 'action.hover',
    }}>
      {/* Ícono promo */}
      <Box sx={{ pt: 0.3, color: item.promoTexto ? 'secondary.main' : 'text.disabled' }}>
        <LocalOfferOutlinedIcon fontSize="small" />
      </Box>

      {/* Info */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{item.insumoNombre}</Typography>
        <Typography variant="caption" color="text.secondary">
          {item.cantidad} u. × {fmt(item.precioUnitario)}
          {item.promoTexto && (
            <Chip
              size="small" label={item.promoTexto} color="secondary" variant="outlined"
              sx={{ ml: 1, height: 18, fontSize: 10 }}
            />
          )}
        </Typography>
      </Box>

      {/* Subtotal */}
      <Typography variant="body2" fontWeight={700} sx={{ minWidth: 70, textAlign: 'right' }}>
        {fmt(item.subtotal)}
      </Typography>

      <Tooltip title="Quitar">
        <IconButton size="small" color="error" onClick={onRemove}>
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}

// ── CartDialog ────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  atencion: AtencionRow;
  onClose: () => void;
  onConfirmed: (updated: AtencionRow) => void;
}

export default function CartDialog({ open, atencion, onClose, onConfirmed }: Props) {
  const fmt = useFmt();

  // Catálogo
  const [insumos, setInsumos] = useState<InsumoRow[]>([]);

  // Carrito
  const [cart, setCart] = useState<CartItem[]>([]);

  // Precio del servicio (editable, precargado desde la consulta)
  const [precioServicio, setPrecioServicio] = useState(atencion.precioServicio ?? 0);

  // Formulario para agregar ítem
  const [selInsumo, setSelInsumo] = useState<InsumoRow | null>(null);
  const [cantidad, setCantidad]   = useState(1);

  // Preview de promo en tiempo real
  const promoPreview = selInsumo
    ? calcPromo(
        cantidad, selInsumo.precioVenta ?? 0,
        selInsumo.promoCantidad ?? null, selInsumo.promoPrecio ?? null,
        selInsumo.promoActivo, selInsumo.promoFechaInicio, selInsumo.promoFechaFin,
      )
    : null;

  // Estado
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');
  const [confirmClose, setConfirmClose] = useState<ConfirmState | null>(null);

  // Promo de servicio activa (cargada desde ajustes)
  const [promoServicio, setPromoServicio] = useState<{ precio: number; descripcion: string } | null>(null);

  useEffect(() => {
    if (open) {
      window.api.insumos.list().then(setInsumos);
      setCart([]);
      setPrecioServicio(atencion.precioServicio ?? 0);
      setSelInsumo(null);
      setCantidad(1);
      setError('');
      setPromoServicio(null);
      // Verificar promo de servicio configurada en Ajustes
      window.api.ajustes.get().then(data => {
        const activo = data['promo_servicio_activo'] === '1';
        const precio = data['promo_servicio_precio'] ? Number(data['promo_servicio_precio']) : null;
        if (!activo || precio == null) return;
        const hoy = new Date().toISOString().slice(0, 10);
        const desde = data['promo_servicio_fecha_inicio'] ?? null;
        const hasta  = data['promo_servicio_fecha_fin']   ?? null;
        if (desde && hoy < desde) return;
        if (hasta  && hoy > hasta)  return;
        setPromoServicio({ precio, descripcion: data['promo_servicio_descripcion'] ?? '' });
      });
    }
  }, [open, atencion]);

  // ── Agregar al carrito ────────────────────────────────────────────────────

  const addToCart = () => {
    if (!selInsumo) return;
    const precio = selInsumo.precioVenta ?? 0;
    const promoArgs = [
      selInsumo.promoCantidad ?? null, selInsumo.promoPrecio ?? null,
      selInsumo.promoActivo, selInsumo.promoFechaInicio, selInsumo.promoFechaFin,
    ] as const;
    const { subtotal, promoTexto } = calcPromo(cantidad, precio, ...promoArgs);

    // Si el mismo insumo ya está en el carrito, actualizar cantidad
    const existing = cart.findIndex(c => c.insumoId === selInsumo.id);
    if (existing >= 0) {
      const newCantidad = cart[existing].cantidad + cantidad;
      const recalc = calcPromo(newCantidad, precio, ...promoArgs);
      setCart(prev => prev.map((c, i) => i === existing
        ? { ...c, cantidad: newCantidad, subtotal: recalc.subtotal, promoTexto: recalc.promoTexto }
        : c
      ));
    } else {
      setCart(prev => [...prev, {
        key: `${selInsumo.id}-${Date.now()}`,
        insumoId: selInsumo.id,
        insumoNombre: selInsumo.nombre,
        cantidad, precioUnitario: precio,
        promoCantidad: selInsumo.promoCantidad ?? null,
        promoPrecio: selInsumo.promoPrecio ?? null,
        subtotal, promoTexto,
      }]);
    }

    setSelInsumo(null);
    setCantidad(1);
  };

  // ── Guardia de cierre ─────────────────────────────────────────────────────

  const handleClose = () => {
    if (cart.length > 0) {
      setConfirmClose({
        title: '¿Descartar los insumos ingresados?',
        description: 'Si cierras ahora perderás los insumos agregados al carrito. La consulta seguirá pendiente.',
        confirmLabel: 'Sí, descartar',
        confirmColor: 'warning',
        onConfirm: onClose,
      });
    } else {
      onClose();
    }
  };

  // ── Totales ───────────────────────────────────────────────────────────────

  const totalInsumos  = cart.reduce((acc, c) => acc + c.subtotal, 0);
  const totalGeneral  = precioServicio + totalInsumos;

  // ── Confirmar ─────────────────────────────────────────────────────────────

  const handleConfirmar = async () => {
    setSaving(true);
    setError('');
    try {
      const updated = await window.api.atenciones.confirmar({
        atencionId:     atencion.id,
        precioServicio,
        items: cart.map(c => ({
          insumoId: c.insumoId,
          cantidad: c.cantidad,
          precio:   c.precioUnitario,
          subtotal: c.subtotal,
        })),
      });
      onConfirmed(updated);
      onClose();
    } catch {
      setError('Error al confirmar la consulta');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
        <ShoppingCartOutlinedIcon color="primary" />
        <Box>
          <Typography fontWeight={700}>Confirmar consulta</Typography>
          <Typography variant="caption" color="text.secondary">
            {atencion.personaNombre ?? `Paciente #${atencion.personaId}`}
            {' · '}{atencion.personalNombre ?? '—'}
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>

        {/* Banner promo de servicio */}
        {promoServicio && (
          <Box sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1,
            p: 1.25, borderRadius: 1, bgcolor: 'secondary.main', color: 'secondary.contrastText',
          }}>
            <Typography variant="caption" fontWeight={600}>
              🏷️ Promo activa: {promoServicio.descripcion || 'Precio de consulta en promoción'} — {fmt(promoServicio.precio)}
            </Typography>
            <Button
              size="small" variant="outlined"
              sx={{ color: 'inherit', borderColor: 'rgba(255,255,255,0.5)', whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={() => setPrecioServicio(promoServicio.precio)}
            >
              Aplicar precio
            </Button>
          </Box>
        )}

        {/* Precio del servicio */}
        <TextField
          label="Precio del servicio / Honorario"
          type="number" size="small" fullWidth
          value={precioServicio}
          onChange={e => setPrecioServicio(Number(e.target.value))}
          inputProps={{ min: 0, step: 0.5 }}
          helperText="Tarifa de la consulta (sin insumos)"
        />

        <Divider />

        {/* Agregar insumo */}
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <Autocomplete
            sx={{ flex: 1 }}
            options={insumos}
            value={selInsumo}
            getOptionLabel={i =>
              `${i.codigo ? `[${i.codigo}] ` : ''}${i.nombre}${i.stockInfinito ? ' ∞' : ` — ${i.stock} en stock`}`
            }
            filterOptions={(options, { inputValue }) => {
              const q = inputValue.toLowerCase();
              return options.filter(i =>
                i.nombre.toLowerCase().includes(q) ||
                (i.codigo ?? '').toLowerCase().includes(q)
              );
            }}
            onChange={(_, val) => { setSelInsumo(val); setCantidad(1); }}
            renderInput={params => <TextField {...params} label="Insumo" size="small" />}
          />
          <TextField
            label="Cant." type="number" size="small"
            value={cantidad}
            onChange={e => setCantidad(Math.max(1, Number(e.target.value)))}
            inputProps={{ min: 1 }}
            sx={{ width: 80 }}
          />
          <Button
            variant="contained" size="small" onClick={addToCart}
            disabled={!selInsumo} sx={{ mt: 0.4, height: 40 }}
          >
            Agregar
          </Button>
        </Box>

        {/* Preview promo */}
        {promoPreview && selInsumo && selInsumo.precioVenta != null && (
          <Box sx={{ p: 1, borderRadius: 1, bgcolor: promoPreview.promoTexto ? 'secondary.50' : 'action.hover' }}>
            {promoPreview.promoTexto ? (
              <Typography variant="caption" color="secondary.main">
                🏷️ <strong>Promo aplicada:</strong> {promoPreview.promoTexto} → <strong>{fmt(promoPreview.subtotal)}</strong>
              </Typography>
            ) : (
              <Typography variant="caption" color="text.secondary">
                {cantidad} u. × {fmt(selInsumo.precioVenta)} = <strong>{fmt(promoPreview.subtotal)}</strong>
              </Typography>
            )}
          </Box>
        )}

        {/* Carrito */}
        {cart.length > 0 && (
          <>
            <Divider>
              <Typography variant="caption" color="text.secondary">
                {cart.length} ítem{cart.length > 1 ? 's' : ''} en el carrito
              </Typography>
            </Divider>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {cart.map((item, idx) => (
                <CartRow
                  key={item.key} item={item} fmt={fmt}
                  onRemove={() => setCart(prev => prev.filter((_, i) => i !== idx))}
                />
              ))}
            </Box>
          </>
        )}

        {/* Resumen de totales */}
        <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'action.selected' }}>
          {precioServicio > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Honorario</Typography>
              <Typography variant="body2">{fmt(precioServicio)}</Typography>
            </Box>
          )}
          {totalInsumos > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Insumos</Typography>
              <Typography variant="body2">{fmt(totalInsumos)}</Typography>
            </Box>
          )}
          <Divider sx={{ my: 0.5 }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography fontWeight={700}>Total</Typography>
            <Typography fontWeight={700} color="primary.main" fontSize="1.1rem">
              {fmt(totalGeneral)}
            </Typography>
          </Box>
        </Box>

        {error && <Alert severity="error" variant="outlined">{error}</Alert>}
      </DialogContent>

      <ConfirmDialog state={confirmClose} onClose={() => setConfirmClose(null)} />

      <DialogActions sx={{ px: 3, py: 1.5, gap: 1, justifyContent: 'space-between' }}>
        <Button onClick={handleClose} color="inherit" disabled={saving}>Cancelar</Button>
        <Button
          variant="contained" color="success" disabled={saving}
          startIcon={saving ? <CircularProgress size={16} /> : <CheckCircleOutlineIcon />}
          onClick={handleConfirmar}
        >
          {saving ? 'Confirmando…' : 'Confirmar atención'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
