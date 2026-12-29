"use client";

import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from "react";

export const TopbarActionContext = createContext<((node: ReactNode) => void) | null>(
  null,
);

export function TopbarAction({ children }: { children: ReactNode }) {
  const setAction = useContext(TopbarActionContext);

  useEffect(() => {
    if (!setAction) {
      return;
    }
    setAction(children);
    return () => setAction(null);
  }, [children, setAction]);

  return null;
}
