import { useEffect, useRef } from 'react';

export function DayStepButton({ disabled, label, symbol, onStep }: {
  disabled: boolean; label: string; symbol: string; onStep: () => boolean;
}) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  function stop() {
    held.current = false;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }
  function repeat() {
    if (!held.current || !step.current()) { stop(); return; }
    timer.current = setTimeout(repeat, 80);
  }
  function start() {
    if (disabled || held.current) return;
    held.current = true;
    if (!step.current()) { stop(); return; }
    timer.current = setTimeout(repeat, 350);
  }
  useEffect(() => {
    const visibility = () => { if (document.hidden) stop(); };
    const keyup = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') stop();
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('keyup', keyup);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stop();
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('keyup', keyup);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);

  return <button type="button" disabled={disabled} aria-label={label} title={label}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start();
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onBlur={stop}
    onKeyDown={event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); start(); }
    }}
    onKeyUp={event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); stop(); }
    }}
    onClick={event => { if (event.detail === 0) step.current(); }}
    onContextMenu={event => event.preventDefault()}>{symbol}</button>;
}
