import { create } from 'zustand';

export interface MonedaOption {
  codigo: string;
  simbolo: string;
  nombre: string;
}

export const MONEDAS: MonedaOption[] = [
  { codigo: 'PEN', simbolo: 'S/',  nombre: 'Sol peruano' },
  { codigo: 'USD', simbolo: '$',   nombre: 'Dólar americano' },
  { codigo: 'EUR', simbolo: '€',   nombre: 'Euro' },
  { codigo: 'CLP', simbolo: '$',   nombre: 'Peso chileno' },
  { codigo: 'ARS', simbolo: '$',   nombre: 'Peso argentino' },
  { codigo: 'COP', simbolo: '$',   nombre: 'Peso colombiano' },
  { codigo: 'MXN', simbolo: '$',   nombre: 'Peso mexicano' },
  { codigo: 'BRL', simbolo: 'R$',  nombre: 'Real brasileño' },
  { codigo: 'BOB', simbolo: 'Bs.', nombre: 'Boliviano' },
  { codigo: 'UYU', simbolo: '$U',  nombre: 'Peso uruguayo' },
];

interface CurrencyState {
  codigo: string;
  loaded: boolean;
  hydrate: (codigo: string) => void;
}

export const useCurrencyStore = create<CurrencyState>((set) => ({
  codigo: 'PEN',
  loaded: false,
  hydrate: (codigo) => set({ codigo, loaded: true }),
}));

export function useFmt() {
  const { codigo } = useCurrencyStore();
  return (amount: number): string => {
    try {
      return new Intl.NumberFormat('es-PE', {
        style: 'currency',
        currency: codigo,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      return amount.toFixed(2);
    }
  };
}
