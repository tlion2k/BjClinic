import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, InputAdornment, Paper, Snackbar, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { z } from 'zod';
import type { PersonaRow } from '@/renderer/electron';
import SearchPopup, { type SearchOption } from '@/renderer/components/SearchPopup';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  rut: z.string().optional(),
  telefono: z.string().optional(),
  correo: z.union([z.string().email('Correo no válido'), z.literal('')]).optional(),
  direccion: z.string().optional(),
  fechaNacimiento: z.string().optional(),
  observaciones: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const EMPTY: FormData = { nombre: '', rut: '', telefono: '', correo: '', direccion: '', fechaNacimiento: '', observaciones: '' };

export default function Personas() {
  const [rows, setRows] = useState<PersonaRow[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PersonaRow | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [viewOption, setViewOption] = useState<SearchOption | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const buildOption = (p: PersonaRow): SearchOption => ({
    id: p.id, label: p.nombre,
    sublabel: [p.telefono, p.correo].filter(Boolean).join(' · ') || 'Sin contacto',
    route: '/personas',
    extra: { rut: p.rut, telefono: p.telefono, correo: p.correo, direccion: p.direccion, observaciones: p.observaciones, fechaNacimiento: p.fechaNacimiento },
  });

  const load = () => window.api.personas.list().then(setRows);

  useEffect(() => { load(); }, []);

  const filtered = rows.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(q) ||
      (p.telefono ?? '').includes(q) ||
      (p.correo ?? '').toLowerCase().includes(q) ||
      (p.rut ?? '').toLowerCase().replace(/[.\-]/g, '').includes(q.replace(/[.\-]/g, ''))
    );
  });

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
    setErrors({});
    setOpen(true);
  };

  const openEdit = (row: PersonaRow) => {
    setEditing(row);
    setForm({
      nombre: row.nombre,
      rut: row.rut ?? '',
      telefono: row.telefono ?? '',
      correo: row.correo ?? '',
      direccion: row.direccion ?? '',
      fechaNacimiento: row.fechaNacimiento ?? '',
      observaciones: row.observaciones ?? '',
    });
    setErrors({});
    setOpen(true);
  };

  const handleSave = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const map: Partial<Record<keyof FormData, string>> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      parsed.error.issues.forEach((e: any) => { if (e.path[0]) map[e.path[0] as keyof FormData] = e.message; });
      setErrors(map);
      return;
    }

    const clean = Object.fromEntries(
      Object.entries(parsed.data).map(([k, v]) => [k, v === '' ? null : v])
    ) as Omit<PersonaRow, 'id' | 'activo'>;

    setLoading(true);
    try {
      if (editing) {
        await window.api.personas.update({ ...clean, id: editing.id });
        setSnack('Paciente actualizado');
      } else {
        await window.api.personas.create(clean);
        setSnack('Paciente registrado');
      }
      setOpen(false);
      load();
    } catch {
      setSnack('Error al guardar');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id: number) => {
    setConfirm({
      title: '¿Eliminar paciente?',
      description: 'Esta acción no se puede deshacer. El historial de consultas asociado permanecerá.',
      confirmLabel: 'Eliminar',
      onConfirm: async () => {
        await window.api.personas.delete(id);
        setSnack('Paciente eliminado');
        load();
      },
    });
  };

  const field = (key: keyof FormData, label: string, extra?: object) => (
    <TextField
      label={label}
      value={form[key]}
      onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
      error={!!errors[key]}
      helperText={errors[key]}
      fullWidth
      {...extra}
    />
  );

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonOutlinedIcon color="primary" />
          <Typography variant="h4">Pacientes</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openNew}>
          Nuevo paciente
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 2 }} elevation={0}>
        <TextField
          placeholder="Buscar por nombre, teléfono o correo…"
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
                <TableCell>RUT</TableCell>
                <TableCell>Teléfono</TableCell>
                <TableCell>Correo</TableCell>
                <TableCell>Dirección</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    {search ? 'Sin resultados para la búsqueda' : 'No hay pacientes registrados'}
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{row.nombre}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{row.rut ?? '—'}</TableCell>
                  <TableCell>{row.telefono ?? '—'}</TableCell>
                  <TableCell>{row.correo ?? '—'}</TableCell>
                  <TableCell>{row.direccion ?? '—'}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="Ver historial">
                      <IconButton size="small" color="primary" onClick={() => setViewOption(buildOption(row))}>
                        <VisibilityOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Editar">
                      <IconButton size="small" onClick={() => openEdit(row)}>
                        <EditOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Eliminar">
                      <IconButton size="small" color="error" onClick={() => handleDelete(row.id)}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar paciente' : 'Nuevo paciente'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          {/* 1. Identidad */}
          {field('nombre', 'Nombre completo *')}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            {field('rut', 'RUT', { placeholder: 'ej: 12.345.678-9' })}
            {field('fechaNacimiento', 'Fecha de nacimiento', { type: 'date', InputLabelProps: { shrink: true } })}
          </Box>
          {/* 2. Contacto */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            {field('telefono', 'Teléfono')}
            {field('correo', 'Correo electrónico')}
          </Box>
          {/* 3. Ubicación y notas */}
          {field('direccion', 'Dirección')}
          {field('observaciones', 'Observaciones', { multiline: true, rows: 3 })}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave} disabled={loading}>
            {loading ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} message={snack} />
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {viewOption && (
        <SearchPopup
          open={!!viewOption}
          onClose={() => setViewOption(null)}
          cat="personas"
          option={viewOption}
        />
      )}
    </Box>
  );
}
