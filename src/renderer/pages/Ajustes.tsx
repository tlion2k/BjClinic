import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Divider, FormControlLabel, MenuItem, Paper,
  Select, Snackbar, Switch, TextField, Typography,
} from '@mui/material';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import BackupOutlinedIcon from '@mui/icons-material/BackupOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import { useThemeStore } from '@/renderer/store/theme';
import { MONEDAS, useCurrencyStore, useFmt } from '@/renderer/store/currency';

interface Config {
  nombre: string;
  direccion: string;
  telefono: string;
  correo: string;
  ruc: string;
}
const EMPTY: Config = { nombre: '', direccion: '', telefono: '', correo: '', ruc: '' };

interface ServicePromo {
  activo: boolean;
  precio: string;
  descripcion: string;
  fechaInicio: string;
  fechaFin: string;
}
const EMPTY_PROMO: ServicePromo = { activo: false, precio: '', descripcion: '', fechaInicio: '', fechaFin: '' };

function Section({ title }: { title: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0, mb: 2 }}>
      <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>
      <Divider sx={{ flex: 1 }} />
    </Box>
  );
}

export default function Ajustes() {
  const [config, setConfig]     = useState<Config>(EMPTY);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [snack, setSnack]       = useState('');
  const [snackSev, setSnackSev] = useState<'success' | 'error'>('success');
  const { mode, toggle }        = useThemeStore();
  const { codigo: monedaCodigo, hydrate } = useCurrencyStore();
  const [monedaSel, setMonedaSel] = useState(monedaCodigo);
  const [servicePromo, setServicePromo] = useState<ServicePromo>(EMPTY_PROMO);
  const [savingPromo, setSavingPromo]   = useState(false);
  const fmt = useFmt();

  useEffect(() => {
    window.api.ajustes.get().then(data => {
      setConfig({
        nombre:    data['nombre']    ?? '',
        direccion: data['direccion'] ?? '',
        telefono:  data['telefono']  ?? '',
        correo:    data['correo']    ?? '',
        ruc:       data['ruc']       ?? '',
      });
      if (data['moneda_codigo']) setMonedaSel(data['moneda_codigo']);
      setServicePromo({
        activo:      data['promo_servicio_activo'] === '1',
        precio:      data['promo_servicio_precio']       ?? '',
        descripcion: data['promo_servicio_descripcion'] ?? '',
        fechaInicio: data['promo_servicio_fecha_inicio'] ?? '',
        fechaFin:    data['promo_servicio_fecha_fin']    ?? '',
      });
    }).finally(() => setLoading(false));
  }, []);

  const field = (key: keyof Config, label: string, extra?: object) => (
    <TextField
      label={label}
      value={config[key]}
      onChange={e => setConfig(p => ({ ...p, [key]: e.target.value }))}
      fullWidth size="small"
      {...extra}
    />
  );

  function notify(msg: string, sev: 'success' | 'error') { setSnackSev(sev); setSnack(msg); }

  const handleSave = async () => {
    setSaving(true);
    try {
      await window.api.ajustes.set(config as unknown as Record<string, string>);
      notify('Configuración guardada', 'success');
    } catch { notify('Error al guardar', 'error'); }
    finally { setSaving(false); }
  };

  const handleSaveMoneda = async () => {
    try {
      await window.api.ajustes.set({ moneda_codigo: monedaSel });
      hydrate(monedaSel);
      notify('Moneda actualizada', 'success');
    } catch { notify('Error al guardar moneda', 'error'); }
  };

  const handleSavePromo = async () => {
    setSavingPromo(true);
    try {
      await window.api.ajustes.set({
        promo_servicio_activo:      servicePromo.activo ? '1' : '0',
        promo_servicio_precio:      servicePromo.precio,
        promo_servicio_descripcion: servicePromo.descripcion,
        promo_servicio_fecha_inicio: servicePromo.fechaInicio,
        promo_servicio_fecha_fin:    servicePromo.fechaFin,
      });
      notify('Promoción guardada', 'success');
    } catch { notify('Error al guardar promoción', 'error'); }
    finally { setSavingPromo(false); }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const res = await window.api.ajustes.backup();
      notify(res.mensaje, res.ok ? 'success' : 'error');
    } catch { notify('Error al crear el respaldo', 'error'); }
    finally { setBackingUp(false); }
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  }

  const monedaActual = MONEDAS.find(m => m.codigo === monedaCodigo);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <SettingsOutlinedIcon color="primary" />
        <Typography variant="h5" fontWeight={700}>Ajustes</Typography>
      </Box>

      {/* ── Datos del consultorio ─────────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 3 }}>
        <Section title="Información del consultorio" />
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
          {field('nombre',   'Nombre del consultorio')}
          {field('ruc',      'RUC / Registro')}
          {field('telefono', 'Teléfono de contacto')}
          {field('correo',   'Correo de contacto')}
          <Box sx={{ gridColumn: '1 / -1' }}>
            {field('direccion', 'Dirección')}
          </Box>
        </Box>
        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} /> : <SaveOutlinedIcon />}
            onClick={handleSave}
            disabled={saving}
          >
            Guardar cambios
          </Button>
        </Box>
      </Paper>

      {/* ── Moneda ────────────────────────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 3 }}>
        <Section title="Moneda de trabajo" />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body1" fontWeight={500} sx={{ mb: 0.5 }}>
              Moneda activa: <strong>{monedaActual?.nombre ?? monedaCodigo}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Aplica a todos los montos: consultas, ventas y reportes.
              Ejemplo: {fmt(1250)}
            </Typography>
            <Select
              size="small"
              value={monedaSel}
              onChange={e => setMonedaSel(e.target.value)}
              sx={{ minWidth: 260 }}
            >
              {MONEDAS.map(m => (
                <MenuItem key={m.codigo} value={m.codigo}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Typography variant="body2" fontWeight={600} sx={{ minWidth: 36 }}>{m.simbolo}</Typography>
                    <Typography variant="body2">{m.nombre}</Typography>
                    <Typography variant="caption" color="text.secondary">({m.codigo})</Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </Box>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<AttachMoneyIcon />}
            onClick={handleSaveMoneda}
            disabled={monedaSel === monedaCodigo}
            sx={{ minWidth: 160, flexShrink: 0 }}
          >
            Aplicar moneda
          </Button>
        </Box>
      </Paper>

      {/* ── Promoción de servicios ───────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 3 }}>
        <Section title="Promoción de servicios" />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>

          {/* Toggle activo */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="body1" fontWeight={500}>Estado de la promoción</Typography>
              <Typography variant="body2" color="text.secondary">
                Cuando está activa y dentro del período, se mostrará al confirmar consultas.
              </Typography>
            </Box>
            <FormControlLabel
              control={
                <Switch
                  checked={servicePromo.activo}
                  onChange={e => setServicePromo(p => ({ ...p, activo: e.target.checked }))}
                  color="secondary"
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <LocalOfferOutlinedIcon fontSize="small" color={servicePromo.activo ? 'secondary' : 'disabled'} />
                  <Typography variant="body2" color={servicePromo.activo ? 'secondary.main' : 'text.disabled'}>
                    {servicePromo.activo ? 'Activa' : 'Inactiva'}
                  </Typography>
                </Box>
              }
              labelPlacement="start"
              sx={{ m: 0 }}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 2 }}>
            <TextField
              label="Precio de consulta en promo" type="number" size="small"
              value={servicePromo.precio}
              onChange={e => setServicePromo(p => ({ ...p, precio: e.target.value }))}
              disabled={!servicePromo.activo}
              inputProps={{ min: 0 }}
              helperText={servicePromo.precio ? `Precio promo: ${fmt(Number(servicePromo.precio))}` : 'Precio en pesos'}
            />
            <TextField
              label="Descripción / etiqueta" size="small"
              value={servicePromo.descripcion}
              onChange={e => setServicePromo(p => ({ ...p, descripcion: e.target.value }))}
              disabled={!servicePromo.activo}
              placeholder="ej: Descuento de temporada"
              helperText="Se muestra en el carrito de consulta"
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField
              label="Válida desde" type="date" size="small"
              value={servicePromo.fechaInicio}
              onChange={e => setServicePromo(p => ({ ...p, fechaInicio: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              disabled={!servicePromo.activo}
              helperText="Dejar vacío = sin inicio fijo"
            />
            <TextField
              label="Válida hasta" type="date" size="small"
              value={servicePromo.fechaFin}
              onChange={e => setServicePromo(p => ({ ...p, fechaFin: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              disabled={!servicePromo.activo}
              helperText="Dejar vacío = sin vencimiento"
            />
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained" color="secondary"
              startIcon={savingPromo ? <CircularProgress size={16} /> : <LocalOfferOutlinedIcon />}
              onClick={handleSavePromo} disabled={savingPromo}
            >
              Guardar promoción
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* ── Apariencia ────────────────────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 3 }}>
        <Section title="Apariencia" />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="body1" fontWeight={500}>
              Tema {mode === 'dark' ? 'oscuro' : 'claro'} activo
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {mode === 'dark'
                ? 'Colores oscuros, menor fatiga visual en ambientes con poca luz.'
                : 'Colores claros con alto contraste, ideal para ambientes iluminados.'}
            </Typography>
          </Box>
          <Button
            variant="outlined"
            startIcon={mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            onClick={toggle}
            sx={{ minWidth: 180, flexShrink: 0 }}
          >
            Cambiar a tema {mode === 'dark' ? 'claro' : 'oscuro'}
          </Button>
        </Box>
      </Paper>

      {/* ── Respaldo ──────────────────────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 3 }}>
        <Section title="Respaldo de datos" />
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
          <Box>
            <Typography variant="body1" fontWeight={500}>Crear respaldo manual</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Guarda una copia de la base de datos en la ubicación que elijas.
              Recomendado en disco externo o carpeta compartida.
            </Typography>
          </Box>
          <Button
            variant="outlined" color="secondary"
            startIcon={backingUp ? <CircularProgress size={16} /> : <BackupOutlinedIcon />}
            onClick={handleBackup} disabled={backingUp}
            sx={{ minWidth: 180, flexShrink: 0 }}
          >
            {backingUp ? 'Exportando…' : 'Exportar BD'}
          </Button>
        </Box>
        <Alert severity="info" sx={{ mt: 2 }} variant="outlined">
          Archivo de BD: <strong>%APPDATA%\bjclinic\bjclinic.db</strong> — también puedes copiarlo manualmente.
        </Alert>
      </Paper>

      <Snackbar
        open={!!snack} autoHideDuration={4000}
        onClose={() => setSnack('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackSev} onClose={() => setSnack('')} variant="filled">
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  );
}
