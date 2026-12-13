"use client";

import { useEffect, useState, type ComponentPropsWithoutRef } from "react";
import { useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  value: number;
  startValue?: number;
  decimalPlaces?: number;
  prefix?: string;
}

function formatNumber(val: number, decimalPlaces: number, prefix: string): string {
  const rounded =
    decimalPlaces > 0 ? Number(val.toFixed(decimalPlaces)) : Math.round(val);
  return `${prefix}${Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(rounded)}`;
}

/** Deterministic cubic-out financial figure ticker (no spring overshoot or decimal drift). */
export function NumberTicker({
  value,
  startValue,
  className,
  decimalPlaces = 0,
  prefix = "",
  ...props
}: NumberTickerProps) {
  const shouldReduceMotion = useReducedMotion();
  const initialStart = startValue ?? value;
  const [displayValue, setDisplayValue] = useState<number>(
    shouldReduceMotion ? value : initialStart,
  );

  useEffect(() => {
    if (shouldReduceMotion || startValue === undefined || startValue === value) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const durationMs = 260;
    const origin = startValue;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - (1 - elapsed) ** 3;
      setDisplayValue(origin + (value - origin) * eased);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, startValue, shouldReduceMotion]);

  return (
    <span
      className={cn(
        "tabular-mono inline-block tracking-tight text-[var(--color-text-primary)]",
        className,
      )}
      {...props}
    >
      {formatNumber(displayValue, decimalPlaces, prefix)}
    </span>
  );
}
