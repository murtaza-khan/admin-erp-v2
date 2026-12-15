import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { hisabix, type Operator } from '@/products/hisabix/api';

interface AuthState {
  loading: boolean;
  session: Session | null;
  operator: Operator | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // A signed-in user is only let in if the server says they are an operator.
  async function loadOperator(s: Session | null) {
    setSession(s);
    if (!s) {
      setOperator(null);
      setLoading(false);
      return;
    }
    try {
      setOperator(await hisabix.me());
      setError(null);
    } catch (e) {
      setOperator(null);
      setError(e instanceof Error ? e.message : 'Not allowed');
      await supabase.auth.signOut();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadOperator(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setOperator(null);
      } else if (event === 'TOKEN_REFRESHED') {
        setSession(s);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value: AuthState = {
    loading,
    session,
    operator,
    error,
    async signIn(email, password) {
      setError(null);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message === 'Invalid login credentials' ? 'Wrong email or password' : error.message);
        return;
      }
      setLoading(true);
      await loadOperator(data.session);
    },
    async signOut() {
      await supabase.auth.signOut();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
