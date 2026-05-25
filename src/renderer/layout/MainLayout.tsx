import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/renderer/store/auth';
import { useThemeStore } from '@/renderer/store/theme';
import { useCurrencyStore } from '@/renderer/store/currency';
import {
  AppBar, Box, Chip, CssBaseline, Divider, Drawer, IconButton,
  List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Tooltip, Typography,
} from '@mui/material';
import ConfirmDialog, { type ConfirmState } from '@/renderer/components/ConfirmDialog';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import ShoppingBasketOutlinedIcon from '@mui/icons-material/ShoppingBasketOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import MinimizeIcon from '@mui/icons-material/Remove';
import CloseIcon from '@mui/icons-material/Close';

const DRAWER_WIDTH = 220;

// ── Grupos de navegación ──────────────────────────────────────────────────────

interface NavItem  { to: string; label: string; Icon: React.ElementType }
interface NavGroup { label?: string; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  {
    // Dashboard siempre primero, sin etiqueta de grupo
    items: [
      { to: '/dashboard', label: 'Dashboard', Icon: DashboardOutlinedIcon },
    ],
  },
  {
    label: 'OPERACIÓN',
    items: [
      { to: '/atenciones', label: 'Consultas',     Icon: EventNoteOutlinedIcon },
      { to: '/personas',   label: 'Pacientes',     Icon: PeopleOutlinedIcon },
      { to: '/ventas',     label: 'Ventas',        Icon: ShoppingBasketOutlinedIcon },
    ],
  },
  {
    label: 'GESTIÓN',
    items: [
      { to: '/personal',   label: 'Profesionales', Icon: BadgeOutlinedIcon },
      { to: '/insumos',    label: 'Insumos',       Icon: Inventory2OutlinedIcon },
      { to: '/asistencia', label: 'Asistencia',    Icon: EventAvailableOutlinedIcon },
    ],
  },
  {
    label: 'ANÁLISIS',
    items: [
      { to: '/reportes',   label: 'Reportes',      Icon: AssessmentOutlinedIcon },
    ],
  },
  {
    // Ajustes al fondo sin etiqueta
    items: [
      { to: '/ajustes',    label: 'Ajustes',       Icon: SettingsOutlinedIcon },
    ],
  },
];

// ── Layout principal ──────────────────────────────────────────────────────────

export default function MainLayout() {
  const logout = useAuthStore((s) => s.logout);
  const user   = useAuthStore((s) => s.user);
  const { mode, toggle } = useThemeStore();
  const hydrateCurrency  = useCurrencyStore((s) => s.hydrate);
  const navigate  = useNavigate();
  const { pathname } = useLocation();

  const [confirmClose, setConfirmClose] = useState<ConfirmState | null>(null);

  useEffect(() => {
    window.api.ajustes.get().then(data => {
      if (data['moneda_codigo']) hydrateCurrency(data['moneda_codigo']);
    });
  }, []);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />

      {/* ── AppBar ──────────────────────────────────────────────────────────── */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Toolbar sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
          {/* Logo */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <img src="/logo_clinic_png.png" alt="BJ Clinic" style={{ height: 36, borderRadius: 6 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.5px' }}>
              BJ CLINIC
            </Typography>
          </Box>

          {/* Controles de usuario */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {user && (
              <Chip
                label={user.rol}
                size="small"
                color={user.rol === 'ADMINISTRADOR' ? 'primary' : 'secondary'}
                variant="outlined"
              />
            )}
            <Typography variant="body2" sx={{
              color: 'text.secondary',
              display: { xs: 'none', md: 'block' },
              maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {user?.correo}
            </Typography>
            <Tooltip title={mode === 'dark' ? 'Modo claro' : 'Modo oscuro'}>
              <IconButton onClick={toggle} size="small">
                {mode === 'dark'
                  ? <LightModeOutlinedIcon fontSize="small" />
                  : <DarkModeOutlinedIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Cerrar sesión">
              <IconButton onClick={handleLogout} size="small" color="error">
                <LogoutOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <Box sx={{ width: '1px', height: 24, bgcolor: 'divider', mx: 0.5 }} />

            <Tooltip title="Minimizar">
              <IconButton size="small" onClick={() => window.api.window.minimize()} sx={{ borderRadius: 1 }}>
                <MinimizeIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Cerrar">
              <IconButton
                size="small"
                onClick={() => setConfirmClose({
                  title: '¿Cerrar la aplicación?',
                  description: 'Asegúrate de haber guardado todos los cambios antes de salir.',
                  confirmLabel: 'Cerrar',
                  confirmColor: 'warning',
                  onConfirm: () => window.api.window.close(),
                })}
                sx={{ borderRadius: 1, '&:hover': { bgcolor: 'error.main', color: '#fff' } }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>

      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: DRAWER_WIDTH,
            boxSizing: 'border-box',
            bgcolor: 'background.default',
            borderRight: '1px solid',
            borderColor: 'divider',
            mt: '64px',
            display: 'flex',
            flexDirection: 'column',
          },
        }}
      >
        <Box sx={{ p: 1.5, pt: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {NAV_GROUPS.map((group, gi) => (
            <Box key={gi}>
              {/* Separador + etiqueta de grupo */}
              {gi > 0 && (
                <Box sx={{ pt: 1, pb: 0.5, px: 1 }}>
                  {group.label && (
                    <Typography
                      variant="caption"
                      sx={{ color: 'text.disabled', fontWeight: 700, letterSpacing: '0.08em', fontSize: 10 }}
                    >
                      {group.label}
                    </Typography>
                  )}
                  {!group.label && <Divider />}
                </Box>
              )}

              <List dense disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                {group.items.map(({ to, label, Icon }) => {
                  const active = pathname === to;
                  return (
                    <ListItemButton
                      key={to}
                      component={Link}
                      to={to}
                      selected={active}
                      sx={{
                        borderRadius: 2,
                        '&.Mui-selected': {
                          bgcolor: 'primary.main',
                          color: '#000',
                          '& .MuiListItemIcon-root': { color: '#000' },
                          '&:hover': { bgcolor: 'primary.light' },
                        },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 34 }}>
                        <Icon fontSize="small" />
                      </ListItemIcon>
                      <ListItemText
                        primary={label}
                        primaryTypographyProps={{ fontSize: 13.5, fontWeight: active ? 600 : 400 }}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          ))}
        </Box>
      </Drawer>

      {/* ── Contenido principal ─────────────────────────────────────────────── */}
      <Box component="main" sx={{ flexGrow: 1, p: 3, mt: '64px', minHeight: 'calc(100vh - 64px)' }}>
        <Outlet />
      </Box>

      <ConfirmDialog state={confirmClose} onClose={() => setConfirmClose(null)} />
    </Box>
  );
}
