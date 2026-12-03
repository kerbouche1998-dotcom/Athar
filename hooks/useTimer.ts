import { useContext } from 'react';
import { FocusTimerContext } from '@/contexts/FocusTimerContext';

/** All focus panels share the same persisted session, including after navigation. */
export function useTimer() {
  const context = useContext(FocusTimerContext);
  if (!context) throw new Error('useTimer requires FocusTimerProvider');
  return context;
}
