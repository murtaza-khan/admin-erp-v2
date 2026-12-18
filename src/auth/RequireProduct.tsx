import { useState, type FormEvent, type ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { PlugZap } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Button, Card, ErrorBox, Field, Input } from '@/components/ui';
import { ERP_API_URL } from '@/products/erp/api';

/** Small sign-in card for a product the operator is not connected to yet. */
function ConnectForm({ product, hint, onSubmit }: { product: string; hint: ReactNode; onSubmit: (email: string, password: string) => Promise<string | null> }) {
  const { operator } = useAuth();
  const [email, setEmail] = useState(operator?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(await onSubmit(email.trim(), password));
    setBusy(false);
  }

  return (
    <div className="max-w-md mx-auto mt-10">
      <Card title={<span className="flex items-center gap-2"><PlugZap size={18} /> Connect {product}</span>}>
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-600">{hint}</p>
          <Field label="Operator email">
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Connecting…' : `Sign in to ${product}`}</Button>
        </form>
      </Card>
    </div>
  );
}

/** Route wrapper: ERP pages need an ERP operator session. */
export function RequireErp() {
  const { erp, signInErp } = useAuth();
  if (erp) return <Outlet />;
  return (
    <ConnectForm
      product="ERP-Ecom"
      hint={<>You are not signed in to the ERP operator API (<code className="text-xs">{ERP_API_URL}</code>). ERP operator accounts are separate from Hisabix ones.</>}
      onSubmit={signInErp}
    />
  );
}

/** Route wrapper: Hisabix pages need a Hisabix operator session. */
export function RequireHisabix() {
  const { hisabixOperator, signInHisabix } = useAuth();
  if (hisabixOperator) return <Outlet />;
  return <ConnectForm product="Hisabix" hint="You are not signed in to Hisabix. Use your Hisabix operator login." onSubmit={signInHisabix} />;
}

export function OwnerOnly({ isOwner, children }: { isOwner: boolean; children: ReactNode }) {
  if (isOwner) return <>{children}</>;
  return <ErrorBox>Only an owner operator can open this page.</ErrorBox>;
}
