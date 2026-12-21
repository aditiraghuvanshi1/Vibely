import { createContext, useContext } from 'react';
export const AuthCtx = createContext(null), AppCtx = createContext(null), ToastCtx = createContext(() => {});
export const useAuth = () => useContext(AuthCtx), useApp = () => useContext(AppCtx), useToast = () => useContext(ToastCtx);
