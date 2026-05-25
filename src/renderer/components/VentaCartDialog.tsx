/**
 * VentaCartDialog — Carrito de compra rápida para registrar ventas de insumos.
 *
 * Reutiliza la lógica de calcPromo de CartDialog.
 * Interfaz minimalista: seleccionar insumo → cantidad → subtotal en vivo → método de pago → confirmar.
 */
import { useEffect, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, CircularProgress, Collapse, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, IconButton, MenuItem,
  TextField, Tooltip, Typography,
} from '@mui/material';
import ShoppingBasketOutlinedIcon from '@mui/icons-material/ShoppingBasketOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { calcPromo, type CartItem } from '@/renderer/components/CartDialog';
import type { InsumoRow, PersonaRow, PersonalRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

const METODOS = ['efectivo', 'tarjeta', 'transferencia'];

// ── Fila del carrito ──────────────────────────────────────────────────────────

function CartRow({ item, fmt, onRemove }: { item: CartItem; fmt: (n: number) => string; onRemove: () => void }) {
  return (
    <Box sx={{
      display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 1.5, py: 1,
      borderRadius: 1, bgcolor: 'action.hover',
    }}>
      <Box sx={{ pt: 0.3, color: item.promoTexto ? 'secondary.main' : 'text.disabled' }}>
        <LocalOfferOutlinedIcon fontSize="small" />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{item.insumoNombre}</Typography>
        <Typography variant="caption" color="text.secondary">
          {item.cantidad} u. × {fmt(item.precioUnitario)}
          {item.promoTexto && (
            <Chip size="small" label={item.promoTexto} color="secondary" variant="outlined"
              sx={{ ml: 1, height: 18, fontSize: 10 }} />
          )}
        </Typography>
      </Box>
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

// ── VentaCartDialog ───────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  insumos: InsumoRow[];
  personas: PersonaRow[];
  personal: PersonalRow[];
}

export default function VentaCartDialog({ open, onClose, onCreated, insumos, personas, personal }: Props) {
  const fmt = useFmt();

  // Carrito
  const [cart, setCart]       = useState<CartItem[]>([]);
  const [selInsumo, setSelInsumo] = useState<InsumoRow | null>(null);
  const [cantidad, setCantidad]   = useState(1);

  // Pago y opcionales
  const [metodo, setMetodo]         = useState('efectivo');
  const [showOpciones, setShowOpciones] = useState(false);
  const [clienteSel, setClienteSel] = useState<PersonaRow | null>(null);
  const [vendedorSel, setVendedorSel] = useState<PersonalRow | null>(null);

  // Estado
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const [confirmClose, setConfirmClose] = useState<ConfirmState | null>(null);

  // Preview de promo en tiempo real
  const promoPreview = selInsumo
    ? calcPromo(
        cantidad, selInsumo.precioVenta ?? 0,
        selInsumo.promoCantidad ?? null, selInsumo.promoPrecio ?? null,
        selInsumo.promoActivo, selInsumo.promoFechaInicio, selInsumo.promoFechaFin,
      )
    : null;

  const reset = () => {
    setCart([]); setSelInsumo(null); setCantidad(1);
    setMetodo('efectivo'); setShowOpciones(false);
    setClienteSel(null); setVendedorSel(null); setError('');
  };

  useEffect(() => { if (open) reset(); }, [open]);

  // ── Guardia de cierre ──────────────────────────────────────────────────────

  const handleClose = () => {
    if (cart.length > 0) {
      setConfirmClose({
        title: '¿Descartar la venta en curso?',
        description: 'Si cierras ahora perderás los productos agregados al carrito.',
        confirmLabel: 'Sí, descartar',
        confirmColor: 'warning',
        onConfirm: onClose,
      });
    } else {
      onClose();
    }
  };

  // ── Agregar al carrito ──────────────────────────────────────────────────────

  const addToCart = () => {
    if (!selInsumo) return;
    const precio = selInsumo.precioVenta ?? 0;
    const promoArgs = [
      selInsumo.promoCantidad ?? null, selInsumo.promoPrecio ?? null,
      selInsumo.promoActivo, selInsumo.promoFechaInicio, selInsumo.promoFechaFin,
    ] as const;
    const { subtotal, promoTexto } = calcPromo(cantidad, precio, ...promoArgs);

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
        insumoId: selInsumo.id, insumoNombre: selInsumo.nombre,
        cantidad, precioUnitario: precio,
        promoCantidad: selInsumo.promoCantidad ?? null,
        promoPrecio: selInsumo.promoPrecio ?? null,
        subtotal, promoTexto,
      }]);
    }
    setSelInsumo(null); setCantidad(1);
  };

  // ── Total ───────────────────────────────────────────────────────────────────

  const total = cart.reduce((acc, c) => acc + c.subtotal, 0);

  // ── Confirmar ───────────────────────────────────────────────────────────────

  const handleConfirmar = async () => {
    if (cart.length === 0) { setError('Agrega al menos un producto'); return; }
    setSaving(true); setError('');
    try {
      await window.api.ventas.create({
        personaId:  clienteSel?.id  ?? null,
        personalId: vendedorSel?.id ?? null,
        fecha:      new Date().toISOString(),
        metodoPago: metodo,
        detalles: cart.map(c => ({
          insumoId: c.insumoId,
          cantidad: c.cantidad,
          precio:   c.precioUnitario,
        })),
      });
      onCreated();
      onClose();
    } catch {
      setError('Error al registrar la venta');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
        <ShoppingBasketOutlinedIcon color="primary" />
        <Typography fontWeight={700}>Nueva venta</Typography>
      </DialogTitle>

      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>

        {/* Selección de insumo */}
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
            renderInput={params => <TextField {...params} label="Producto" size="small" />}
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
                🏷️ <strong>Promo:</strong> {promoPreview.promoTexto} → <strong>{fmt(promoPreview.subtotal)}</strong>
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
                {cart.length} producto{cart.length > 1 ? 's' : ''}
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

        {/* Método de pago */}
        <TextField
          select label="Método de pago" size="small" value={metodo}
          onChange={e => setMetodo(e.target.value)}
        >
          {METODOS.map(m => (
            <MenuItem key={m} value={m} sx={{ textTransform: 'capitalize' }}>{m}</MenuItem>
          ))}
        </TextField>

        {/* Opcionales (cliente / vendedor) colapsados */}
        <Box>
          <Button
            size="small" variant="text" color="inherit"
            endIcon={showOpciones ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            onClick={() => setShowOpciones(s => !s)}
            sx={{ px: 0, color: 'text.secondary' }}
          >
            Cliente / Vendedor (opcional)
          </Button>
          <Collapse in={showOpciones}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1.5 }}>
              <Autocomplete
                options={personas}
                value={clienteSel}
                getOptionLabel={p => p.nombre}
                onChange={(_, v) => setClienteSel(v)}
                renderInput={params => <TextField {...params} label="Cliente" size="small" />}
              />
              <Autocomplete
                options={personal}
                value={vendedorSel}
                getOptionLabel={p => p.nombre}
                onChange={(_, v) => setVendedorSel(v)}
                renderInput={params => <TextField {...params} label="Vendedor" size="small" />}
              />
            </Box>
          </Collapse>
        </Box>

        {/* Total */}
        {cart.length > 0 && (
          <Box sx={{ p: 1.5, borderRadius: 1, bgcolor: 'action.selected', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography fontWeight={700}>Total</Typography>
            <Typography fontWeight={700} color="primary.main" fontSize="1.15rem">
              {fmt(total)}
            </Typography>
          </Box>
        )}

        {error && <Alert severity="error" variant="outlined">{error}</Alert>}
      </DialogContent>

      <ConfirmDialog state={confirmClose} onClose={() => setConfirmClose(null)} />

      <DialogActions sx={{ px: 3, py: 1.5, gap: 1, justifyContent: 'space-between' }}>
        <Button onClick={handleClose} color="inherit" disabled={saving}>Cancelar</Button>
        <Button
          variant="contained" color="success" disabled={saving || cart.length === 0}
          startIcon={saving ? <CircularProgress size={16} /> : <ShoppingBasketOutlinedIcon />}
          onClick={handleConfirmar}
        >
          {saving ? 'Registrando…' : 'Registrar venta'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
