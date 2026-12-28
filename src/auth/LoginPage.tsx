import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Button, Field, Input } from '@/components/ui';

export function LoginPage() {
  const { signIn, error, erpCodeNeeded, submitErpCode, skipErpCode, hisabixOperator } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await signIn(email.trim(), password);
    setBusy(false);
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await submitErpCode(code.trim());
    setCode('');
    setBusy(false);
  }

  const shell = 'min-h-screen grid place-items-center p-6 bg-gradient-to-br from-brand-dark to-brand';
  const card = 'w-full max-w-sm bg-white rounded-2xl shadow-xl p-8 space-y-5';

  if (erpCodeNeeded) {
    return (
      <div className={shell}>
        <form onSubmit={submitCode} className={card}>
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-xl bg-brand-soft text-brand-dark grid place-items-center">
              <KeyRound />
            </div>
            <div>
              <h1 className="text-xl font-bold">Two-step login</h1>
              <p className="text-sm text-slate-500">ERP-Ecom asks for your code</p>
            </div>
          </div>
          <Field label="6-digit code" hint="From your authenticator app (Google Authenticator, Microsoft Authenticator…)">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              required
            />
          </Field>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : 'Continue'}
          </Button>
          <button type="button" className="w-full text-sm text-slate-500 hover:underline" onClick={skipErpCode}>
            {hisabixOperator ? 'Skip ERP — continue with Hisabix only' : 'Back'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className={shell}>
      <form onSubmit={submit} className={card}>
        <div className="flex items-center gap-3">
          <div className="size-11 rounded-xl bg-brand-soft text-brand-dark grid place-items-center">
            <ShieldCheck />
          </div>
          <div>
            <h1 className="text-xl font-bold">Omni Admin</h1>
            <p className="text-sm text-slate-500">Hisabix · ERP operators only</p>
          </div>
        </div>
        <Field label="Email">
          <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <p className="text-xs text-slate-500">Signs in to Hisabix and ERP-Ecom together. If your login exists in only one, you get that one.</p>
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
