import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading } from '@/components/ui';
import { erp } from './api';
import type { OperatorProfile, TwoFactorSetup } from './types';

const codeInput = (value: string, set: (v: string) => void) => (
  <Input
    inputMode="numeric"
    autoComplete="one-time-code"
    maxLength={6}
    value={value}
    onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
    placeholder="123456"
    required
  />
);

/** The signed-in operator's own two-step login for ERP-Ecom. */
export function SecurityPage() {
  const [me, setMe] = useState<OperatorProfile | null>(null);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    erp.me().then(setMe, (e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!setup) {
      setQr(null);
      return;
    }
    QRCode.toDataURL(setup.otpauthUrl, { width: 220, margin: 1 }).then(setQr, () => setQr(null));
  }, [setup]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      setSetup(await erp.startTwoFactor());
      setCode('');
    });

  const enable = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      setMe(await erp.enableTwoFactor(code));
      setSetup(null);
      setCode('');
      setDone('Two-step login is on. From now on, signing in asks for a code from your app.');
    });
  };

  const disable = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      setMe(await erp.disableTwoFactor(code));
      setCode('');
      setDone('Two-step login is off.');
    });
  };

  if (!me && !error) return <Loading />;

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="Security" subtitle={`Your own ERP-Ecom operator account${me ? ` — ${me.email}` : ''}.`} />
      {error && <ErrorBox>{error}</ErrorBox>}
      {done && <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">{done}</p>}

      {me && (
        <Card
          title={
            <span className="flex items-center gap-2">
              <KeyRound size={18} /> Two-step login
            </span>
          }
          actions={me.twoFactorEnabled ? <Badge tone="green">On</Badge> : <Badge tone="orange">Off</Badge>}
        >
          {me.twoFactorEnabled ? (
            <form onSubmit={disable} className="space-y-4">
              <p className="text-sm text-slate-600">
                Signing in asks for a 6-digit code from your authenticator app. To turn it off, enter a current code.
                Lost your phone? Another owner can reset it from the Operators page.
              </p>
              <Field label="Current code">{codeInput(code, setCode)}</Field>
              <Button type="submit" variant="secondary" disabled={busy || code.length !== 6}>
                <ShieldOff size={16} /> Turn off
              </Button>
            </form>
          ) : setup ? (
            <form onSubmit={enable} className="space-y-4">
              <ol className="text-sm text-slate-600 list-decimal pl-5 space-y-1">
                <li>Open Google Authenticator, Microsoft Authenticator or a similar app on your phone.</li>
                <li>Scan this QR code, or type the key below.</li>
                <li>Enter the 6-digit code the app shows.</li>
              </ol>
              <div className="flex flex-wrap items-center gap-6">
                {qr ? <img src={qr} alt="QR code for your authenticator app" className="size-[220px] rounded-lg border" /> : <Loading />}
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">Key (if you cannot scan)</div>
                  <code className="block text-sm font-mono break-all bg-slate-100 rounded px-2 py-1 select-all">
                    {setup.secret.replace(/(.{4})/g, '$1 ').trim()}
                  </code>
                </div>
              </div>
              <Field label="Code from the app">{codeInput(code, setCode)}</Field>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy || code.length !== 6}>
                  <ShieldCheck size={16} /> Turn on
                </Button>
                <Button type="button" variant="secondary" onClick={() => setSetup(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Protect the console with a code from your phone as well as your password. Recommended for every
                operator — this console can suspend and change every customer.
              </p>
              <Button onClick={start} disabled={busy}>
                <ShieldCheck size={16} /> Set up two-step login
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
