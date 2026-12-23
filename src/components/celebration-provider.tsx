"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2 } from "lucide-react";

interface Pop {
  id: number;
  xp: number;
  label: string;
}

type Celebrate = (xp: number, label?: string) => void;

const CelebrationContext = createContext<Celebrate>(() => {});

/** Call `celebrate(xp, "Task done")` when something is completed. */
export function useCelebrate(): Celebrate {
  return useContext(CelebrationContext);
}

/**
 * A short "+XP" pop when something is completed. With reduced motion it only
 * fades; screen readers hear it through the polite live region.
 */
export function CelebrationProvider({ children }: { children: React.ReactNode }) {
  const [pops, setPops] = useState<Pop[]>([]);
  const nextId = useRef(0);
  const reduceMotion = useReducedMotion();

  const celebrate = useCallback<Celebrate>((xp, label = "Nice work") => {
    const id = nextId.current++;
    setPops((p) => [...p, { id, xp, label }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1800);
  }, []);

  const value = useMemo(() => celebrate, [celebrate]);

  return (
    <CelebrationContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 md:bottom-8"
      >
        <AnimatePresence>
          {pops.map((p) => (
            <motion.div
              key={p.id}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.9 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className="flex items-center gap-2 rounded-xl border-b-4 border-success-edge bg-success px-4 py-2 font-bold text-success-foreground"
            >
              <CheckCircle2 className="size-5" aria-hidden />
              <span>
                {p.label} +{p.xp} XP
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </CelebrationContext.Provider>
  );
}
