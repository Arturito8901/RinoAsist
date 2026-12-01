import { useEffect, useRef, useState } from 'react';

/**
 * Anillo de cuenta regresiva del QR rotativo.
 * Lleva su propio estado para que el tic de cada segundo sólo vuelva a dibujar
 * este anillo y no la pantalla completa del docente.
 * Llama a onExpire cada `period` segundos.
 */
export default function QrCountdown({ period = 30, onExpire }) {
  const [seconds, setSeconds] = useState(period);
  const leftRef = useRef(period);
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    leftRef.current = period;
    const id = setInterval(() => {
      leftRef.current -= 1;
      if (leftRef.current <= 0) {
        leftRef.current = period;
        onExpireRef.current?.();
      }
      setSeconds(leftRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [period]);

  return (
    <div className="relative flex items-center justify-center" role="timer" aria-label={`El código cambia en ${seconds} segundos`}>
      <svg className="w-14 h-14 transform -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r="24" stroke="currentColor" className="text-bg-surface dark:text-bg-surface/30" strokeWidth="3.5" fill="transparent" />
        <circle
          cx="28"
          cy="28"
          r="24"
          stroke="currentColor"
          className="text-brand-primary transition-all duration-1000 ease-linear"
          strokeWidth="3.5"
          fill="transparent"
          strokeDasharray={150.8}
          strokeDashoffset={150.8 * (1 - seconds / period)}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute font-mono font-bold text-xs text-txt-base" aria-hidden="true">
        {seconds}s
      </div>
    </div>
  );
}
