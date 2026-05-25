import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/renderer/store/auth';
import { Alert, Box, Button, Card, CardContent, TextField, Typography } from '@mui/material';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email({ message: 'Correo no válido' }),
  password: z.string().min(1, { message: 'Ingresa tu contraseña' }),
});

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }

    setLoading(true);
    try {
      const ok = await login(parsed.data.email, parsed.data.password);
      if (!ok) {
        setError('Correo o contraseña incorrectos');
        return;
      }
      navigate('/dashboard');
    } catch {
      setError('Error al conectar con la base de datos');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        background: (t) =>
          t.palette.mode === 'dark'
            ? 'radial-gradient(circle at top, rgba(0,209,255,0.12), transparent 35%), #0B1020'
            : 'radial-gradient(circle at top, rgba(6,182,212,0.08), transparent 35%), #F8FAFC',
        p: 3,
      }}
    >
      <Card sx={{ width: 400, borderRadius: 4 }} elevation={0}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
            <img src="/logo_clinic_png.png" alt="BJ Clinic" style={{ height: 72, marginBottom: 16, borderRadius: 12 }} />
            <Typography variant="h5" fontWeight={700}>
              Iniciar Sesión
            </Typography>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              BJ Clinic — Sistema de Gestión
            </Typography>
          </Box>

          <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Correo electrónico"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              autoFocus
              autoComplete="email"
            />
            <TextField
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              autoComplete="current-password"
            />

            {error && <Alert severity="error" variant="outlined">{error}</Alert>}

            <Button
              type="submit"
              variant="contained"
              fullWidth
              size="large"
              disabled={loading}
              sx={{ mt: 1, py: 1.5 }}
            >
              {loading ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
