import React from "react";
import { Loader2, Verified } from "lucide-react";

export const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");

export function Spinner({ className = "" }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}

export function PageLoader() {
  return (
    <div className="flex items-center justify-center py-32 text-gold">
      <Loader2 className="w-8 h-8 animate-spin" />
    </div>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, right }) {
  return (
    <div className="flex items-end justify-between mb-8 gap-4 flex-wrap">
      <div>
        {eyebrow && <p className="text-xs uppercase tracking-[0.25em] font-mono text-gold/90 mb-2">{eyebrow}</p>}
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="text-slate-400 mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function VerifiedBadge({ show }) {
  if (!show) return null;
  return (
    <span className="inline-flex items-center gap-1 text-cyan text-xs" title="Verified">
      <Verified className="w-3.5 h-3.5" />
    </span>
  );
}

export function Money({ amount, currency }) {
  return (
    <span className="font-mono text-gold">
      {amount} <span className="text-gold/70">{currency}</span>
    </span>
  );
}
