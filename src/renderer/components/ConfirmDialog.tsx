/**
 * ConfirmDialog — Diálogo de confirmación reutilizable.
 * Reemplaza todos los window.confirm() nativos de la app.
 *
 * Uso típico:
 *   const [confirm, setConfirm] = useState<ConfirmState>(null);
 *   <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
 *
 *   // Para abrir:
 *   setConfirm({
 *     title: '¿Eliminar paciente?',
 *     description: 'Esta acción no se puede deshacer.',
 *     confirmLabel: 'Eliminar',
 *     confirmColor: 'error',
 *     onConfirm: () => handleDelete(id),
 *   });
 */
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

export interface ConfirmState {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: 'error' | 'warning' | 'primary';
  onConfirm: () => void;
}

interface Props {
  state: ConfirmState | null;
  onClose: () => void;
}

export default function ConfirmDialog({ state, onClose }: Props) {
  if (!state) return null;

  const {
    title,
    description,
    confirmLabel  = 'Confirmar',
    cancelLabel   = 'Cancelar',
    confirmColor  = 'error',
    onConfirm,
  } = state;

  const Icon = confirmColor === 'error' ? ErrorOutlineIcon : WarningAmberOutlinedIcon;

  return (
    <Dialog open={!!state} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: description ? 0 : 2 }}>
        <Icon color={confirmColor} />
        <Typography fontWeight={700} component="span">{title}</Typography>
      </DialogTitle>

      {description && (
        <DialogContent sx={{ pt: '8px !important' }}>
          <Typography variant="body2" color="text.secondary">{description}</Typography>
        </DialogContent>
      )}

      <DialogActions sx={{ px: 3, pb: 2, pt: description ? 1 : 0 }}>
        <Button onClick={onClose} color="inherit">{cancelLabel}</Button>
        <Button
          variant="contained"
          color={confirmColor}
          onClick={() => { onConfirm(); onClose(); }}
          autoFocus
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
