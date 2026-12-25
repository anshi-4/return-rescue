import { useEffect, useState, useCallback } from 'react';
import { fetchHealthStatus } from '../services/healthService';
import { extractApiError } from '../services/apiClient';

export function useHealthCheck() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const check = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return { health, error, loading, refresh: check };
}
