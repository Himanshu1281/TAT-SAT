import { useEffect, useState } from 'react';

/** True once `active` has stayed on for `ms`; used to explain a long wait. */
export function useSlow(active: boolean, ms = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setSlow(true), ms);
    return () => { clearTimeout(t); setSlow(false); };
  }, [active, ms]);
  return slow;
}
