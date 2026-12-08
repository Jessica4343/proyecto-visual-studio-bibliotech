import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Globe, KeyRound, Loader2, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../lib/utils';
import { loginSchema } from '../../schemas/bibliogestSchemas';
import { authService } from '../../services/authService';
import { validateIdentification } from '../../utils/validators';
import { SupabaseSetupNotice } from '../../components/ui/UiPrimitives';

const registerReaderSchema = z.object({
  fullName: z.string().trim().min(3, 'Ingresa tu nombre completo.'),
  identification: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      const check = validateIdentification(v);
      if (!check.isValid) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: check.message || 'Identificación inválida.' });
      }
    }),
  email: z.string().trim().email('Ingresa un correo válido.'),
  phone: z.string().trim().min(7, 'Teléfono inválido.'),
  address: z.string().trim().min(5, 'Dirección obligatoria.'),
  password: z
    .string()
    .min(8, 'Mínimo 8 caracteres.')
    .regex(/[A-Z]/, 'Incluye al menos una mayúscula.')
    .regex(/[0-9]/, 'Incluye al menos un número.'),
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterReaderForm = z.infer<typeof registerReaderSchema>;

export function LoginPage() {
  const { isConfigured, profile, role, login, refreshSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterReaderForm>({
    resolver: zodResolver(registerReaderSchema),
    defaultValues: { fullName: '', identification: '', email: '', phone: '', address: '', password: '' },
  });

  if (profile && role) {
    return <Navigate to={authService.getDefaultRouteForRole(role)} replace />;
  }

  const onLogin = async (values: LoginForm) => {
    setSubmitting(true);
    try {
      const loggedProfile = await login(values.email, values.password);
      showToast(`Bienvenido, ${loggedProfile.full_name}`, 'success');
      navigate(authService.getDefaultRouteForRole(loggedProfile.role_id), { replace: true });
    } catch (err) {
      showToast('Error al iniciar sesión', 'error', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const onRegisterReader = async (values: RegisterReaderForm) => {
    setSubmitting(true);
    try {
      const result = await authService.registerReaderAccount({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
        identification: values.identification,
        phone: values.phone,
        address: values.address,
        readerType: 'publico_general',
      });

      if (result.session) {
        await refreshSession();
        showToast('Cuenta de Lector registrada exitosamente', 'success');
        navigate('/catalogo', { replace: true });
      } else {
        showToast(
          'Registro recibido',
          'info',
          'Revisa tu correo electrónico para confirmar tu cuenta antes de iniciar sesión.'
        );
        setMode('login');
      }
    } catch (err) {
      showToast('No se pudo completar el registro', 'error', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-biblio-950 via-biblio-900 to-biblio-800 flex flex-col justify-center py-10 px-4">
      <div className="max-w-5xl w-full mx-auto">
        {!isConfigured && <SupabaseSetupNotice />}

        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white shadow-soft-lg border border-biblio-800/20">
          {/* Panel Institucional Izquierdo */}
          <div className="lg:col-span-5 bg-biblio-900 text-white p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <div className="h-11 w-11 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
                  <BookOpen className="h-6 w-6 text-sky-300" />
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight">BiblioGest</h1>
                  <p className="text-xs text-sky-200">Sistema Integral de Biblioteca</p>
                </div>
              </div>

              <h2 className="text-2xl font-bold leading-snug">
                Control bibliográfico, circulación y reservas en un solo lugar.
              </h2>
              <p className="text-sm text-sky-100/80 mt-3 leading-relaxed">
                Plataforma profesional conectada a PostgreSQL y Supabase Auth con control de acceso por roles (Administrador, Bibliotecario y Lector).
              </p>

              <div className="mt-8 space-y-3 text-xs text-sky-100/90">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-sky-300 shrink-0" />
                  <span>Políticas RLS por rol directamente en PostgreSQL</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Globe className="h-4 w-4 text-sky-300 shrink-0" />
                  <span>Consulta pública del catálogo sin requerir sesión</span>
                </div>
              </div>
            </div>

            <div className="pt-8 mt-8 border-t border-biblio-800">
              <Link
                to="/catalogo"
                className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                <Globe className="h-4 w-4" />
                Explorar Catálogo Público
              </Link>
            </div>
          </div>

          {/* Formulario de Acceso Derecho */}
          <div className="lg:col-span-7 p-6 sm:p-10">
            <div className="flex gap-2 rounded-xl bg-slate-100 p-1 mb-6">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-biblio-900 shadow-xs' : 'text-slate-600 hover:text-biblio-900'
                }`}
              >
                <LogIn className="h-4 w-4" /> Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'register' ? 'bg-white text-biblio-900 shadow-xs' : 'text-slate-600 hover:text-biblio-900'
                }`}
              >
                <UserPlus className="h-4 w-4" /> Registro de Lector
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-biblio-900">Acceso al sistema</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ingresa tus credenciales institucionales o de lector.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    {...loginForm.register('email')}
                    placeholder="usuario@biblioteca.ec"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-biblio-600 focus:outline-none focus:ring-2 focus:ring-biblio-600/20"
                  />
                  {loginForm.formState.errors.email && (
                    <p className="text-xs text-rose-600 mt-1">{loginForm.formState.errors.email.message}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Contraseña</label>
                    <Link
                      to="/recuperar-clave"
                      className="text-xs font-medium text-biblio-600 hover:underline flex items-center gap-1"
                    >
                      <KeyRound className="h-3 w-3" /> ¿Olvidaste tu contraseña?
                    </Link>
                  </div>
                  <input
                    type="password"
                    {...loginForm.register('password')}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-biblio-600 focus:outline-none focus:ring-2 focus:ring-biblio-600/20"
                  />
                  {loginForm.formState.errors.password && (
                    <p className="text-xs text-rose-600 mt-1">{loginForm.formState.errors.password.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!isConfigured || submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-biblio-900 hover:bg-biblio-800 text-white font-semibold py-2.5 text-sm transition-colors disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Ingresar a BiblioGest
                </button>
              </form>
            ) : (
              <form onSubmit={registerForm.handleSubmit(onRegisterReader)} className="space-y-3.5">
                <div>
                  <h3 className="text-lg font-bold text-biblio-900">Crear cuenta de Lector</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    El registro público crea exclusivamente cuentas con rol Lector. Las cuentas de Bibliotecario y Administrador son gestionadas por el Administrador.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
                    <input
                      type="text"
                      {...registerForm.register('fullName')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {registerForm.formState.errors.fullName && (
                      <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.fullName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Cédula / Pasaporte</label>
                    <input
                      type="text"
                      {...registerForm.register('identification')}
                      placeholder="1710034065"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {registerForm.formState.errors.identification && (
                      <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.identification.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
                    <input
                      type="email"
                      {...registerForm.register('email')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {registerForm.formState.errors.email && (
                      <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.email.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
                    <input
                      type="text"
                      {...registerForm.register('phone')}
                      placeholder="+593 99 000 0000"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    {registerForm.formState.errors.phone && (
                      <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.phone.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección domiciliaria</label>
                  <input
                    type="text"
                    {...registerForm.register('address')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  {registerForm.formState.errors.address && (
                    <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.address.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contraseña</label>
                  <input
                    type="password"
                    {...registerForm.register('password')}
                    placeholder="Mín. 8 caracteres, 1 mayúscula y 1 número"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  {registerForm.formState.errors.password && (
                    <p className="text-xs text-rose-600 mt-1">{registerForm.formState.errors.password.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!isConfigured || submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-biblio-600 hover:bg-biblio-700 text-white font-semibold py-2.5 text-sm transition-colors disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Registrarme como Lector
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
