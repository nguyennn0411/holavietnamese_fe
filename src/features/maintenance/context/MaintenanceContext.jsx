/**
 * Theo dõi trạng thái bảo trì và cung cấp cho toàn app.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getMaintenanceStatus } from '../api/maintenanceService';

const MaintenanceContext = createContext(null);

export function MaintenanceProvider({ children }) {
  const [state, setState] = useState({ loading: true, refreshing: false, active: false, notice: '', error: '' });
  const requestRef = useRef(null);
  const refresh = useCallback(async () => {
    if (requestRef.current) return requestRef.current;
    const request = (async () => {
      setState((previous) => ({ ...previous, refreshing: true, error: '' }));
      try {
      const data = await getMaintenanceStatus();
        setState({ loading: false, refreshing: false, active: data?.maintenanceMode === true, notice: data?.maintenanceNotice || '', error: '' });
        return data;
      } catch (error) {
        setState((previous) => ({ ...previous, loading: false, refreshing: false, error: error?.message || 'MAINTENANCE_STATUS_UNAVAILABLE' }));
        throw error;
      } finally {
        requestRef.current = null;
      }
    })();
    requestRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
    const onMaintenance = (event) => setState({
      loading: false, refreshing: false,
      active: event?.detail?.active !== false,
      notice: event?.detail?.notice || '',
      error: '',
    });
    window.addEventListener('hola:system-maintenance', onMaintenance);
    const onFocus = () => refresh().catch(() => {});
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('hola:system-maintenance', onMaintenance);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!state.active) return undefined;
    const timer = window.setInterval(() => refresh().catch(() => {}), 45000);
    return () => window.clearInterval(timer);
  }, [state.active, refresh]);

  return <MaintenanceContext.Provider value={{ ...state, refresh }}>{children}</MaintenanceContext.Provider>;
}

export function useMaintenance() {
  const value = useContext(MaintenanceContext);
  if (!value) throw new Error('useMaintenance must be used within MaintenanceProvider');
  return value;
}
