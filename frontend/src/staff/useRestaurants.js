import { useCallback, useEffect, useState } from 'react';
import { loadWithRetry } from './loadWithRetry.js';

// Lista de restaurantes da tela de entrada do Balcão e do Na Mesa.
// status: 'loading' | 'retrying' | 'ready' | 'failed'
export function useRestaurants(api, product) {
  const [restaurants, setRestaurants] = useState([]);
  const [status, setStatus] = useState('loading');
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    loadWithRetry(
      () => api.get('/api/staff/restaurants', { params: product ? { product } : undefined, timeout: 15000 }),
      { isActive: () => active, onRetry: () => { if (active) setStatus('retrying'); } }
    ).then((res) => {
      if (!active) return;
      setRestaurants(res.data.restaurants || []);
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('failed');
    });
    return () => { active = false; };
  }, [api, product, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { restaurants, status, reload };
}
