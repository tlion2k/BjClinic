import { useCallback, useEffect, useState } from 'react';
import {
  Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, IconButton, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type { AsistenciaResumenRow, AsistenciaRow, PersonalRow } from '@/renderer/electron';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

function mesLabel(mes: string) {
  const [y, m] = mes.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
}

function currentMes() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

// ── Diálogo detalle de un profesional ────────────────────────────────────────

interface DetailProps {
  personalId: number;
  nombre: string;
  mes: string;
  open: boolean;
  onClose: () => void;
}

function DetailDialog({ personalId, nombre, mes, open, onClose }: DetailProps) {
  const [rows, setRows] = useState<AsistenciaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await window.api.asistencia.list({ mes, personalId })); }
    finally { setLoading(false); }
  }, [mes, personalId]);

  useEffect(() => { if (open) load(); }, [open, load]);

  const handleDelete = (id: number) => {
    setConfirm({
      title: '¿Eliminar registro de asistencia?',
      description: 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      onConfirm: async () => {
        await window.api.asistencia.delete(id);
        load();
      },
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Typography fontWeight={700}>{nombre}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
          {mesLabel(mes)}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box sx={{ textAlign: 'center', py: 3 }}><CircularProgress /></Box>
        ) : rows.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            Sin registros de asistencia este mes
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {rows.map(r => (
              <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1, borderRadius: 1, bgcolor: 'action.hover' }}>
                <CheckIcon fontSize="small" color="success" />
                <Typography variant="body2" sx={{ flex: 1, textTransform: 'capitalize' }}>
                  {new Date(r.fecha + 'T12:00').toLocaleDateString('es-CL', { weekday: 'long', day: '2-digit', month: 'short' })}
                </Typography>
                <Tooltip title="Eliminar registro">
                  <IconButton size="small" color="error" onClick={() => handleDelete(r.id)}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cerrar</Button>
      </DialogActions>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </Dialog>
  );
}

// ── Diálogo registrar asistencia ──────────────────────────────────────────────

interface RegProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  personal: PersonalRow[];
}

function RegDialog({ open, onClose, onSaved, personal }: RegProps) {
  const [sel, setSel] = useState<PersonalRow | null>(null);
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const reset = () => { setSel(null); setFecha(new Date().toISOString().slice(0, 10)); setError(''); };
  const handleClose = () => { reset(); onClose(); };

  const handleSave = async () => {
    if (!sel) { setError('Selecciona un profesional'); return; }
    setSaving(true);
    try {
      await window.api.asistencia.registrar({ personalId: sel.id, fecha });
      reset();
      onSaved();
      onClose();
    } catch {
      setError('Error al registrar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogTitle>Registrar asistencia</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
        <Autocomplete
          options={personal}
          getOptionLabel={o => o.nombre}
          value={sel}
          onChange={(_, v) => setSel(v)}
          renderInput={params => (
            <TextField {...params} label="Profesional" size="small" required error={!!error && !sel} />
          )}
        />
        <TextField
          label="Fecha" type="date" size="small" fullWidth
          value={fecha} onChange={e => setFecha(e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        {error && <Typography variant="caption" color="error">{error}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} color="inherit">Cancelar</Button>
        <Button onClick={handleSave} variant="contained" disabled={saving}>
          {saving ? <CircularProgress size={18} /> : 'Registrar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function Asistencia() {
  const [mes, setMes]           = useState(currentMes);
  const [resumen, setResumen]   = useState<AsistenciaResumenRow[]>([]);
  const [loading, setLoading]   = useState(false);
  const [personal, setPersonal] = useState<PersonalRow[]>([]);
  const [openReg, setOpenReg]   = useState(false);
  const [detail, setDetail]     = useState<{ id: number; nombre: string } | null>(null);

  const loadResumen = useCallback(async () => {
    setLoading(true);
    try { setResumen(await window.api.asistencia.resumen(mes)); }
    finally { setLoading(false); }
  }, [mes]);

  useEffect(() => { loadResumen(); }, [loadResumen]);
  useEffect(() => { window.api.personal.list().then(d => setPersonal(d.filter(p => p.activo))); }, []);

  const diasHabilesDelMes = (() => {
    const [y, m] = mes.split('-').map(Number);
    const total = new Date(y, m, 0).getDate();
    let hábiles = 0;
    for (let d = 1; d <= total; d++) {
      const dow = new Date(y, m - 1, d).getDay();
      if (dow !== 0 && dow !== 6) hábiles++;
    }
    return hábiles;
  })();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EventAvailableOutlinedIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>Asistencia</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <TextField
            type="month" size="small" value={mes}
            onChange={e => setMes(e.target.value)}
            inputProps={{ max: currentMes() }}
            sx={{ width: 170 }}
            InputLabelProps={{ shrink: true }}
            label="Mes"
          />
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenReg(true)}>
            Registrar asistencia
          </Button>
        </Box>
      </Box>

      {/* Subtítulo */}
      <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'capitalize', mt: -1 }}>
        {mesLabel(mes)} — {diasHabilesDelMes} días hábiles
      </Typography>

      {/* Tabla resumen */}
      <Paper elevation={0}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Profesional</TableCell>
                <TableCell>Especialidad</TableCell>
                <TableCell align="center">Días asistidos</TableCell>
                <TableCell align="center">Asistencia</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                    <CircularProgress size={28} />
                  </TableCell>
                </TableRow>
              ) : resumen.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    Sin datos de asistencia
                  </TableCell>
                </TableRow>
              ) : resumen.map(r => {
                const pct = diasHabilesDelMes > 0 ? Math.round(r.diasAsistidos / diasHabilesDelMes * 100) : 0;
                const chipColor = pct >= 80 ? 'success' : pct >= 50 ? 'warning' : 'error';
                return (
                  <TableRow key={r.id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{r.nombre}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{r.especialidad ?? '—'}</TableCell>
                    <TableCell align="center">{r.diasAsistidos}</TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={`${pct}%`}
                        color={r.diasAsistidos === 0 ? 'default' : chipColor}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined"
                        onClick={() => setDetail({ id: r.id, nombre: r.nombre })}>
                        Ver detalle
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Diálogos */}
      <RegDialog
        open={openReg}
        onClose={() => setOpenReg(false)}
        onSaved={loadResumen}
        personal={personal}
      />
      {detail && (
        <DetailDialog
          open={!!detail}
          onClose={() => setDetail(null)}
          personalId={detail.id}
          nombre={detail.nombre}
          mes={mes}
        />
      )}
    </Box>
  );
}
