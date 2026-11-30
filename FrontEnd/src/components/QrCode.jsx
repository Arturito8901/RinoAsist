import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/**
 * QR generado en el navegador. Antes se usaba api.qrserver.com, lo que
 * enviaba el token de asistencia vigente a un servicio externo y dejaba sin
 * QR a la clase si ese servicio no respondía.
 */
export default function QrCode({ value, size = 180, className = '', alt = 'Código QR' }) {
  const [dataUrl, setDataUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!value) return undefined;

    QRCode.toDataURL(value, {
      width: size * 2, // nitidez en pantallas de alta densidad y proyectores
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setFailed(false);
        }
      })
      .catch((err) => {
        console.error('No se pudo generar el código QR:', err);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div style={{ width: size, height: size }} className={`flex items-center justify-center text-center text-xs text-rose-500 ${className}`}>
        No se pudo generar el QR
      </div>
    );
  }

  if (!dataUrl) {
    return <div style={{ width: size, height: size }} className={`animate-pulse bg-slate-200 rounded-lg ${className}`} aria-hidden="true" />;
  }

  return <img src={dataUrl} width={size} height={size} alt={alt} className={className} />;
}
