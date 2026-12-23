import { createContext, useContext } from 'react';

export type Notify = (message: string, tone?: 'success' | 'error') => void;

export const ToastContext = createContext<Notify>(() => undefined);
export const useToast = (): Notify => useContext(ToastContext);
