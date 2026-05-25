import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, ButtonGroup, Chip, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, MenuItem, Paper, Snackbar,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';
import CalendarViewWeekOutlinedIcon from '@mui/icons-material/CalendarViewWeekOutlined';
import type { AtencionRow, DetalleAtencionRow, InsumoRow, PersonaRow, PersonalRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';
import CartDialog from '@/renderer/components/CartDialog';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';

// ── Constantes ────────────────────────────────────────────────────────────────

const ESTADOS = ['citado', 'completado', 'cancelado'] as const;
type Estado = typeof ESTADOS[number];

const ESTADO_COLOR: Record<Estado, 'info' | 'success' | 'error'> = {
  citado: 'info', completado: 'success', cancelado: 'error',
};
const ESTADO_LABEL: Record<Estado, string> = {
  citado: 'Programado', completado: 'Atendido', cancelado: 'Cancelado',
};

// Slots de horario cada 30 min: 08:00 … 19:00
const TIME_SLOTS: string[] = [];
for (let h = 8; h <= 19; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  if (h < 19) TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtFecha(iso: string) {
  return new Date(iso).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}
function todayIso() { return new Date().toISOString().slice(0, 10); }

function getWeekDays(refDate: Date): Date[] {
  const d = new Date(refDate);
  const dow = d.getDay();
  const offset = dow === 0 ? -6 : 1 - dow; // lunes como inicio
  d.setDate(d.getDate() + offset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(d);
    day.setDate(d.getDate() + i);
    return day;
  });
}

function weekLabel(days: Date[]) {
  const f = (d: Date) => d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
  return `${f(days[0])} – ${f(days[6])} ${days[0].getFullYear()}`;
}

function shiftDate(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

// ── Vista Agenda ──────────────────────────────────────────────────────────────

interface AgendaViewProps {
  agendaMode: 'hoy' | 'semana';
  setAgendaMode: (m: 'hoy' | 'semana') => void;
  weekOffset: number;
  setWeekOffset: (n: number) => void;
  onNewCita: () => void;
  onVerDetalle: (row: AtencionRow) => void;
  onSetEstado: (id: number, estado: string) => Promise<void>;
  onOpenCart: (row: AtencionRow) => void;
}

function AgendaView({ agendaMode, setAgendaMode, weekOffset, setWeekOffset, onNewCita, onVerDetalle, onSetEstado, onOpenCart }: AgendaViewProps) {
  const [rows, setRows] = useState<AtencionRow[]>([]);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const fmt = useFmt();

  const load = useCallback(async () => {
    if (agendaMode === 'hoy') {
      const rows = await window.api.atenciones.list({ fecha: new Date().toISOString().slice(0, 10) });
      setRows(rows);
    } else {
      const refDate = shiftDate(new Date(), weekOffset * 7);
      const days = getWeekDays(refDate);
      const fechaDesde = days[0].toISOString().slice(0, 10);
      const fechaHasta = days[6].toISOString().slice(0, 10);
      const rows = await window.api.atenciones.list({ fechaDesde, fechaHasta });
      setRows(rows);
    }
  }, [agendaMode, weekOffset]);

  useEffect(() => { load(); }, [load, agendaMode, weekOffset]);

  const refDate = shiftDate(new Date(), weekOffset * 7);
  const weekDays = getWeekDays(refDate);
  const displayDays = agendaMode === 'hoy' ? [new Date()] : weekDays;
  const displayStrs = displayDays.map(d => d.toISOString().slice(0, 10));

  // Agrupar filas por día
  const byDay: Record<string, AtencionRow[]> = {};
  displayStrs.forEach(d => { byDay[d] = []; });
  rows.forEach(r => {
    const d = r.fecha.slice(0, 10);
    if (byDay[d]) byDay[d].push(r);
  });
  // Ordenar por hora
  Object.values(byDay).forEach(arr =>
    arr.sort((a, b) => (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''))
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Toolbar agenda */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <ButtonGroup size="small">
          <Button
            variant={agendaMode === 'hoy' ? 'contained' : 'outlined'}
            onClick={() => { setAgendaMode('hoy'); setWeekOffset(0); }}
          >Hoy</Button>
          <Button
            variant={agendaMode === 'semana' ? 'contained' : 'outlined'}
            onClick={() => setAgendaMode('semana')}
          >Semana</Button>
        </ButtonGroup>

        {agendaMode === 'semana' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton size="small" onClick={() => setWeekOffset(weekOffset - 1)}>
              <ChevronLeftIcon />
            </IconButton>
            <Typography variant="body2" fontWeight={500} sx={{ minWidth: 180, textAlign: 'center' }}>
              {weekLabel(weekDays)}
            </Typography>
            <IconButton size="small" onClick={() => setWeekOffset(weekOffset + 1)}>
              <ChevronRightIcon />
            </IconButton>
            <Button size="small" variant="text" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
              Esta semana
            </Button>
          </Box>
        )}

        <Box sx={{ ml: 'auto' }}>
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={onNewCita}>
            Nueva cita
          </Button>
        </Box>
      </Box>

      {/* Días */}
      {displayStrs.map(dateStr => {
        const dayDate = new Date(dateStr + 'T12:00');
        const dayLabel = dayDate.toLocaleDateString('es-CL', { weekday: 'long', day: '2-digit', month: 'long' });
        const isToday = dateStr === todayIso();
        const dayRows = byDay[dateStr] ?? [];

        return (
          <Box key={dateStr}>
            {/* Cabecera del día */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
              <Box sx={{
                width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center',
                justifyContent: 'center', flexDirection: 'column', flexShrink: 0,
                bgcolor: isToday ? 'primary.main' : 'action.hover',
                color: isToday ? '#000' : 'text.primary',
              }}>
                <Typography variant="caption" fontWeight={700} lineHeight={1}>
                  {dayDate.getDate()}
                </Typography>
              </Box>
              <Typography variant="subtitle2" fontWeight={700} sx={{ textTransform: 'capitalize' }}>
                {dayLabel}
              </Typography>
              {dayRows.length > 0 && (
                <Chip size="small" label={`${dayRows.length} cita${dayRows.length > 1 ? 's' : ''}`}
                  color={isToday ? 'primary' : 'default'} />
              )}
              <Divider sx={{ flex: 1 }} />
            </Box>

            {/* Citas del día */}
            {dayRows.length === 0 ? (
              <Typography variant="body2" color="text.disabled" sx={{ pl: 7, mb: 1 }}>
                Sin consultas programadas
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, pl: 7 }}>
                {dayRows.map(row => (
                  <Paper key={row.id} elevation={0} sx={{
                    px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 2,
                    borderLeft: '3px solid',
                    borderColor: row.estado === 'completado' ? 'success.main'
                      : row.estado === 'cancelado' ? 'error.main' : 'info.main',
                  }}>
                    {/* Hora */}
                    <Typography variant="body2" fontWeight={700} sx={{ minWidth: 50 }}>
                      {row.horaInicio?.slice(0, 5) ?? '—'}
                    </Typography>
                    {/* Paciente */}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {row.personaNombre ?? `#${row.personaId}`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {row.personalNombre ?? '—'}
                      </Typography>
                    </Box>
                    {/* Estado */}
                    <Chip
                      size="small" variant="outlined"
                      label={ESTADO_LABEL[row.estado as Estado] ?? row.estado}
                      color={ESTADO_COLOR[row.estado as Estado] ?? 'default'}
                    />
                    {/* Total */}
                    {row.total > 0 && (
                      <Typography variant="caption" fontWeight={600}>{fmt(row.total)}</Typography>
                    )}
                    {/* Acciones */}
                    <Box>
                      <Tooltip title="Ver detalle">
                        <IconButton size="small" onClick={() => onVerDetalle(row)}>
                          <VisibilityOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {row.estado === 'citado' && (
                        <>
                          <Tooltip title="Confirmar atención">
                            <IconButton size="small" color="success"
                              onClick={() => onOpenCart(row)}>
                              <CheckCircleOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Cancelar">
                            <IconButton size="small" color="error"
                              onClick={() => setConfirm({
                                title: '¿Cancelar esta consulta?',
                                description: 'La consulta quedará marcada como cancelada.',
                                confirmLabel: 'Sí, cancelar',
                                onConfirm: () => onSetEstado(row.id, 'cancelado').then(load),
                              })}>
                              <CancelOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                    </Box>
                  </Paper>
                ))}
              </Box>
            )}
          </Box>
        );
      })}

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </Box>
  );
}

// ── Form types ────────────────────────────────────────────────────────────────

interface NewForm {
  personaId: number | null;
  personalId: number | null;
  fecha: string;           // YYYY-MM-DD
  horaInicio: string;      // HH:mm
  precioServicio: number;  // honorario de la consulta
  observaciones: string;
}

interface EditForm {
  personaId: number;
  personalId: number;
  fecha: string;
  horaInicio: string;
  precioServicio: number;
  observaciones: string;
}

interface AddDetalleForm {
  insumoId: number | null;
  cantidad: number;
  precio: number;
}

const EMPTY_FORM: NewForm = {
  personaId: null,
  personalId: null,
  fecha: todayIso(),
  horaInicio: '09:00',
  precioServicio: 0,
  observaciones: '',
};

// ── Componente principal ──────────────────────────────────────────────────────

export default function Atenciones() {
  const fmt = useFmt();

  // Catálogos
  const [personas, setPersonas] = useState<PersonaRow[]>([]);
  const [personal, setPersonal] = useState<PersonalRow[]>([]);
  const [insumos, setInsumos]   = useState<InsumoRow[]>([]);

  // Vista Lista
  const [rows, setRows]             = useState<AtencionRow[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroFecha, setFiltroFecha]   = useState<string>(todayIso());

  // Vista Agenda
  const [vista, setVista]           = useState<'lista' | 'agenda'>('lista');
  const [agendaMode, setAgendaMode] = useState<'hoy' | 'semana'>('hoy');
  const [weekOffset, setWeekOffset] = useState(0);

  // Dialog Nueva cita
  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm]       = useState<NewForm>(EMPTY_FORM);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving]   = useState(false);

  // Dialog Detalle
  const [detalleOpen, setDetalleOpen] = useState(false);
  const [selected, setSelected]       = useState<AtencionRow | null>(null);
  const [detalles, setDetalles]       = useState<DetalleAtencionRow[]>([]);
  const [addForm, setAddForm]         = useState<AddDetalleForm>({ insumoId: null, cantidad: 1, precio: 0 });
  const [totalLocal, setTotalLocal]   = useState(0);

  // Edición de cita
  const [editMode, setEditMode]   = useState(false);
  const [editForm, setEditForm]   = useState<EditForm>({ personaId: 0, personalId: 0, fecha: '', horaInicio: '', precioServicio: 0, observaciones: '' });
  const [editSaving, setEditSaving] = useState(false);

  const [snack, setSnack] = useState('');

  // Cart dialog (confirmar atención con insumos)
  const [cartRow, setCartRow] = useState<AtencionRow | null>(null);

  // Confirm dialog
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  // ── Carga ───────────────────────────────────────────────────────────────────

  const loadAtenciones = useCallback(() => {
    const f: { estado?: string; fecha?: string } = {};
    if (filtroEstado !== 'todos') f.estado = filtroEstado;
    if (filtroFecha) f.fecha = filtroFecha;
    window.api.atenciones.list(f).then(setRows);
  }, [filtroEstado, filtroFecha]);

  useEffect(() => { if (vista === 'lista') loadAtenciones(); }, [vista, loadAtenciones]);

  useEffect(() => {
    window.api.personas.list().then(setPersonas);
    window.api.personal.list().then(setPersonal);
    window.api.insumos.list().then(setInsumos);
  }, []);

  // ── Nueva cita ──────────────────────────────────────────────────────────────

  const openNew = () => { setForm(EMPTY_FORM); setFormErr(''); setNewOpen(true); };

  const handleCreate = async () => {
    if (!form.personaId)  { setFormErr('Selecciona un paciente'); return; }
    if (!form.personalId) { setFormErr('Selecciona un profesional'); return; }
    setSaving(true);
    try {
      const fechaISO = `${form.fecha}T${form.horaInicio}:00`;
      await window.api.atenciones.create({
        personaId:      form.personaId,
        personalId:     form.personalId,
        fecha:          fechaISO,
        horaInicio:     form.horaInicio,
        horaFin:        null,
        precioServicio: form.precioServicio,
        total:          form.precioServicio,
        estado:         'citado',
        observaciones:  form.observaciones || null,
      });
      setSnack('Cita registrada');
      setNewOpen(false);
      loadAtenciones();
    } catch { setFormErr('Error al registrar'); }
    finally { setSaving(false); }
  };

  // ── Detalle ─────────────────────────────────────────────────────────────────

  const openDetalle = async (row: AtencionRow) => {
    setSelected({ ...row, precioServicio: row.precioServicio ?? 0 });
    setTotalLocal(row.total);
    setAddForm({ insumoId: null, cantidad: 1, precio: 0 });
    setEditMode(false);
    setEditForm({
      personaId:      row.personaId,
      personalId:     row.personalId,
      fecha:          row.fecha.slice(0, 10),
      horaInicio:     row.horaInicio?.slice(0, 5) ?? '09:00',
      precioServicio: row.precioServicio ?? 0,
      observaciones:  row.observaciones ?? '',
    });
    setDetalles(await window.api.atenciones.getDetalles(row.id));
    setDetalleOpen(true);
  };

  const handleEditSave = async () => {
    if (!selected) return;
    setEditSaving(true);
    try {
      const updated = await window.api.atenciones.update({
        id:             selected.id,
        personaId:      editForm.personaId,
        personalId:     editForm.personalId,
        fecha:          `${editForm.fecha}T${editForm.horaInicio}:00`,
        horaInicio:     editForm.horaInicio,
        precioServicio: editForm.precioServicio,
        observaciones:  editForm.observaciones || null,
      });
      const updatedRow = updated as AtencionRow;
      setSelected(updatedRow);
      setTotalLocal(updatedRow.total);
      setEditMode(false);
      setSnack('Cita actualizada');
      loadAtenciones();
    } catch { setSnack('Error al actualizar'); }
    finally { setEditSaving(false); }
  };

  const handleAddDetalle = async () => {
    if (!selected || !addForm.insumoId || addForm.cantidad < 1) return;
    const res = await window.api.atenciones.addDetalle({
      atencionId: selected.id, insumoId: addForm.insumoId,
      cantidad: addForm.cantidad, precio: addForm.precio,
    });
    setTotalLocal(res.total);
    setDetalles(await window.api.atenciones.getDetalles(selected.id));
    setAddForm({ insumoId: null, cantidad: 1, precio: 0 });
    setSnack('Insumo agregado');
    loadAtenciones();
  };

  const handleRemoveDetalle = async (detalleId: number) => {
    if (!selected) return;
    const res = await window.api.atenciones.removeDetalle(detalleId, selected.id);
    setTotalLocal(res.total);
    setDetalles(await window.api.atenciones.getDetalles(selected.id));
    setSnack('Insumo eliminado');
    loadAtenciones();
  };

  const handleSetEstado = async (id: number, estado: string) => {
    await window.api.atenciones.setEstado(id, estado);
    setSnack(`Estado: ${ESTADO_LABEL[estado as Estado] ?? estado}`);
    if (selected?.id === id) setSelected(s => s ? { ...s, estado } : s);
    loadAtenciones();
  };

  const selectedInsumo = insumos.find(i => i.id === addForm.insumoId) ?? null;
  // Insumos y precios se pueden editar en cualquier estado salvo cancelado
  const esCitado   = (e: string) => e === 'citado';
  const esEditable = (e: string) => e !== 'cancelado';

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EventNoteOutlinedIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>Consultas</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          {/* Toggle vista */}
          <ButtonGroup size="small">
            <Tooltip title="Vista lista">
              <Button
                variant={vista === 'lista' ? 'contained' : 'outlined'}
                onClick={() => setVista('lista')}
              >
                <ViewListOutlinedIcon fontSize="small" />
              </Button>
            </Tooltip>
            <Tooltip title="Vista agenda">
              <Button
                variant={vista === 'agenda' ? 'contained' : 'outlined'}
                onClick={() => setVista('agenda')}
              >
                <CalendarViewWeekOutlinedIcon fontSize="small" />
              </Button>
            </Tooltip>
          </ButtonGroup>
          {vista === 'lista' && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={openNew}>
              Nueva consulta
            </Button>
          )}
        </Box>
      </Box>

      {/* ── Vista Lista ─────────────────────────────────────────────────────── */}
      {vista === 'lista' && (
        <>
          <Paper elevation={0} sx={{ p: 2, mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup
              value={filtroEstado} exclusive size="small"
              onChange={(_, v) => v && setFiltroEstado(v)}
            >
              <ToggleButton value="todos">Todos</ToggleButton>
              {ESTADOS.map(e => (
                <ToggleButton key={e} value={e}>{ESTADO_LABEL[e]}</ToggleButton>
              ))}
            </ToggleButtonGroup>
            <TextField
              type="date" label="Fecha" value={filtroFecha}
              onChange={ev => setFiltroFecha(ev.target.value)}
              InputLabelProps={{ shrink: true }} sx={{ width: 180 }}
            />
            <Button variant="text" size="small" onClick={() => setFiltroFecha('')}>
              Ver todas las fechas
            </Button>
          </Paper>

          <Paper elevation={0}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Fecha</TableCell>
                    <TableCell>Paciente</TableCell>
                    <TableCell>Profesional</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                        No hay registros para el filtro seleccionado
                      </TableCell>
                    </TableRow>
                  )}
                  {rows.map(row => (
                    <TableRow key={row.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtFecha(row.fecha)}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{row.personaNombre ?? `#${row.personaId}`}</TableCell>
                      <TableCell>{row.personalNombre ?? `#${row.personalId}`}</TableCell>
                      <TableCell>
                        <Chip
                          label={ESTADO_LABEL[row.estado as Estado] ?? row.estado}
                          color={ESTADO_COLOR[row.estado as Estado] ?? 'default'}
                          size="small" variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{fmt(row.total)}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Ver detalles">
                          <IconButton size="small" onClick={() => openDetalle(row)}>
                            <VisibilityOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {esCitado(row.estado ?? '') && (
                          <>
                            <Tooltip title="Confirmar atención">
                              <IconButton size="small" color="success"
                                onClick={() => setCartRow(row)}>
                                <CheckCircleOutlineIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Cancelar">
                              <IconButton size="small" color="error"
                                onClick={() => setConfirm({
                                  title: '¿Cancelar esta consulta?',
                                  description: 'La consulta quedará marcada como cancelada.',
                                  confirmLabel: 'Sí, cancelar',
                                  onConfirm: () => handleSetEstado(row.id, 'cancelado'),
                                })}>
                                <CancelOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}

      {/* ── Vista Agenda ─────────────────────────────────────────────────────── */}
      {vista === 'agenda' && (
        <AgendaView
          agendaMode={agendaMode}
          setAgendaMode={setAgendaMode}
          weekOffset={weekOffset}
          setWeekOffset={setWeekOffset}
          onNewCita={openNew}
          onVerDetalle={openDetalle}
          onSetEstado={handleSetEstado}
          onOpenCart={setCartRow}
        />
      )}

      {/* ── Dialog Nueva Cita ─────────────────────────────────────────────── */}
      <Dialog open={newOpen} onClose={() => setNewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Nueva consulta</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <Autocomplete
            options={personas}
            getOptionLabel={p => `${p.nombre}${p.telefono ? ` — ${p.telefono}` : ''}`}
            onChange={(_, val) => setForm(f => ({ ...f, personaId: val?.id ?? null }))}
            renderInput={params => <TextField {...params} label="Paciente *" />}
          />
          <Autocomplete
            options={personal}
            getOptionLabel={p => `${p.nombre}${p.especialidad ? ` (${p.especialidad})` : ''}`}
            onChange={(_, val) => setForm(f => ({ ...f, personalId: val?.id ?? null }))}
            renderInput={params => <TextField {...params} label="Profesional *" />}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField
              label="Fecha" type="date" value={form.fecha}
              onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
              InputLabelProps={{ shrink: true }} fullWidth
            />
            <TextField
              select label="Horario" value={form.horaInicio}
              onChange={e => setForm(f => ({ ...f, horaInicio: e.target.value }))}
              fullWidth
            >
              {TIME_SLOTS.map(t => (
                <MenuItem key={t} value={t}>{t}</MenuItem>
              ))}
            </TextField>
          </Box>
          <TextField
            label="Precio del servicio / Honorario"
            type="number" value={form.precioServicio}
            onChange={e => setForm(f => ({ ...f, precioServicio: Number(e.target.value) }))}
            inputProps={{ min: 0, step: 0.5 }}
            helperText="Tarifa base de la consulta (opcional)"
            fullWidth
          />
          <TextField
            label="Observaciones" value={form.observaciones}
            onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}
            multiline rows={2} fullWidth
          />
          {formErr && <Alert severity="error" variant="outlined">{formErr}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setNewOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>
            {saving ? 'Guardando…' : 'Registrar consulta'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Dialog Detalle ────────────────────────────────────────────────── */}
      <Dialog open={detalleOpen} onClose={() => setDetalleOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Consulta #{selected?.id}</span>
            <Chip
              label={ESTADO_LABEL[selected?.estado as Estado] ?? selected?.estado ?? ''}
              color={ESTADO_COLOR[selected?.estado as Estado] ?? 'default'}
              size="small"
            />
          </Box>
        </DialogTitle>

        <DialogContent>
          {/* ─ Info / Edit de la cita ─ */}
          {!editMode ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2, mb: 2 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">Paciente</Typography>
                <Typography fontWeight={600}>{selected?.personaNombre ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Profesional</Typography>
                <Typography fontWeight={600}>{selected?.personalNombre ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Fecha y hora</Typography>
                <Typography fontWeight={600}>{selected ? fmtFecha(selected.fecha) : '—'}</Typography>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2 }}>
              <Autocomplete
                options={personas}
                getOptionLabel={p => `${p.nombre}${p.telefono ? ` — ${p.telefono}` : ''}`}
                value={personas.find(p => p.id === editForm.personaId) ?? null}
                onChange={(_, val) => val && setEditForm(f => ({ ...f, personaId: val.id }))}
                renderInput={params => <TextField {...params} label="Paciente" size="small" />}
              />
              <Autocomplete
                options={personal}
                getOptionLabel={p => `${p.nombre}${p.especialidad ? ` (${p.especialidad})` : ''}`}
                value={personal.find(p => p.id === editForm.personalId) ?? null}
                onChange={(_, val) => val && setEditForm(f => ({ ...f, personalId: val.id }))}
                renderInput={params => <TextField {...params} label="Profesional" size="small" />}
              />
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <TextField
                  label="Fecha" type="date" size="small" value={editForm.fecha}
                  onChange={e => setEditForm(f => ({ ...f, fecha: e.target.value }))}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  select label="Horario" size="small" value={editForm.horaInicio}
                  onChange={e => setEditForm(f => ({ ...f, horaInicio: e.target.value }))}
                >
                  {TIME_SLOTS.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </TextField>
              </Box>
              <TextField
                label="Precio del servicio / Honorario"
                type="number" size="small"
                value={editForm.precioServicio}
                onChange={e => setEditForm(f => ({ ...f, precioServicio: Number(e.target.value) }))}
                inputProps={{ min: 0, step: 0.5 }}
                helperText="Tarifa de la consulta (sin insumos)"
              />
              <TextField
                label="Observaciones" size="small" multiline rows={2}
                value={editForm.observaciones}
                onChange={e => setEditForm(f => ({ ...f, observaciones: e.target.value }))}
              />
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" variant="contained" onClick={handleEditSave} disabled={editSaving}>
                  {editSaving ? 'Guardando…' : 'Guardar cambios'}
                </Button>
                <Button size="small" onClick={() => setEditMode(false)}>Cancelar</Button>
              </Box>
            </Box>
          )}

          {selected && esEditable(selected.estado ?? '') && !editMode && (
            <>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {esCitado(selected.estado ?? '') && (
                  <>
                    <Button size="small" variant="contained" color="success"
                      startIcon={<CheckCircleOutlineIcon />}
                      onClick={() => { setDetalleOpen(false); setCartRow(selected); }}>
                      Confirmar atención
                    </Button>
                    <Button size="small" variant="outlined" color="error"
                      startIcon={<CancelOutlinedIcon />}
                      onClick={() => setConfirm({
                        title: '¿Cancelar esta consulta?',
                        description: 'La consulta quedará marcada como cancelada.',
                        confirmLabel: 'Sí, cancelar',
                        onConfirm: () => handleSetEstado(selected.id, 'cancelado'),
                      })}>
                      Cancelar consulta
                    </Button>
                  </>
                )}
                <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />}
                  onClick={() => setEditMode(true)} sx={{ ml: 'auto' }}>
                  Editar cita
                </Button>
              </Box>
            </>
          )}

          <Divider sx={{ mb: 2 }} />
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Insumos utilizados</Typography>
          <TableContainer component={Paper} elevation={0} sx={{ mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Insumo</TableCell>
                  <TableCell align="right">Cantidad</TableCell>
                  <TableCell align="right">Precio unit.</TableCell>
                  <TableCell align="right">Subtotal</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {detalles.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      Sin insumos agregados
                    </TableCell>
                  </TableRow>
                )}
                {detalles.map(d => (
                  <TableRow key={d.id}>
                    <TableCell>{d.insumoNombre}</TableCell>
                    <TableCell align="right">{d.cantidad}</TableCell>
                    <TableCell align="right">{fmt(d.precio)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {fmt(d.subtotal ?? d.cantidad * d.precio)}
                    </TableCell>
                    <TableCell align="right">
                      {selected && esEditable(selected.estado ?? '') && (
                        <Tooltip title="Eliminar">
                          <IconButton size="small" color="error"
                            onClick={() => handleRemoveDetalle(d.id)}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {/* Precio del servicio (honorario) */}
                {(selected?.precioServicio ?? 0) > 0 && (
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell colSpan={3} sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                      Precio del servicio / Honorario
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {fmt(selected?.precioServicio ?? 0)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                )}
                <TableRow>
                  <TableCell colSpan={3} align="right" sx={{ fontWeight: 700, borderTop: '2px solid' }}>
                    Total
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: '1.1rem', color: 'primary.main', borderTop: '2px solid' }}>
                    {fmt(totalLocal)}
                  </TableCell>
                  <TableCell sx={{ borderTop: '2px solid' }} />
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>

          {selected && esEditable(selected.estado ?? '') && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Agregar insumo</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: 1.5, alignItems: 'flex-start' }}>
                <Autocomplete
                  options={insumos} value={selectedInsumo}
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
                  onChange={(_, val) => setAddForm(p => ({ ...p, insumoId: val?.id ?? null, precio: val?.precioVenta ?? 0 }))}
                  renderInput={params => <TextField {...params} label="Insumo" />}
                />
                <TextField label="Cantidad" type="number" value={addForm.cantidad}
                  onChange={e => setAddForm(p => ({ ...p, cantidad: Number(e.target.value) }))}
                  inputProps={{ min: 1 }}
                />
                <TextField label="Precio unit." type="number" value={addForm.precio}
                  onChange={e => setAddForm(p => ({ ...p, precio: Number(e.target.value) }))}
                  inputProps={{ min: 0 }}
                />
                <Button variant="contained" onClick={handleAddDetalle}
                  disabled={!addForm.insumoId} sx={{ height: 40, mt: 0.4 }}>
                  Agregar
                </Button>
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDetalleOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')} message={snack} />
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {/* ── Cart Dialog ───────────────────────────────────────────────────── */}
      {cartRow && (
        <CartDialog
          open={!!cartRow}
          atencion={cartRow}
          onClose={() => setCartRow(null)}
          onConfirmed={(updated) => {
            setCartRow(null);
            setSnack(`Consulta confirmada — ${updated.personaNombre ?? ''}`);
            loadAtenciones();
          }}
        />
      )}
    </Box>
  );
}
