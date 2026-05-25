import { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, ButtonGroup, CircularProgress, Divider, Paper,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import InventoryOutlinedIcon from '@mui/icons-material/InventoryOutlined';
import { useFmt } from '@/renderer/store/currency';

type Resumen = Awaited<ReturnType<typeof window.api.reportes.resumen>>;

const PERIODOS = [
  { label: 'Hoy',     dias: 0 },
  { label: 'Semana',  dias: 6 },
  { label: 'Mes',     dias: 29 },
  { label: '3 meses', dias: 89 },
];

function isoDate(d: Date) { return d.toISOString().slice(0, 10); }

function offsetDate(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return isoDate(d);
}

function Kpi({ label, value, color = 'text.primary' }: { label: string; value: string; color?: string }) {
  return (
    <Paper elevation={0} sx={{ p: 2.5, flex: 1, minWidth: 140 }}>
      <Typography variant="h5" fontWeight={700} color={color}>{value}</Typography>
      <Typography variant="body2" color="text.secondary" mt={0.5}>{label}</Typography>
    </Paper>
  );
}

function Section({ title, icon }: { title: string; icon: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 3, mb: 1.5 }}>
      {icon}
      <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>
      <Divider sx={{ flex: 1 }} />
    </Box>
  );
}

export default function Reportes() {
  const today = isoDate(new Date());
  const [desde, setDesde] = useState(offsetDate(29));
  const [hasta, setHasta] = useState(today);
  const [data, setData] = useState<Resumen | null>(null);
  const [loading, setLoading] = useState(false);
  const [periodoActivo, setPeriodoActivo] = useState(2);
  const fmt = useFmt();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await window.api.reportes.resumen(desde, hasta));
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  useEffect(() => { load(); }, [load]);

  function aplicarPeriodo(idx: number) {
    setPeriodoActivo(idx);
    setDesde(offsetDate(PERIODOS[idx].dias));
    setHasta(today);
  }

  const estadoLabel: Record<string, string> = {
    citado: 'Programado', completado: 'Atendido', cancelado: 'Cancelado',
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <AssessmentOutlinedIcon color="primary" />
        <Typography variant="h5" fontWeight={700}>Reportes</Typography>
      </Box>

      {/* Filtro de período */}
      <Paper elevation={0} sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <ButtonGroup size="small">
          {PERIODOS.map((p, i) => (
            <Button
              key={p.label}
              variant={periodoActivo === i ? 'contained' : 'outlined'}
              onClick={() => aplicarPeriodo(i)}
            >
              {p.label}
            </Button>
          ))}
        </ButtonGroup>

        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <TextField
            type="date" size="small" label="Desde" InputLabelProps={{ shrink: true }}
            value={desde} sx={{ width: 160 }}
            onChange={e => { setDesde(e.target.value); setPeriodoActivo(-1); }}
          />
          <TextField
            type="date" size="small" label="Hasta" InputLabelProps={{ shrink: true }}
            value={hasta} sx={{ width: 160 }}
            onChange={e => { setHasta(e.target.value); setPeriodoActivo(-1); }}
          />
          <Button size="small" variant="contained" onClick={load}>Aplicar</Button>
        </Box>
      </Paper>

      {loading ? (
        <Box sx={{ textAlign: 'center', py: 8 }}><CircularProgress /></Box>
      ) : !data ? null : (
        <>
          {/* KPIs */}
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Kpi label="Consultas realizadas"   value={String(data.totalConsultas)}  color="primary.main" />
            <Kpi label="Ventas completadas"     value={String(data.totalVentas)}     color="secondary.main" />
            <Kpi label="Ingresos por consultas" value={fmt(data.ingresoConsultas)} />
            <Kpi label="Ingresos por ventas"    value={fmt(data.ingresoVentas)} />
            <Kpi label="Total ingresos"         value={fmt(data.totalIngresos)}      color="success.main" />
          </Box>

          {/* Consultas por estado */}
          <Section title="Consultas por estado" icon={<AssessmentOutlinedIcon fontSize="small" color="primary" />} />
          <Paper elevation={0}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Cantidad</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.consultasPorEstado.length === 0
                    ? <TableRow><TableCell colSpan={2} align="center" sx={{ py: 3, color: 'text.secondary' }}>Sin datos</TableCell></TableRow>
                    : data.consultasPorEstado.map(r => (
                      <TableRow key={r.estado} hover>
                        <TableCell>{estadoLabel[r.estado] ?? r.estado}</TableCell>
                        <TableCell align="right">{r.cantidad}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          {/* Rendimiento por profesional */}
          <Section title="Rendimiento por profesional" icon={<TrendingUpIcon fontSize="small" color="primary" />} />
          <Paper elevation={0}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Profesional</TableCell>
                    <TableCell align="right">Consultas</TableCell>
                    <TableCell align="right">Total generado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.consultasPorProfesional.length === 0
                    ? <TableRow><TableCell colSpan={3} align="center" sx={{ py: 3, color: 'text.secondary' }}>Sin datos</TableCell></TableRow>
                    : data.consultasPorProfesional.map(r => (
                      <TableRow key={r.nombre} hover>
                        <TableCell sx={{ fontWeight: 500 }}>{r.nombre}</TableCell>
                        <TableCell align="right">{r.consultas}</TableCell>
                        <TableCell align="right">{fmt(r.total)}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          {/* Ventas por método de pago */}
          <Section title="Ventas por método de pago" icon={<TrendingUpIcon fontSize="small" color="secondary" />} />
          <Paper elevation={0}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Método</TableCell>
                    <TableCell align="right">Transacciones</TableCell>
                    <TableCell align="right">Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.ventasPorMetodo.length === 0
                    ? <TableRow><TableCell colSpan={3} align="center" sx={{ py: 3, color: 'text.secondary' }}>Sin datos</TableCell></TableRow>
                    : data.ventasPorMetodo.map(r => (
                      <TableRow key={r.metodo} hover>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{r.metodo}</TableCell>
                        <TableCell align="right">{r.cantidad}</TableCell>
                        <TableCell align="right">{fmt(r.total)}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          {/* Insumos + pacientes frecuentes en columnas */}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <Box>
              <Section title="Insumos más utilizados" icon={<InventoryOutlinedIcon fontSize="small" color="primary" />} />
              <Paper elevation={0}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Insumo</TableCell>
                        <TableCell align="right">Unidades</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.insumosMasUsados.length === 0
                        ? <TableRow><TableCell colSpan={2} align="center" sx={{ py: 3, color: 'text.secondary' }}>Sin datos</TableCell></TableRow>
                        : data.insumosMasUsados.map(r => (
                          <TableRow key={r.nombre} hover>
                            <TableCell>{r.nombre}</TableCell>
                            <TableCell align="right">{r.cantidad}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Box>

            <Box>
              <Section title="Pacientes más frecuentes" icon={<PeopleOutlinedIcon fontSize="small" color="primary" />} />
              <Paper elevation={0}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Paciente</TableCell>
                        <TableCell align="right">Visitas</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.pacientesFrecuentes.length === 0
                        ? <TableRow><TableCell colSpan={2} align="center" sx={{ py: 3, color: 'text.secondary' }}>Sin datos</TableCell></TableRow>
                        : data.pacientesFrecuentes.map(r => (
                          <TableRow key={r.nombre} hover>
                            <TableCell sx={{ fontWeight: 500 }}>{r.nombre}</TableCell>
                            <TableCell align="right">{r.visitas}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
}
