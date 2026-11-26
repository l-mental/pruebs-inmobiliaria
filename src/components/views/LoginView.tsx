import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react';
import { SystemUser } from '../../types';
import { Logo } from '../Logo';

interface LoginViewProps {
  users: SystemUser[];
  onLoginSuccess: (user: SystemUser) => void;
  onAuthenticate?: (username: string, password: string) => Promise<{ user: SystemUser | null; error?: string }>;
}

export const LoginView: React.FC<LoginViewProps> = ({ users, onLoginSuccess, onAuthenticate }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanUsername || !cleanPassword) {
      setErrorMsg('Por favor ingresa tu usuario y contraseña.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      if (onAuthenticate) {
        const result = await onAuthenticate(cleanUsername, cleanPassword);
        if (!result.user) {
          setErrorMsg(result.error || 'Usuario o contraseña incorrectos. Verifica tus credenciales.');
          return;
        }
        onLoginSuccess(result.user);
        return;
      }

      const foundUser = users.find(
        (u) => u.username.trim().toLowerCase() === cleanUsername && u.password.trim() === cleanPassword
      );

      if (!foundUser) {
        setErrorMsg('Usuario o contraseña incorrectos. Verifica tus credenciales.');
        return;
      }

      if (!foundUser.active) {
        setErrorMsg('Esta cuenta se encuentra desactivada. Contacta al administrador.');
        return;
      }

      onLoginSuccess(foundUser);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#051e13] via-[#072a1b] to-[#114c33] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-emerald-700/30">
        {/* Left Branding Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#072a1b] via-[#0d3f2b] to-[#14583c] text-white p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <Logo subtitle="Crea tu origen y construye tu futuro..." />

            <div className="space-y-2.5 pt-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                Sistema de Gestión Inmobiliaria
              </span>
              <h1 className="text-2xl sm:text-3xl font-black leading-tight text-white">
                Control Integral de Urbanizaciones y Ventas
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
                Accede con tu cuenta autorizada para gestionar terrenos, propiedades, clientes y planes de pago.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-4 border-t border-emerald-400/20">
            <p className="font-serif-brand text-xs italic text-amber-200/95">
              &ldquo;Más que terrenos... creamos tu futuro.&rdquo;
            </p>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Iniciar Sesión
              </h2>
              <p className="text-sm text-slate-500 font-medium mt-1">
                Ingresa tus credenciales para acceder al panel de gestión.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Usuario
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Ingresa tu usuario"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg('');
                    }}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-700 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Ingresa tu contraseña"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    className="w-full pl-10 pr-11 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-700 focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-[#072a1b] to-[#155e40] hover:from-[#051e13] hover:to-[#0d3f2b] disabled:opacity-60 text-white font-black text-sm rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                <span>{isSubmitting ? 'Verificando acceso...' : 'Ingresar al Sistema'}</span>
              </button>
            </form>

            <p className="text-[11px] text-slate-400 text-center pt-2">
              Inmobiliaria Nuevas Raíces &bull; Acceso controlado por perfil de usuario
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
