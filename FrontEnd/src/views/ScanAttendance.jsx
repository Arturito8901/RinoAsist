import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { api } from '../services/api';
import { ArrowLeft, QrCode, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';
import rhinoMascot from '../assets/rhino_mascot.webp';
import { useTheme } from '../context/ThemeContext';
import rinoasistBanner from '../assets/rinoasist_banner.png';
import rinoasistBannerDark from '../assets/rinoasist_banner_dark.png';

const getCurrentLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('La geolocalización no está soportada por tu navegador.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude
        });
      },
      (error) => {
        let msg = 'Error al obtener la ubicación GPS.';
        if (error.code === error.PERMISSION_DENIED) {
          msg = 'Acceso de geolocalización denegado. Es obligatorio permitir la localización para verificar que estás dentro del aula.';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg = 'La ubicación no está disponible. Asegúrate de tener activado el GPS.';
        } else if (error.code === error.TIMEOUT) {
          msg = 'Tiempo de espera agotado al obtener la ubicación.';
        }
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  });
};

export default function ScanAttendance() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [user] = useState(() => api.getCurrentUser());
  const [status, setStatus] = useState({ type: '', message: '' }); // 'success' | 'error' | 'loading'
  const [manualToken, setManualToken] = useState('');
  const [scanning, setScanning] = useState(true);
  const scannerRef = useRef(null);
  const containerId = 'qr-reader-container';
  const [confettiParticles, setConfettiParticles] = useState([]);

  const triggerConfetti = () => {
    const particles = Array.from({ length: 80 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100, // percentage
      delay: Math.random() * 1.5, // seconds
      duration: 2.5 + Math.random() * 2, // seconds
      size: 6 + Math.random() * 10, // px
      color: ['#0052cc', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 6)],
      angle: Math.random() * 360
    }));
    setConfettiParticles(particles);
  };

  useEffect(() => {
    // 1. Intercept URL token on mount
    const queryParams = new URLSearchParams(window.location.search);
    const urlToken = queryParams.get('token');
    if (urlToken) {
      localStorage.setItem('pending_scan_token', urlToken);
      // Clean query parameters from address bar
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      // If not logged in and we have a token (either just scanned or pending), go to login
      const hasPending = localStorage.getItem('pending_scan_token');
      if (hasPending) {
        navigate('/login');
      }
      return;
    }

    const tokenToRegister = localStorage.getItem('pending_scan_token');
    if (tokenToRegister) {
      // Automatically register attendance using GPS without turning on the camera
      setScanning(false);
      
      const autoRegister = async () => {
        try {
          setStatus({ type: 'loading', message: 'Obteniendo tu ubicación GPS...' });
          const coords = await getCurrentLocation();
          
          setStatus({ type: 'loading', message: 'Registrando tu asistencia de forma automática...' });
          const res = await api.scanAttendance(tokenToRegister, coords.lat, coords.lon);
          
          setStatus({ type: 'success', kind: res.status, message: res.message || 'Tu asistencia quedó registrada.' });
          localStorage.removeItem('pending_scan_token');
          triggerConfetti();
        } catch (err) {
          setStatus({ type: 'error', message: err.message || 'No se pudo registrar asistencia.' });
          localStorage.removeItem('pending_scan_token'); // Clear so it doesn't loop on refresh
        }
      };

      autoRegister();
      return; // Skip mounting camera scanner
    }

    // Initialize regular camera scanner
    const scanner = new Html5QrcodeScanner(containerId, {
      fps: 10,
      qrbox: { width: 250, height: 250 },
      rememberLastUsedCamera: true,
      aspectRatio: 1.0
    });

    scanner.render(
      async (decodedText) => {
        // Parse token if student scanned the full URL inside the app
        let finalToken = decodedText;
        if (decodedText.includes('/scan?token=')) {
          try {
            const urlObj = new URL(decodedText);
            finalToken = urlObj.searchParams.get('token') || decodedText;
          } catch {
            // fallback if URL constructor fails on relative paths
            const match = decodedText.match(/[?&]token=([^&]+)/);
            if (match) finalToken = match[1];
          }
        }

        setScanning(false);
        if (scannerRef.current) {
          scannerRef.current.clear().catch(err => console.warn(err));
        }

        try {
          setStatus({ type: 'loading', message: 'Obteniendo ubicación GPS...' });
          const coords = await getCurrentLocation();
          
          setStatus({ type: 'loading', message: 'Registrando asistencia...' });
          const res = await api.scanAttendance(finalToken, coords.lat, coords.lon);
          setStatus({ type: 'success', kind: res.status, message: res.message || 'Tu asistencia quedó registrada.' });
          triggerConfetti();
        } catch (err) {
          setStatus({ type: 'error', message: err.message || 'No se pudo registrar asistencia.' });
        }
      },
      () => {
        // Silent error
      }
    );

    scannerRef.current = scanner;

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(err => console.log('Clean up scanner error:', err));
      }
    };
  }, [user, navigate]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualToken.trim()) {
      setStatus({ type: 'error', message: 'Por favor, introduce un código válido.' });
      return;
    }

    // Deactivate scanning immediately on submission
    setScanning(false);
    if (scannerRef.current) {
      scannerRef.current.clear().catch(err => console.warn(err));
    }

    try {
      setStatus({ type: 'loading', message: 'Obteniendo ubicación GPS...' });
      const coords = await getCurrentLocation();

      setStatus({ type: 'loading', message: 'Registrando asistencia con código manual...' });
      const res = await api.scanAttendance(manualToken.trim(), coords.lat, coords.lon);
      setStatus({ type: 'success', kind: res.status, message: res.message || 'Tu asistencia quedó registrada.' });
      setManualToken('');
      // Detiene la cámara: el resultado ocupa la pantalla
      scannerRef.current?.clear().catch(() => {});
      setScanning(false);
      triggerConfetti();
    } catch (err) {
      setStatus({ type: 'error', message: err.message || 'No se pudo registrar asistencia con este código.' });
    }
  };

  const handleRetry = () => {
    setStatus({ type: '', message: '' });
    setScanning(true);
    setConfettiParticles([]); // Clear old confetti
    // Restart scanner
    setTimeout(() => {
      const scanner = new Html5QrcodeScanner(containerId, {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        rememberLastUsedCamera: true
      });
      scanner.render(
        async (decodedText) => {
          // Deactivate scanner immediately on read to prevent duplicate scans
          setScanning(false);
          scanner.clear().catch(err => console.warn(err));

          try {
            setStatus({ type: 'loading', message: 'Obteniendo ubicación GPS...' });
            const coords = await getCurrentLocation();

            setStatus({ type: 'loading', message: 'Registrando asistencia...' });
            const res = await api.scanAttendance(decodedText, coords.lat, coords.lon);
            setStatus({ type: 'success', kind: res.status, message: res.message || 'Tu asistencia quedó registrada.' });
            triggerConfetti();
          } catch (err) {
            setStatus({ type: 'error', message: err.message || 'No se pudo registrar asistencia.' });
          }
        },
        () => {}
      );
      scannerRef.current = scanner;
    }, 100);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center flex-col gap-4">
        <RefreshCw className="w-10 h-10 text-brand-primary animate-spin" />
        <span className="font-semibold text-txt-muted">Cargando escáner...</span>
      </div>
    );
  }

  const isLate = status.kind === 'RETARDO';
  const showResult = !scanning && (status.type === 'success' || status.type === 'error');

  return (
    <div className="min-h-screen bg-bg-base text-txt-base flex flex-col">
      <header className="sticky top-0 z-50 bg-bg-base/90 backdrop-blur border-b border-bdr-base">
        <div className="container mx-auto px-4 sm:px-6 h-16 flex justify-between items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 text-txt-muted hover:text-brand-primary font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Mi panel
          </button>
          <img src={isDark ? rinoasistBannerDark : rinoasistBanner} alt="RinoAsist" className="h-8 w-auto object-contain" />
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 sm:px-6 py-8 flex flex-col items-center max-w-md">
        {showResult ? (
          /* Resultado: un solo estado a pantalla completa, legible de un vistazo */
          <section
            role="status"
            aria-live="assertive"
            className={`w-full flex-1 flex flex-col justify-center text-center rounded-[28px] px-6 py-12 text-white ${
              status.type === 'error' ? 'bg-rose-600' : isLate ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
          >
            <span className="mx-auto w-20 h-20 rounded-full bg-white/15 grid place-items-center">
              {status.type === 'error'
                ? <AlertCircle className="w-11 h-11" aria-hidden="true" />
                : <CheckCircle className="w-11 h-11" aria-hidden="true" />}
            </span>
            <h1 className="mt-6 text-3xl font-extrabold tracking-[-0.02em]">
              {status.type === 'error' ? 'No se registró' : isLate ? 'Retardo registrado' : 'Asistencia registrada'}
            </h1>
            <p className="mt-3 text-white/90 leading-relaxed">{status.message}</p>
            <p className="mt-2 text-sm text-white/75 tabular-nums">
              {new Date().toLocaleString('es-MX', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
            </p>
            <div className="mt-10 flex flex-col gap-3">
              {status.type === 'error' && (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="h-12 rounded-xl bg-white text-rose-700 font-bold cursor-pointer"
                >
                  Intentar de nuevo
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className={`h-12 rounded-xl font-bold cursor-pointer ${status.type === 'error' ? 'bg-white/15 text-white' : 'bg-white text-slate-900'}`}
              >
                Ver mi asistencia
              </button>
            </div>
          </section>
        ) : (
          <>
            <div className="w-full">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em]">Escanea el QR de tu clase</h1>
              <p className="mt-2 text-txt-muted leading-relaxed">
                Apunta la cámara al código que proyecta tu docente. Te pediremos tu ubicación para confirmar que estás en el plantel.
              </p>
            </div>

            {status.type === 'loading' && (
              <div role="status" aria-live="polite" className="w-full mt-6 flex items-center gap-3 rounded-2xl border border-brand-primary/25 bg-brand-primary/5 px-4 py-3 text-sm text-brand-primary">
                <RefreshCw className="w-5 h-5 shrink-0 animate-spin" aria-hidden="true" />
                {status.message}
              </div>
            )}

            {status.type === 'error' && scanning && (
              <div role="alert" className="w-full mt-6 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                {status.message}
              </div>
            )}

            {scanning ? (
              <div className="w-full mt-6 bg-bg-card border border-bdr-base rounded-[28px] p-4 relative overflow-hidden">
                <div id={containerId} className="w-full rounded-2xl overflow-hidden bg-bg-surface aspect-square [&_video]:object-cover [&_a]:hidden [&_button]:bg-brand-primary [&_button]:text-white [&_button]:px-4 [&_button]:py-2 [&_button]:rounded-xl [&_button]:font-semibold [&_button]:cursor-pointer [&_select]:bg-bg-card [&_select]:border [&_select]:border-bdr-base [&_select]:rounded-xl [&_select]:py-2 [&_select]:px-3"></div>
                {/* Marco de encuadre */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-48 h-48" aria-hidden="true">
                  <span className="w-6 h-6 border-t-4 border-l-4 border-white absolute top-0 left-0 rounded-tl-xl" />
                  <span className="w-6 h-6 border-t-4 border-r-4 border-white absolute top-0 right-0 rounded-tr-xl" />
                  <span className="w-6 h-6 border-b-4 border-l-4 border-white absolute bottom-0 left-0 rounded-bl-xl" />
                  <span className="w-6 h-6 border-b-4 border-r-4 border-white absolute bottom-0 right-0 rounded-br-xl" />
                </div>
              </div>
            ) : (
              <div className="w-full mt-6 bg-bg-card border border-bdr-base rounded-[28px] p-8 text-center">
                <QrCode className="w-10 h-10 mx-auto text-brand-primary" aria-hidden="true" />
                <p className="mt-4 font-semibold">La cámara está detenida</p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-5 w-full h-12 bg-brand-primary hover:bg-brand-hover text-white font-bold rounded-xl cursor-pointer"
                >
                  Encender cámara
                </button>
              </div>
            )}

            {scanning && (
              <form onSubmit={handleManualSubmit} className="w-full mt-8 pt-6 border-t border-bdr-base">
                <label htmlFor="manual-token" className="font-semibold text-sm">¿No funciona la cámara?</label>
                <p className="text-sm text-txt-muted mt-1">Escribe el código de respaldo que aparece debajo del QR.</p>
                <div className="mt-3 flex gap-2">
                  <input
                    id="manual-token"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="Código de respaldo"
                    className="flex-1 min-w-0 bg-bg-surface border border-bdr-base rounded-xl px-4 h-12 text-sm outline-none font-mono"
                  />
                  <button
                    type="submit"
                    className="bg-brand-primary hover:bg-brand-hover text-white px-5 h-12 rounded-xl text-sm font-semibold cursor-pointer"
                  >
                    Registrar
                  </button>
                </div>
              </form>
            )}

            <div className="w-full mt-8 flex items-center gap-3 text-sm text-txt-muted">
              <img src={rhinoMascot} alt="" aria-hidden="true" className="w-10 h-10 object-contain shrink-0" />
              Mantén el celular quieto y el código completo dentro del marco.
            </div>
          </>
        )}
      </main>
      {/* Confetti Overlay */}
      {confettiParticles.length > 0 && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-[999]">
          {confettiParticles.map(p => (
            <div
              key={p.id}
              className="absolute rounded-sm animate-confetti-fall"
              style={{
                left: `${p.left}%`,
                top: `-20px`,
                width: `${p.size}px`,
                height: `${p.size * 0.6}px`,
                backgroundColor: p.color,
                transform: `rotate(${p.angle}deg)`,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                opacity: 0.8
              }}
            />
          ))}
        </div>
      )}

      {/* Custom Confetti Animation Style */}
      <style>{`
        @keyframes confetti-fall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(110vh) rotate(720deg);
            opacity: 0;
          }
        }
        .animate-confetti-fall {
          animation-name: confetti-fall;
          animation-timing-function: ease-out;
          animation-fill-mode: forwards;
        }
      `}</style>
    </div>
  );
}
