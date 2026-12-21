import { useCallback, useState } from 'react';
import { Toast, ToastContainer } from 'react-bootstrap';
import { ToastCtx } from './ctx';

// toast('Saved!', 'success') from any component via useToast()
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const toast = useCallback((msg, variant = 'dark') => {
    const id = Date.now() + Math.random();
    setList(l => [...l, { id, msg, variant }]);
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <ToastContainer position="bottom-center" className="p-3 mb-5" style={{ zIndex: 3000 }}>
        {list.map(t => <Toast key={t.id} bg={t.variant}><Toast.Body className="text-white fw-semibold">{t.msg}</Toast.Body></Toast>)}
      </ToastContainer>
    </ToastCtx.Provider>
  );
}
