import { createContext, useContext } from 'react';
import type { Product, CartLine, CustomerProfile } from './App';

export type StoreContextType = {
  cartLines: CartLine[];
  cartCount: number;
  addToCart: (product: Product) => void;
  updateQuantity: (id: Product['id'], delta: number) => void;
  customerEmail: string | null;
  customerProfile: CustomerProfile | null;
  openAuth: () => void;
  openProfile: () => void;
  openCart: () => void;
  logout: () => void;
  storeProducts: Product[];
  wholesaleProducts: Product[];
  companies: import('./App').Company[];
  setNotice: (notice: string) => void;
};

export const StoreContext = createContext<StoreContextType | null>(null);

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within StoreProvider');
  return context;
};
