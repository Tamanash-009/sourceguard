"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { emptyState, reduce, type Action } from "@/domain/project";
import type { AppState, Project } from "@/domain/types";
import { createIndexedDbStore, type ProjectStore, type StoreKind } from "@/storage/store";

export type LoadStatus = "loading" | "ready" | "error";

export interface Notice {
  id: number;
  tone: "info" | "success" | "warning" | "error";
  message: string;
}

interface AppContextValue {
  state: AppState;
  status: LoadStatus;
  error: string | null;
  storeKind: StoreKind | null;
  persistenceWarning: string | null;
  activeProject: Project | null;
  dispatch: (action: Action) => void;
  notify: (message: string, tone?: Notice["tone"]) => void;
  notice: Notice | null;
  dismissNotice: () => void;
  retryLoad: () => void;
  now: () => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export interface AppProviderProps {
  children: ReactNode;
  /** Injected in tests; the app uses IndexedDB. */
  store?: ProjectStore;
  /** Injected in tests for stable timestamps. */
  clock?: () => string;
  /** Rendered instead of the children while the first read is in flight. */
  fallback?: ReactNode;
}

export function AppProvider({ children, store, clock, fallback = null }: AppProviderProps) {
  const storeRef = useRef<ProjectStore | null>(store ?? null);
  const [state, setState] = useState<AppState>(() => emptyState());
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [storeKind, setStoreKind] = useState<StoreKind | null>(store?.kind ?? null);
  const [persistenceWarning, setPersistenceWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const loadedRef = useRef(false);
  const noticeId = useRef(0);

  const now = useCallback(() => (clock ? clock() : new Date().toISOString()), [clock]);

  useEffect(() => {
    let cancelled = false;
    loadedRef.current = false;
    setStatus("loading");
    setError(null);

    async function load() {
      try {
        if (!storeRef.current) {
          storeRef.current = createIndexedDbStore();
          setStoreKind("indexeddb");
        }
        const loaded = await storeRef.current.load();
        if (cancelled) return;
        setState(loaded ?? emptyState());
        setStatus("ready");
        loadedRef.current = true;
      } catch (cause) {
        if (cancelled) return;
        const message =
          cause instanceof Error ? cause.message : "This browser refused access to local storage.";
        setError(message);
        setStatus("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (status !== "ready" || !loadedRef.current) return;
    const active = storeRef.current;
    if (!active) return;
    let cancelled = false;
    active.save(state).then(
      () => {
        if (!cancelled) setPersistenceWarning(null);
      },
      (cause: unknown) => {
        if (cancelled) return;
        setPersistenceWarning(
          cause instanceof Error
            ? `Changes are not being saved to this device: ${cause.message}`
            : "Changes are not being saved to this device.",
        );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [state, status]);

  const dispatch = useCallback(
    (action: Action) => {
      setState((current) => reduce(current, action, now()));
    },
    [now],
  );

  const notify = useCallback((message: string, tone: Notice["tone"] = "info") => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, tone, message });
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const retryLoad = useCallback(() => {
    storeRef.current = null;
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  const activeProject = useMemo(() => {
    if (!state.activeProjectId) return null;
    return state.projects.find((project) => project.id === state.activeProjectId) ?? null;
  }, [state.activeProjectId, state.projects]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      status,
      error,
      storeKind,
      persistenceWarning,
      activeProject,
      dispatch,
      notify,
      notice,
      dismissNotice,
      retryLoad,
      now,
    }),
    [
      state,
      status,
      error,
      storeKind,
      persistenceWarning,
      activeProject,
      dispatch,
      notify,
      notice,
      dismissNotice,
      retryLoad,
      now,
    ],
  );

  if (status === "loading" && fallback) return <>{fallback}</>;

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
