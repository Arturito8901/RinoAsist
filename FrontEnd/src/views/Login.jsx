import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, getSchoolCycle } from '../services/api';
import { Lock, Mail, AlertCircle, ArrowRight, Loader2, Info, Eye, EyeOff, Check, X, UserCheck } from 'lucide-react';


import ThemeToggle from '../components/ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { prefetch, prefetchDashboardFor, prefetchWhenIdle } from '../utils/prefetch';
import rinoasistBanner from '../assets/rinoasist_banner.png';
import rinoasistBannerDark from '../assets/rinoasist_banner_dark.png';
import rhinoSilhouette from '../assets/rhino_silhouette.png';

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('expired') === '1';
  const { isDark } = useTheme();
  const [email, setEmail] = useState(() => localStorage.getItem('remember_email') || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('remember_email')));
  const [focusedField, setFocusedField] = useState('');
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError] = useState('');
  
  // Link Institutional Email Modal States
  const [showLinkEmailModal, setShowLinkEmailModal] = useState(false);
  const [linkCurrentEmail, setLinkCurrentEmail] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [linkInstitutionalEmail, setLinkInstitutionalEmail] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState(false);
  const [linkError, setLinkError] = useState('');



  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotEmail) {
      setForgotError('Por favor, ingresa tu correo.');
      return;
    }
    
    setForgotLoading(true);
    setForgotError('');
    
    try {
      await api.forgotPassword(forgotEmail);
      setForgotSuccess(true);
    } catch (err) {
      setForgotError(err.message || 'Error al enviar el enlace de recuperación.');
    } finally {
      setForgotLoading(false);
    }
  };

  const closeForgotModal = () => {
    setShowForgotModal(false);
    setForgotEmail('');
    setForgotSuccess(false);
    setForgotError('');
  };

  const handleLinkEmail = async (e) => {
    e.preventDefault();
    if (!linkCurrentEmail || !linkPassword || !linkInstitutionalEmail) {
      setLinkError('Por favor, completa todos los campos.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(linkInstitutionalEmail)) {
      setLinkError('Ingresa un correo institucional válido.');
      return;
    }

    setLinkLoading(true);
    setLinkError('');

    try {
      await api.linkInstitutionalEmail(linkCurrentEmail, linkPassword, linkInstitutionalEmail);
      setLinkSuccess(true);
    } catch (err) {
      setLinkError(err.message || 'Error al vincular el correo institucional.');
    } finally {
      setLinkLoading(false);
    }
  };

  const closeLinkEmailModal = () => {
    setShowLinkEmailModal(false);
    setLinkCurrentEmail('');
    setLinkPassword('');
    setLinkInstitutionalEmail('');
    setLinkSuccess(false);
    setLinkError('');
  };

  const isForgotEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail);

  // Si ya hay una sesión válida, ir directo al panel.
  useEffect(() => {
    if (api.getCurrentUser()) {
      navigate('/dashboard', { replace: true });
      return undefined;
    }
    // Mientras la persona escribe, se descarga el panel en segundo plano.
    return prefetchWhenIdle('dashboard');
  }, [navigate]);

  const handlePasswordKeyDown = (e) => {
    const isCaps = e.getModifierState('CapsLock');
    setCapsLockActive(isCaps);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Por favor, completa todos los campos.');
      return;
    }

    setLoading(true);
    setError('');

    // El panel se descarga en paralelo a la autenticación, no después.
    prefetch('dashboard');

    try {
      await api.login(email, password);
      prefetchDashboardFor(api.getCurrentUser()?.rol);
      // Persist email if rememberMe is checked
      if (rememberMe) {
        localStorage.setItem('remember_email', email);
      } else {
        localStorage.removeItem('remember_email');
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  return (
    <div className="min-h-screen bg-bg-base text-txt-base grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:p-4">
      {/* Panel institucional (sólo escritorio): una pieza flotante dentro de la página, no un corte a sangre */}
      <aside className="hidden lg:flex relative overflow-hidden rounded-[28px] bg-[#0b1f4d] dark:bg-[#10275c] dark:ring-1 dark:ring-white/10 shadow-[0_30px_60px_-30px_rgba(11,31,77,0.55)] text-white flex-col justify-between p-12 xl:p-14">
        <img
          src={rhinoSilhouette}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="absolute -right-24 bottom-0 w-[115%] max-w-none opacity-[0.10] invert pointer-events-none select-none"
        />
        <div className="relative flex items-center gap-4">
          <img src="/isc_logo.jpg" alt="Escudo de Ingeniería en Sistemas Computacionales" className="h-14 w-auto rounded-lg bg-white" />
          <div>
            <p className="font-bold text-lg leading-tight">Ingeniería en Sistemas Computacionales</p>
            <p className="text-sm text-blue-100/80">TESCI · Ciclo {getSchoolCycle()}</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.05] tracking-[-0.03em] text-balance">
            Tu asistencia, clase por clase.
          </h1>
          <dl className="mt-10 space-y-5 text-[15px]">
            <div>
              <dt className="font-semibold">Alumnos</dt>
              <dd className="text-blue-100/80">Entra con tu correo institucional: número de control@cuautitlan.tecnm.mx</dd>
            </div>
            <div>
              <dt className="font-semibold">Docentes y coordinación</dt>
              <dd className="text-blue-100/80">Usa el correo que te asignó la coordinación del ISC.</dd>
            </div>
            <div>
              <dt className="font-semibold">¿Primera vez?</dt>
              <dd className="text-blue-100/80">Los alumnos se registran desde la invitación que reciben por correo.</dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="relative self-start text-sm font-semibold text-blue-100/80 hover:text-white cursor-pointer"
        >
          ← Volver al inicio
        </button>
      </aside>

      {/* Formulario */}
      <main className="relative flex flex-col justify-center items-center px-5 py-10 sm:px-10">
        <div className="absolute top-5 right-5">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[400px]">
          <button type="button" onClick={() => navigate('/')} aria-label="RinoAsist, ir al inicio" className="cursor-pointer">
            <img src={isDark ? rinoasistBannerDark : rinoasistBanner} alt="RinoAsist" className="h-10 w-auto object-contain" />
          </button>
          <h2 className="mt-8 text-3xl font-bold tracking-[-0.025em]">Iniciar sesión</h2>
          <p className="text-txt-muted mt-2">Entra a tu panel de asistencias.</p>
          <p className="lg:hidden text-sm text-txt-muted mt-1">ISC · TESCI · Ciclo {getSchoolCycle()}</p>

          <div className="mt-8">
          <form onSubmit={handleLogin} className="space-y-5" noValidate>

              {/* Session expired notice */}
              {sessionExpired && !error && (
                <div role="status" className="bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-4 py-3 rounded-xl flex items-center gap-3 text-sm">
                  <Info className="w-5 h-5 text-amber-500 shrink-0" />
                  <p>Tu sesión expiró por seguridad. Vuelve a iniciar sesión para continuar.</p>
                </div>
              )}

              {/* Error Notification */}
              {error && (
                <div role="alert" className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 px-4 py-3 rounded-xl flex items-center gap-3 text-sm">
                  <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              {/* Email Field */}
              <div className="space-y-2">
                <label htmlFor="login-email" className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                  Correo Electrónico
                </label>
                <div className="relative group">
                  <span className={`absolute inset-y-0 left-0 pl-4 flex items-center transition-all duration-300 ${
                    focusedField === 'email' ? 'text-brand-primary scale-110' : 'text-txt-subtle'
                  }`}>
                    <Mail className="w-5 h-5" />
                  </span>
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    autoComplete="username"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={Boolean(error) && !email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField('')}
                    placeholder="nombre@escuela.com"
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-10 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 hover:border-bdr-base/80 theme-transition"
                  />
                  {isEmailValid && (
                    <span className="absolute inset-y-0 right-0 pr-4 flex items-center text-emerald-500 transition-all duration-300">
                      <Check className="w-5 h-5 animate-pulse" />
                    </span>
                  )}
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <label htmlFor="login-password" className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                  Contraseña
                </label>
                <div className="relative group">
                  <span className={`absolute inset-y-0 left-0 pl-4 flex items-center transition-all duration-300 ${
                    focusedField === 'password' ? 'text-brand-primary scale-110' : 'text-txt-subtle'
                  }`}>
                    <Lock className="w-5 h-5" />
                  </span>
                  <input
                    id="login-password"
                    name="password"
                    autoComplete="current-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => {
                      setFocusedField('');
                      setCapsLockActive(false);
                    }}
                    onKeyDown={handlePasswordKeyDown}
                    onKeyUp={handlePasswordKeyDown}
                    placeholder="••••••••"
                    className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-12 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 hover:border-bdr-base/80 theme-transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-txt-subtle hover:text-brand-primary transition-colors duration-250 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>

                {/* Caps Lock Alert */}
                {capsLockActive && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-semibold animate-pulse mt-1 pl-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Bloqueo de Mayúsculas activado</span>
                  </div>
                )}

                {/* Remember Me and Forgot Password */}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none group">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="sr-only"
                    />
                    <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-300 ${
                      rememberMe 
                        ? 'bg-brand-primary border-brand-primary text-white scale-105 shadow-md shadow-brand-primary/20' 
                        : 'border-bdr-base bg-bg-surface group-hover:border-txt-subtle'
                    }`}>
                      {rememberMe && (
                        <svg className="w-3.5 h-3.5 stroke-current stroke-[3] fill-none" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-txt-muted group-hover:text-txt-base transition-colors">
                      Recordarme
                    </span>
                  </label>
                  <div className="flex flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-xs text-brand-primary hover:text-brand-hover transition-colors font-semibold cursor-pointer bg-transparent border-none p-0 outline-none"
                    >
                      ¿La olvidaste?
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLinkEmailModal(true)}
                      className="text-[11px] text-brand-primary/95 hover:text-brand-hover transition-colors font-semibold cursor-pointer bg-transparent border-none p-0 outline-none"
                    >
                      ¿Vincular correo institucional?
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-primary hover:bg-brand-hover disabled:bg-brand-primary/80 disabled:opacity-60 text-white font-bold py-4 rounded-xl shadow-lg shadow-brand-primary/20 hover:shadow-brand-primary/30 active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Iniciando sesión...
                  </>
                ) : (
                  <>
                    Entrar
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="lg:hidden mt-8 text-sm text-txt-muted hover:text-brand-primary font-semibold cursor-pointer"
          >
            ← Volver al inicio
          </button>
        </div>
      </main>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-bg-card/95 backdrop-blur-xl border border-bdr-base max-w-md w-full p-8 rounded-3xl shadow-2xl relative animate-scale-in theme-transition">
            {/* Close Button */}
            <button
              onClick={closeForgotModal}
              className="absolute top-5 right-5 text-txt-subtle hover:text-brand-primary transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {forgotSuccess ? (
              // Success State
              <div className="text-center space-y-4 py-4">
                <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto animate-pulse">
                  <Check className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-txt-base">¡Enlace enviado!</h3>
                <p className="text-sm text-txt-muted">
                  Hemos enviado las instrucciones para restablecer tu contraseña al correo: <br />
                  <strong className="text-brand-primary">{forgotEmail}</strong>
                </p>
                <button
                  onClick={closeForgotModal}
                  className="w-full bg-brand-primary hover:bg-brand-hover text-white font-bold py-3.5 rounded-xl transition-all duration-300 cursor-pointer mt-4"
                >
                  Entendido
                </button>
              </div>
            ) : (
              // Form State
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-brand-primary/10 text-brand-primary rounded-full flex items-center justify-center mx-auto mb-3">
                    <Mail className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-txt-base">Recuperar Contraseña</h3>
                  <p className="text-xs text-txt-muted mt-1">
                    Ingresa tu correo registrado y te enviaremos un enlace para restablecer tu cuenta.
                  </p>
                </div>

                <form onSubmit={handleForgotPassword} className="space-y-4 mt-2">
                  {/* Error Notification */}
                  {forgotError && (
                    <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-450 px-4 py-3 rounded-xl flex items-center gap-3 text-xs">
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      <p>{forgotError}</p>
                    </div>
                  )}

                  {/* Email Input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                      Correo Electrónico
                    </label>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-txt-subtle">
                        <Mail className="w-5 h-5" />
                      </span>
                      <input
                        type="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="nombre@escuela.com"
                        className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-10 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 theme-transition"
                      />
                      {isForgotEmailValid && (
                        <span className="absolute inset-y-0 right-0 pr-4 flex items-center text-emerald-500 transition-all duration-300">
                          <Check className="w-5 h-5 animate-pulse" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Submit button */}
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full bg-brand-primary hover:bg-brand-hover disabled:bg-brand-primary/80 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-brand-primary/10 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer mt-2"
                  >
                    {forgotLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      <>
                        Enviar enlace
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Link Institutional Email Modal */}
      {showLinkEmailModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-bg-card/95 backdrop-blur-xl border border-bdr-base max-w-md w-full p-8 rounded-3xl shadow-2xl relative animate-scale-in theme-transition">
            {/* Close Button */}
            <button
              onClick={closeLinkEmailModal}
              className="absolute top-5 right-5 text-txt-subtle hover:text-brand-primary transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {linkSuccess ? (
              // Success State
              <div className="text-center space-y-4 py-4">
                <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto animate-pulse">
                  <Check className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-txt-base">¡Vinculación Exitosa!</h3>
                <p className="text-sm text-txt-muted">
                  Tu cuenta ha sido actualizada con éxito. A partir de ahora deberás iniciar sesión con tu correo institucional: <br />
                  <strong className="text-brand-primary">{linkInstitutionalEmail}</strong>
                </p>
                <button
                  onClick={closeLinkEmailModal}
                  className="w-full bg-brand-primary hover:bg-brand-hover text-white font-bold py-3.5 rounded-xl transition-all duration-300 cursor-pointer mt-4"
                >
                  Entendido
                </button>
              </div>
            ) : (
              // Form State
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-brand-primary/10 text-brand-primary rounded-full flex items-center justify-center mx-auto mb-3">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-txt-base">Vincular Correo Institucional</h3>
                  <p className="text-xs text-txt-muted mt-1">
                    Ingresa tus credenciales actuales (con el correo generado) y escribe tu correo institucional oficial.
                  </p>
                </div>

                <form onSubmit={handleLinkEmail} className="space-y-4 mt-2">
                  {/* Error Notification */}
                  {linkError && (
                    <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-450 px-4 py-3 rounded-xl flex items-center gap-3 text-xs">
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      <p>{linkError}</p>
                    </div>
                  )}

                  {/* Current Generated Email */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                      Correo Temporal (ej: nombre.apellido)
                    </label>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-txt-subtle">
                        <Mail className="w-5 h-5" />
                      </span>
                      <input
                        type="email"
                        value={linkCurrentEmail}
                        onChange={(e) => setLinkCurrentEmail(e.target.value)}
                        placeholder="nombre.apellido@tesci.edu.mx"
                        className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-10 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 theme-transition"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                      Contraseña Actual
                    </label>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-txt-subtle">
                        <Lock className="w-5 h-5" />
                      </span>
                      <input
                        type="password"
                        value={linkPassword}
                        onChange={(e) => setLinkPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-10 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 theme-transition"
                      />
                    </div>
                  </div>

                  {/* New Institutional Email */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-txt-muted uppercase tracking-wider block">
                      Nuevo Correo Institucional
                    </label>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-txt-subtle">
                        <UserCheck className="w-5 h-5" />
                      </span>
                      <input
                        type="email"
                        value={linkInstitutionalEmail}
                        onChange={(e) => setLinkInstitutionalEmail(e.target.value)}
                        placeholder="ejemplo@tesci.edu.mx"
                        className="w-full bg-bg-surface border border-bdr-base focus:border-brand-primary rounded-xl py-3 pl-12 pr-10 text-txt-base placeholder-txt-subtle/50 outline-none transition-all duration-300 focus:ring-4 focus:ring-brand-primary/10 theme-transition"
                      />
                    </div>
                  </div>

                  {/* Submit button */}
                  <button
                    type="submit"
                    disabled={linkLoading}
                    className="w-full bg-brand-primary hover:bg-brand-hover disabled:bg-brand-primary/80 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-brand-primary/10 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer mt-2"
                  >
                    {linkLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Vinculando correo...
                      </>
                    ) : (
                      <>
                        Vincular Correo Oficial
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
