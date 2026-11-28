import { useEffect, useState } from 'react';
import { currentTime } from '../clock';

/** Aktuální čas, obnovovaný v intervalu a při návratu do aplikace (po uspání telefonu). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => currentTime());
  useEffect(() => {
    const tick = () => setNow(currentTime());
    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [intervalMs]);
  return now;
}
