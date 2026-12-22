import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import {
  addFavorite,
  getMyAccount,
  listFavorites,
  removeFavorite,
  setUpMyAccount,
  type GetMyAccountOutput,
} from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";

export type Account = GetMyAccountOutput;
export type Role = "owner" | "business";

interface AccountContextValue {
  session: Session | null;
  /** True until the saved session and, when there is one, its account have been read. */
  loading: boolean;
  account: Account | null;
  /** Signed in, but the person has not said yet whether they are a business or an owner. */
  needsRole: boolean;
  chooseRole: (role: Role) => Promise<void>;
  reload: () => Promise<void>;
  favoriteIds: ReadonlySet<string>;
  /** Saves or removes at once; returns false and restores the heart when the change fails. */
  toggleFavorite: (billboardId: string) => Promise<boolean>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

function metadataText(session: Session, key: string): string | undefined {
  const value: unknown = session.user.user_metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { session, loading: sessionLoading } = useSession();
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<ReadonlySet<string>>(new Set());
  const userId = session?.user.id ?? null;
  const latest = useRef(0);

  const load = useCallback(async (current: Session) => {
    const request = ++latest.current;
    try {
      let next = await getMyAccount();
      const role = metadataText(current, "role");
      // A person who chose their role while signing up gets it on their first session.
      if (!next.role && !next.isAdmin && (role === "owner" || role === "business")) {
        const fullName = metadataText(current, "full_name") ?? metadataText(current, "name");
        const companyName = metadataText(current, "company_name");
        next = await setUpMyAccount({
          role,
          ...(fullName ? { fullName } : null),
          ...(companyName ? { companyName } : null),
        });
      }
      if (request !== latest.current) return;
      setAccount(next);
      if (next.role === "business") {
        const { billboards } = await listFavorites();
        if (request === latest.current) setFavoriteIds(new Set(billboards.map((billboard) => billboard.id)));
      }
    } catch {
      // The screens that need the account show their own retry; a failed read leaves it unknown.
      if (request === latest.current) setAccount(null);
    }
  }, []);

  useEffect(() => {
    if (!session || !userId) {
      latest.current++;
      setAccount(null);
      setFavoriteIds(new Set());
      return;
    }
    setAccountLoading(true);
    void load(session).finally(() => setAccountLoading(false));
    // Only a different person reloads the account, not every token refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, load]);

  const reload = useCallback(async () => {
    if (session) await load(session);
  }, [load, session]);

  const chooseRole = useCallback(
    async (role: Role) => {
      if (!session) return;
      const fullName = metadataText(session, "full_name") ?? metadataText(session, "name");
      setAccount(await setUpMyAccount({ role, ...(fullName ? { fullName } : null) }));
    },
    [session],
  );

  const toggleFavorite = useCallback(
    async (billboardId: string) => {
      const saved = favoriteIds.has(billboardId);
      const apply = (add: boolean) =>
        setFavoriteIds((current) => {
          const next = new Set(current);
          if (add) next.add(billboardId);
          else next.delete(billboardId);
          return next;
        });
      apply(!saved);
      try {
        if (saved) await removeFavorite({ billboardId });
        else await addFavorite({ billboardId });
        return true;
      } catch {
        apply(saved);
        return false;
      }
    },
    [favoriteIds],
  );

  const value = useMemo<AccountContextValue>(
    () => ({
      session,
      loading: sessionLoading || (Boolean(session) && accountLoading && !account),
      account,
      needsRole: Boolean(session) && Boolean(account) && !account?.role && !account?.isAdmin,
      chooseRole,
      reload,
      favoriteIds,
      toggleFavorite,
    }),
    [session, sessionLoading, accountLoading, account, chooseRole, reload, favoriteIds, toggleFavorite],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount needs AccountProvider above it");
  return value;
}

/** Creates the account; with email confirmation on, the session arrives after the person confirms. */
export async function signUpWithEmail(input: {
  email: string;
  password: string;
  fullName: string;
  role: Role;
  companyName: string;
}): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: "https://maddi.com.mx/",
      data: { full_name: input.fullName, role: input.role, company_name: input.companyName || null },
    },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: "https://maddi.com.mx/reset-password",
  });
  if (error) throw error;
}
