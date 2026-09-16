import React, { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

export default function AgeGate({ onConfirm }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="fixed inset-0 z-[200] app-bg flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass gold-border rounded-3xl p-8 sm:p-10 max-w-md w-full text-center"
      >
        <div className="w-14 h-14 mx-auto rounded-2xl btn-gold flex items-center justify-center mb-6">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-extrabold mb-2">Adults Only — 18+</h2>
        <p className="text-slate-400 text-sm mb-6">
          VelvetVault contains mature content intended for adults only. By entering, you confirm you are at
          least 18 years old and consent to viewing adult-oriented material.
        </p>
        <label className="flex items-start gap-3 text-left text-sm text-slate-300 mb-6 cursor-pointer">
          <input
            type="checkbox"
            data-testid="age-gate-checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-1 accent-gold w-4 h-4"
          />
          <span>I confirm I am 18 years or older and agree to the Terms &amp; Privacy Policy.</span>
        </label>
        <button
          data-testid="age-gate-enter-button"
          disabled={!checked}
          onClick={onConfirm}
          className="btn-gold w-full rounded-xl py-3"
        >
          Enter VelvetVault
        </button>
        <p className="text-xs text-slate-600 mt-4 font-mono">Leave this site if you are under 18.</p>
      </motion.div>
    </div>
  );
}
