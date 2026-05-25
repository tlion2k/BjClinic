import { useEffect, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, InputAdornment, MenuItem, Paper, Snackbar, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import { z } from 'zod';
import type { PersonalRow } from '@/renderer/electron';
import SearchPopup, { type SearchOption } from '@/renderer/components/SearchPopup';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

const ESTADOS = ['disponible', 'en consulta', 'no disponible'];

const ESTADO_LABEL: Record<string, string> = {
  disponible:     'Disponible',
  'en consulta':  'En consulta',
  'no disponible': 'No disponible',
};

const ESTADO_COLOR: Record<string, 'success' | 'warning' | 'error'> = {
  disponible:      'success',
  'en consulta':   'warning',
  'no disponible': 'error',
};

const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  telefono: z.string().optional(),
  correo: z.union([z.string().email('Correo no válido'), z.literal('')]).optional(),
  especialidad: z.string().optional(),
  comision: z.number().min(0).max(100),
  estado: z.string().optional(),
});

type FormData = z.infer<typeof schema>;
const EMPTY: FormData = { nombre: '', telefono: '', correo: '', especialidad: '', comision: 0, estado: 'disponible' };


export default function Personal() {
  const [rows, setRows] = useState<PersonalRow[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PersonalRow | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [viewOption, setViewOption] = useState<SearchOption | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const buildOption = (p: PersonalRow): SearchOption => ({
    id: p.id, label: p.nombre,
    sublabel: [p.especialidad, p.correo].filter(Boolean).join(' · ') || '',
    route: '/personal',
    extra: { especialidad: p.especialidad, comision: p.comision, estado: p.estado },
  });

  const load = () => window.api.personal.list().then(setRows);
  useEffect(() => { load(); }, []);

  const filtered = rows.filter((p) => {
    const q = search.toLowerCase();
    return p.nombre.toLowerCase().includes(q) || (p.especialidad ?? '').toLowerCase().includes(q);
  });

  const openNew = () => { setEditing(null); setForm(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (row: PersonalRow) => {
    setEditing(row);
    setForm({ nombre: row.nombre, telefono: row.telefono ?? '', correo: row.correo ?? '', especialidad: row.especialidad ?? '', comision: row.comision, estado: row.estado ?? 'disponible' });
    setErrors({});
    setOpen(true);
  };

  const handleSave = async () => {
    const parsed = schema.safeParse({ ...form, comision: Number(form.comision) });
    if (!parsed.success) {
      const map: Partial<Record<keyof FormData, string>> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      parsed.error.issues.forEach((e: any) => { if (e.path[0]) map[e.path[0] as keyof FormData] = e.message; });
      setErrors(map);
      return;
    }
    const clean = Object.fromEntries(
      Object.entries(parsed.data).map(([k, v]) => [k, v === '' ? null : v])
    ) as Omit<PersonalRow, 'id' | 'activo'>;

    setLoading(true);
    try {
      if (editing) {
        await window.api.personal.update({ ...clean, id: editing.id });
        setSnack('Profesional actualizado');
      } else {
        await window.api.personal.create(clean);
        setSnack('Profesional registrado');
      }
      setOpen(false);
      load();
    } catch { setSnack('Error al guardar'); }
    finally { setLoading(false); }
  };

  const handleDelete = (id: number) => {
    setConfirm({
      title: '¿Eliminar profesional?',
      description: 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      onConfirm: async () => {
        await window.api.personal.delete(id);
        setSnack('Profesional eliminado');
        load();
      },
    });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BadgeOutlinedIcon color="primary" />
          <Typography variant="h4">Profesionales</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openNew}>Nuevo profesional</Button>
      </Box>

      <Paper sx={{ p: 2, mb: 2 }} elevation={0}>
        <TextField
          placeholder="Buscar por nombre o especialidad…"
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
                <TableCell>Especialidad</TableCell>
                <TableCell>Teléfono</TableCell>
                <TableCell>Comisión</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    {search ? 'Sin resultados' : 'No hay profesionales registrados'}
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{row.nombre}</TableCell>
                  <TableCell>{row.especialidad ?? '—'}</TableCell>
                  <TableCell>{row.telefono ?? '—'}</TableCell>
                  <TableCell>{row.comision}%</TableCell>
                  <TableCell>
                    <Chip
                      label={ESTADO_LABEL[row.estado ?? 'disponible'] ?? row.estado}
                      size="small"
                      color={ESTADO_COLOR[row.estado ?? 'disponible'] ?? 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Ver agenda de hoy">
                      <IconButton size="small" color="primary" onClick={() => setViewOption(buildOption(row))}>
                        <CalendarTodayOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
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

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar profesional' : 'Nuevo profesional'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          {/* 1. Nombre */}
          <TextField
            label="Nombre completo *" value={form.nombre}
            onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))}
            error={!!errors.nombre} helperText={errors.nombre} fullWidth
          />
          {/* 2. Info profesional */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 2 }}>
            <TextField
              label="Especialidad" value={form.especialidad}
              onChange={e => setForm(p => ({ ...p, especialidad: e.target.value }))} fullWidth
            />
            <TextField
              label="Comisión (%)" type="number" value={form.comision}
              onChange={e => setForm(p => ({ ...p, comision: Number(e.target.value) }))}
              error={!!errors.comision} helperText={errors.comision}
              inputProps={{ min: 0, max: 100 }}
            />
          </Box>
          {/* 3. Contacto */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField
              label="Teléfono" value={form.telefono}
              onChange={e => setForm(p => ({ ...p, telefono: e.target.value }))} fullWidth
            />
            <TextField
              label="Correo" value={form.correo}
              onChange={e => setForm(p => ({ ...p, correo: e.target.value }))}
              error={!!errors.correo} helperText={errors.correo} fullWidth
            />
          </Box>
          {/* 4. Estado */}
          <TextField select label="Estado" value={form.estado} onChange={e => setForm(p => ({ ...p, estado: e.target.value }))} fullWidth>
            {ESTADOS.map(s => <MenuItem key={s} value={s}>{ESTADO_LABEL[s]}</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave} disabled={loading}>{loading ? 'Guardando…' : 'Guardar'}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} message={snack} />
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {viewOption && (
        <SearchPopup
          open={!!viewOption}
          onClose={() => setViewOption(null)}
          cat="personal"
          option={viewOption}
        />
      )}
    </Box>
  );
}
