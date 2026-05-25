import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Chip, CircularProgress, Divider, MenuItem, Paper, TextField, Typography,
} from '@mui/material';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import type { AtencionRow, DashboardStats } from '@/renderer/electron';
import { useFmt } from '@/renderer/store/currency';

// ── Tarjeta de estadística ────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  color: string;
  alert?: boolean;
}

function StatCard({ label, value, sub, icon, color, alert }: StatCardProps) {
  return (
    <Paper elevation={0} sx={{ p: 3, flex: 1, display: 'flex', alignItems: 'center', gap: 2.5 }}>
      <Box sx={{
        p: 1.5, borderRadius: 2, bgcolor: `${color}22`, color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {icon}
      </Box>
      <Box sx={{ flex: 1 }}>
        <Typography variant="h3" fontWeight={800}
          color={alert && Number(value) > 0 ? 'error.main' : 'text.primary'}>
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary" fontWeight={500}>{label}</Typography>
        {sub && <Typography variant="caption" color="text.disabled">{sub}</Typography>}
      </Box>
      {alert && Number(value) > 0 && (
        <Chip icon={<WarningAmberIcon />} label="Revisar" color="error" size="small" />
      )}
    </Paper>
  );
}

// ── Agenda del día ────────────────────────────────────────────────────────────

const ESTADO_COLOR: Record<string, 'info' | 'success' | 'error'> = {
  citado: 'info', completado: 'success', cancelado: 'error',
};
const ESTADO_LABEL: Record<string, string> = {
  citado: 'Programado', completado: 'Atendido', cancelado: 'Cancelado',
};

function AgendaHoy({ rows }: { rows: AtencionRow[] }) {
  const navigate = useNavigate();
  const fmt = useFmt();
  const [filterPersonalId, setFilterPersonalId] = useState<number | ''>('');

  // Profesionales únicos presentes en la agenda de hoy
  const profesionales = useMemo(() => {
    const seen = new Set<number>();
    const result: { id: number; nombre: string }[] = [];
    rows.forEach(r => {
      if (r.personalId && !seen.has(r.personalId) && r.personalNombre) {
        seen.add(r.personalId);
        result.push({ id: r.personalId, nombre: r.personalNombre });
      }
    });
    return result.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [rows]);

  const sorted = [...rows]
    .filter(r => filterPersonalId === '' || r.personalId === filterPersonalId)
    .sort((a, b) => (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''));

  return (
    <Paper elevation={0} sx={{ p: 3, mt: 3 }}>
      {/* Encabezado */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EventNoteOutlinedIcon color="primary" fontSize="small" />
          <Typography variant="subtitle1" fontWeight={700}>Agenda de hoy</Typography>
          {rows.length > 0 && (
            <Chip
              size="small"
              label={`${sorted.length}${filterPersonalId !== '' ? `/${rows.length}` : ''} cita${sorted.length !== 1 ? 's' : ''}`}
              color="primary"
            />
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, ml: 'auto' }}>
          {profesionales.length > 1 && (
            <TextField
              select size="small" label="Profesional"
              value={filterPersonalId}
              onChange={e => setFilterPersonalId(e.target.value === '' ? '' : Number(e.target.value))}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Todos</MenuItem>
              {profesionales.map(p => (
                <MenuItem key={p.id} value={p.id}>{p.nombre}</MenuItem>
              ))}
            </TextField>
          )}
          <Button
            size="small" endIcon={<ArrowForwardIcon />}
            onClick={() => navigate('/atenciones')}
          >
            Ver todo
          </Button>
        </Box>
      </Box>

      <Divider sx={{ mb: 2 }} />

      {sorted.length === 0 ? (
        <Box sx={{ py: 4, textAlign: 'center' }}>
          <Typography color="text.disabled">Sin consultas programadas para hoy</Typography>
          <Button
            variant="outlined" size="small" sx={{ mt: 2 }}
            onClick={() => navigate('/atenciones')}
          >
            Agendar consulta
          </Button>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {sorted.map(row => (
            <Box
              key={row.id}
              sx={{
                display: 'flex', alignItems: 'center', gap: 2,
                px: 2, py: 1.25, borderRadius: 2,
                borderLeft: '3px solid',
                borderColor:
                  row.estado === 'completado' ? 'success.main'
                  : row.estado === 'cancelado' ? 'error.main'
                  : 'info.main',
                bgcolor: 'action.hover',
              }}
            >
              {/* Hora */}
              <Typography variant="body2" fontWeight={700} sx={{ minWidth: 50, color: 'text.secondary' }}>
                {row.horaInicio?.slice(0, 5) ?? '—'}
              </Typography>

              {/* Paciente */}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600} noWrap>
                  {row.personaNombre ?? `Paciente #${row.personaId}`}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {row.personalNombre ?? '—'}
                </Typography>
              </Box>

              {/* Estado */}
              <Chip
                size="small"
                label={ESTADO_LABEL[row.estado ?? ''] ?? row.estado}
                color={ESTADO_COLOR[row.estado ?? ''] ?? 'default'}
                variant="outlined"
              />

              {/* Total (si ya tiene insumos) */}
              {row.total > 0 && (
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  {fmt(row.total)}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [stats, setStats]     = useState<DashboardStats | null>(null);
  const [agenda, setAgenda]   = useState<AtencionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const fmt = useFmt();

  useEffect(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    Promise.all([
      window.api.dashboard.stats(),
      window.api.atenciones.list({ fecha: todayStr }),
    ]).then(([s, a]) => {
      setStats(s);
      setAgenda(a);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  const today = new Date().toLocaleDateString('es-CL', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <Box>
      {/* Título */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" fontWeight={800}>Dashboard</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ textTransform: 'capitalize', mt: 0.5 }}>
          {today}
        </Typography>
      </Box>

      {/* KPIs */}
      <Box sx={{ display: 'flex', gap: 2 }}>
        {/* Ingresos del día — tarjeta principal */}
        <StatCard
          label="Ingresos del día"
          value={fmt(stats?.ingresosHoy ?? 0)}
          sub={`Consultas ${fmt(stats ? stats.ingresosHoy - stats.ventasHoy : 0)}  ·  Ventas ${fmt(stats?.ventasHoy ?? 0)}`}
          icon={<AttachMoneyIcon />}
          color="#22C55E"
        />
        <StatCard
          label="Consultas hoy"
          value={stats?.atencionesHoy ?? 0}
          sub="citas registradas"
          icon={<EventNoteOutlinedIcon />}
          color="#3B82F6"
        />
        <StatCard
          label="Stock crítico"
          value={stats?.stockCritico ?? 0}
          sub="insumos con stock ≤ 5"
          icon={<WarningAmberIcon />}
          color="#EF4444"
          alert
        />
      </Box>

      {/* Agenda del día */}
      <AgendaHoy rows={agenda} />
    </Box>
  );
}
