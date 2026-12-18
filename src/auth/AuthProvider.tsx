import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { hisabix, type Operator } from '@/products/hisabix/api';
import { erp, erpSession, type ErpSession } from '@/products/erp/api';

/**
 * Two products, two operator sessions, one login form:
 * - Hisabix: Supabase Auth on the Hisabix project + `operators` table (checked by the `admin` function).
 * - ERP: `/operator/auth/login` on the ERP API (its own operator accounts and token).
 * Signing in tries both with the same email/password; the panel is usable if at least one works.
 */
interface AuthState {
  loading: boolean;
  session: Session | null;
  /** Hisabix operator (null when not signed in to Hisabix). */
  hisabixOperator: Operator | null;
  erp: ErpSession | null;
  /** Whoever is signed in, for the sidebar footer: Hisabix profile first, else ERP. */
  operator: Operator | null;
  error: string | null;
  signingIn: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInHisabix: (email: string, password: string) => Promise<string | null>;
  signInErp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Failed');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [hisabixOperator, setHisabixOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // True while a sign-in is in flight. The app stays on the login page until
  // BOTH products have answered: otherwise the faster one (usually ERP)
  // switches the screen and the slower one's result arrives unnoticed.
  const [signingIn, setSigningIn] = useState(false);
  const erpS = useSyncExternalStore(erpSession.subscribe, erpSession.get);

  /** A signed-in Supabase user is only accepted if the server says they are an operator. Returns an error message or null. */
  async function loadHisabix(s: Session | null): Promise<string | null> {
    setSession(s);
    if (!s) {
      setHisabixOperator(null);
      return null;
    }
    try {
      setHisabixOperator(await hisabix.me());
      return null;
    } catch (e) {
      setHisabixOperator(null);
      await supabase.auth.signOut();
      return msg(e);
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      await loadHisabix(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setHisabixOperator(null);
      } else if (event === 'TOKEN_REFRESHED') {
        setSession(s);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signInHisabix(email: string, password: string): Promise<string | null> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message === 'Invalid login credentials' ? 'Wrong email or password' : error.message;
    return loadHisabix(data.session);
  }

  async function signInErp(email: string, password: string): Promise<string | null> {
    try {
      await erp.login(email, password);
      return null;
    } catch (e) {
      return msg(e);
    }
  }

  const value: AuthState = {
    loading,
    session,
    hisabixOperator,
    erp: erpS,
    operator:
      hisabixOperator ??
      (erpS ? { name: erpS.operator.name, email: erpS.operator.email, role: erpS.operator.role } : null),
    error,
    signInHisabix,
    signInErp,
    signingIn,
    async signIn(email, password) {
      setError(null);
      setSigningIn(true);
      try {
        const [h, e] = await Promise.all([signInHisabix(email, password), signInErp(email, password)]);
        if (h && e) setError(`Hisabix: ${h}. ERP: ${e}.`);
      } finally {
        setSigningIn(false);
      }
    },
    async signOut() {
      erp.logout();
      await supabase.auth.signOut();
      setSession(null);
      setHisabixOperator(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
