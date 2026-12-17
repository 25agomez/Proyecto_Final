import { useState, type FormEvent } from 'react';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/auth/authStore';
import { AlertIcon, ContainerIcon } from '@/components/ui/Icons';

const DEV_ACCOUNTS = [
  { username: 'operador', label: 'Operador de puerta' },
  { username: 'supervisor', label: 'Supervisor' },
  { username: 'admin', label: 'Administrador' },
  { username: 'auditor', label: 'Auditor' },
] as const;

export function LoginPage() {
  const loginWithDevAccount = useAuthStore((state) => state.loginWithDevAccount);
  const loginWithBearerToken = useAuthStore((state) => state.loginWithBearerToken);
  const authNotice = useAuthStore((state) => state.authNotice);
  const clearNotice = useAuthStore((state) => state.clearNotice);

  const [mode, setMode] = useState<'credentials' | 'token'>('credentials');
  const [username, setUsername] = useState('operador');
  const [password, setPassword] = useState('operador');
  const [rawToken, setRawToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearNotice();
    setErrorMessage(null);

    if (!username.trim() || !password) {
      setErrorMessage('Ingresá usuario y contraseña para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithDevAccount(username, password);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.detail);
      } else {
        setErrorMessage('No se pudo iniciar sesión en el servidor.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleTokenSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearNotice();
    setErrorMessage(null);

    const cleaned = rawToken.replace(/^Bearer\s+/i, '').trim();
    if (!cleaned || cleaned.split('.').length < 3) {
      setErrorMessage('Pegá un token JWT válido (formato encabezado.carga.firma).');
      return;
    }
    loginWithBearerToken(cleaned);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-surface-border bg-surface p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-500/15 text-blue-300">
            <ContainerIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-100">LogisticaPortuaria CR</h1>
            <p className="text-xs text-slate-400">
              Sistema Inteligente de Gestión de Patios Logísticos
            </p>
          </div>
        </div>

        {(authNotice || errorMessage) && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{errorMessage ?? authNotice}</span>
          </div>
        )}

        <div className="mt-6 flex rounded-lg border border-surface-border bg-slate-950 p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('credentials');
              setErrorMessage(null);
            }}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium transition ${
              mode === 'credentials'
                ? 'bg-surface-muted text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Usuario y contraseña
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('token');
              setErrorMessage(null);
            }}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium transition ${
              mode === 'token'
                ? 'bg-surface-muted text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Token JWT
          </button>
        </div>

        {mode === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="username" className="block text-xs font-medium text-slate-300">
                Usuario
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                placeholder="operador"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300">
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Autenticando...' : 'Iniciar sesión'}
            </button>

            <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-slate-300">
                Cuentas del perfil de desarrollo (<code className="text-blue-300">dev</code>) vía{' '}
                <code className="text-slate-400">POST /api/v1/auth/token</code>:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DEV_ACCOUNTS.map((account) => (
                  <button
                    key={account.username}
                    type="button"
                    onClick={() => {
                      setUsername(account.username);
                      setPassword(account.username);
                    }}
                    className="rounded-md border border-surface-border bg-surface px-2 py-1 text-[11px] text-slate-300 transition hover:border-blue-500/50 hover:text-blue-200"
                    title={`Completar credenciales de ${account.label}`}
                  >
                    {account.username}
                  </button>
                ))}
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleTokenSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="bearer-token" className="block text-xs font-medium text-slate-300">
                Token Bearer JWT (Keycloak / proveedor externo)
              </label>
              <textarea
                id="bearer-token"
                rows={4}
                value={rawToken}
                onChange={(e) => setRawToken(e.target.value)}
                placeholder="eyJhbGciOi..."
                className="mt-1.5 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Continuar con token
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
