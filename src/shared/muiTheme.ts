import { createTheme } from '@mui/material/styles';

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#00D1FF', light: '#33DCFF', dark: '#00A8CC' },
    secondary: { main: '#7A5CFF', light: '#9B82FF' },
    background: { default: '#0B1020', paper: '#1A2438' },
    text: { primary: '#F3F4F6', secondary: '#A1AEBF', disabled: '#667085' },
    success: { main: '#22C55E' },
    warning: { main: '#FACC15' },
    error: { main: '#EF4444' },
    info: { main: '#38BDF8' },
    divider: '#2A3754',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Inter, system-ui, sans-serif',
    h4: { fontWeight: 700 },
    h6: { fontWeight: 600 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none', border: '1px solid #2A3754' },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600 },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: { '& .MuiTableCell-head': { background: '#121A2B', color: '#A1AEBF', fontWeight: 600 } },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: { '&:hover': { background: '#162033' } },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: '#2A3754' },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'small' },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { background: '#1A2438', border: '1px solid #2A3754' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
  },
});

export const lightTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#06B6D4', light: '#0891B2', dark: '#0369A1' },
    secondary: { main: '#7C3AED', light: '#9B5CF6' },
    background: { default: '#F8FAFC', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#475569', disabled: '#94A3B8' },
    success: { main: '#16A34A' },
    warning: { main: '#EAB308' },
    error: { main: '#DC2626' },
    info: { main: '#0284C7' },
    divider: '#CBD5E1',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Inter, system-ui, sans-serif',
    h4: { fontWeight: 700 },
    h6: { fontWeight: 600 },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600 },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: { '& .MuiTableCell-head': { background: '#EEF2F7', fontWeight: 600 } },
      },
    },
    MuiTextField: {
      defaultProps: { variant: 'outlined', size: 'small' },
    },
  },
});
