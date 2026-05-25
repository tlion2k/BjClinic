import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Typography,
} from '@mui/material';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import type { HistorialRow, AgendaRow } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';

export type SearchCat = 'personas' | 'personal' | 'insumos';

export interface SearchOption {
  id: number;
  label: string;
  sublabel: string;
  route: string;
  extra: Record<string, unknown>;
}

const ESTADO_COLOR: Record<string, 'info' | 'success' | 'error' | 'default'> = {
  citado: 'info', completado: 'success', cancelado: 'error',
};
const ESTADO_LABEL: Record<string, string> = {
  citado: 'Programado', completado: 'Atendido', cancelado: 'Cancelado',
};

function fmtHora(iso: string | null) {
  if (!iso) return '—';
  const t = iso.includes('T') ? iso.split('T')[1]?.slice(0, 5) : iso.slice(0, 5);
  return t ?? '—';
}
function fmtFecha(iso: string) {
  return new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}
function calcEdad(fechaNacimiento: string): string {
  const hoy = new Date();
  const nac = new Date(fechaNacimiento + 'T12:00');
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return `${edad} años`;
}

// ── Vista Paciente ────────────────────────────────────────────────────────────

function VistaPersona({ option }: { option: SearchOption }) {
  const [historial, setHistorial] = useState<HistorialRow[] | null>(null);
  const fmt = useFmt();
  const ex = option.extra;

  useEffect(() => {
    window.api.personas.historial(option.id).then(setHistorial);
  }, [option.id]);

  return (
    <>
      {/* Datos de contacto */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        {!!ex.rut && (
          <Chip size="small" label={`🪪 ${String(ex.rut)}`} variant="outlined" sx={{ fontFamily: 'monospace' }} />
        )}
        {!!ex.fechaNacimiento && (
          <Chip size="small" label={`🎂 ${calcEdad(String(ex.fechaNacimiento))}`} variant="outlined" />
        )}
        {!!ex.telefono    && <Chip size="small" label={`📞 ${String(ex.telefono)}`}  variant="outlined" />}
        {!!ex.correo      && <Chip size="small" label={`✉ ${String(ex.correo)}`}     variant="outlined" />}
        {!!ex.direccion   && (
          <Typography variant="caption" color="text.secondary" sx={{ width: '100%' }}>
            📍 {String(ex.direccion)}
          </Typography>
        )}
        {!!ex.observaciones && (
          <Typography variant="caption" color="text.secondary" sx={{ width: '100%' }}>
            📋 {String(ex.observaciones)}
          </Typography>
        )}
      </Box>

      <Divider sx={{ mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">Historial de consultas</Typography>
      </Divider>

      {historial === null ? (
        <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={24} /></Box>
      ) : historial.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1, textAlign: 'center' }}>
          Sin consultas registradas
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {historial.slice(0, 5).map(h => (
            <Box key={h.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, borderRadius: 1, bgcolor: 'action.hover' }}>
              <Typography variant="caption" sx={{ minWidth: 80 }}>{fmtFecha(h.fecha)}</Typography>
              <Typography variant="caption" sx={{ flex: 1, color: 'text.secondary' }}>{h.personalNombre}</Typography>
              <Chip size="small" label={ESTADO_LABEL[h.estado] ?? h.estado} color={ESTADO_COLOR[h.estado] ?? 'default'} />
              <Typography variant="caption" fontWeight={600}>{fmt(h.total)}</Typography>
            </Box>
          ))}
          {historial.length > 5 && (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              +{historial.length - 5} consulta(s) más
            </Typography>
          )}
        </Box>
      )}
    </>
  );
}

// ── Vista Profesional ─────────────────────────────────────────────────────────

function VistaPersonal({ option }: { option: SearchOption }) {
  const [agenda, setAgenda] = useState<AgendaRow[] | null>(null);
  const fmt = useFmt();
  const ex = option.extra;
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    window.api.personal.agenda(option.id, today).then(setAgenda);
  }, [option.id, today]);

  const estadoColor: Record<string, string> = {
    disponible: 'success.main', 'en consulta': 'warning.main', 'no disponible': 'error.main', ausente: 'text.disabled',
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        {!!ex.especialidad && <Chip size="small" label={String(ex.especialidad)} variant="outlined" />}
        {!!ex.estado && (
          <Chip size="small" label={String(ex.estado)}
            sx={{ textTransform: 'capitalize', borderColor: estadoColor[String(ex.estado)], color: estadoColor[String(ex.estado)] }}
            variant="outlined"
          />
        )}
        {ex.comision != null && (
          <Chip size="small" label={`Comisión: ${Number(ex.comision)}%`} variant="outlined" />
        )}
      </Box>

      <Divider sx={{ mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          Agenda de hoy — {new Date().toLocaleDateString('es-CL', { weekday: 'long', day: '2-digit', month: 'short' })}
        </Typography>
      </Divider>

      {agenda === null ? (
        <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={24} /></Box>
      ) : agenda.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1, textAlign: 'center' }}>
          Sin consultas programadas para hoy
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {agenda.map(a => (
            <Box key={a.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, borderRadius: 1, bgcolor: 'action.hover' }}>
              <Typography variant="caption" sx={{ minWidth: 90, fontWeight: 600 }}>
                {fmtHora(a.horaInicio)} – {fmtHora(a.horaFin)}
              </Typography>
              <Typography variant="caption" sx={{ flex: 1 }}>{a.personaNombre}</Typography>
              <Chip size="small" label={ESTADO_LABEL[a.estado] ?? a.estado} color={ESTADO_COLOR[a.estado] ?? 'default'} />
              <Typography variant="caption" fontWeight={600}>{fmt(a.total)}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </>
  );
}

// ── Vista Insumo ──────────────────────────────────────────────────────────────

function VistaInsumo({ option }: { option: SearchOption }) {
  const fmt = useFmt();
  const ex = option.extra;
  const stock = ex.stock as number;
  const stockColor = stock === 0 ? 'error' : stock <= 5 ? 'warning' : 'success';

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {!!ex.codigo    && <Chip size="small" label={`Cód: ${String(ex.codigo)}`} variant="outlined" />}
      {!!ex.categoria && <Chip size="small" label={String(ex.categoria)}        variant="outlined" />}
      <Chip size="small" label={`Stock: ${stock} u.`} color={stockColor} />
      {ex.precioCompra != null && (
        <Chip size="small" label={`Compra: ${fmt(Number(ex.precioCompra))}`} variant="outlined" />
      )}
      {ex.precioVenta != null && (
        <Chip size="small" label={`Venta: ${fmt(Number(ex.precioVenta))}`}   variant="outlined" />
      )}
    </Box>
  );
}

// ── SearchPopup ───────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  cat: SearchCat;
  option: SearchOption;
}

const CAT_ICON: Record<SearchCat, React.ReactNode> = {
  personas: <PeopleOutlinedIcon fontSize="small" color="primary" />,
  personal: <BadgeOutlinedIcon  fontSize="small" color="primary" />,
  insumos:  <Inventory2OutlinedIcon fontSize="small" color="primary" />,
};

export default function SearchPopup({ open, onClose, cat, option }: Props) {
  const navigate = useNavigate();

  const go = (to: string) => { onClose(); navigate(to); };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
        {CAT_ICON[cat]}
        <Box>
          <Typography fontWeight={700}>{option.label}</Typography>
          <Typography variant="caption" color="text.secondary">{option.sublabel}</Typography>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ pt: 1.5 }}>
        {cat === 'personas' && <VistaPersona option={option} />}
        {cat === 'personal' && <VistaPersonal option={option} />}
        {cat === 'insumos'  && <VistaInsumo  option={option} />}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5, gap: 1, justifyContent: 'space-between' }}>
        <Button size="small" onClick={onClose} color="inherit">Cerrar</Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {cat === 'personas' && (
            <>
              <Button size="small" variant="outlined" startIcon={<EventNoteOutlinedIcon />}
                onClick={() => go('/atenciones')}>
                Nueva consulta
              </Button>
              <Button size="small" variant="contained" startIcon={<PeopleOutlinedIcon />}
                onClick={() => go('/personas')}>
                Ver en Pacientes
              </Button>
            </>
          )}
          {cat === 'personal' && (
            <>
              <Button size="small" variant="outlined" onClick={() => go('/asistencia')}>
                Ver asistencia
              </Button>
              <Button size="small" variant="contained" startIcon={<BadgeOutlinedIcon />}
                onClick={() => go('/personal')}>
                Ver en Profesionales
              </Button>
            </>
          )}
          {cat === 'insumos' && (
            <Button size="small" variant="contained" startIcon={<Inventory2OutlinedIcon />}
              onClick={() => go('/insumos')}>
              Ver en Insumos
            </Button>
          )}
        </Box>
      </DialogActions>
    </Dialog>
  );
}
