import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { getEscrowConfig, confirmDeal, refundDeal } from "../lib/escrow";
import { useToast } from "../components/Toast";
import { useWallet } from "../context/WalletContext";
import { PageLoader, SectionHeader, shortAddr } from "../components/common";
import { ShieldCheck, Lock, CheckCircle2, RotateCcw, ExternalLink, AlertTriangle, Handshake } from "lucide-react";

const STEPS = [
  { icon: Lock, title: "Buyer deposits", desc: "Funds are locked in the VelvetEscrow smart contract on Sepolia." },
  { icon: Handshake, title: "Both confirm", desc: "Buyer and seller each confirm the deal was completed." },
  { icon: CheckCircle2, title: "Auto-release", desc: "The contract releases ETH to the seller once both confirm." },
];

export default function Escrow() {
  const [cfg, setCfg] = useState(null);
  const [deals, setDeals] = useState([]);
  const [busy, setBusy] = useState(null);
  const { push } = useToast();
  const { address } = useWallet();

  const load = async () => {
    const [c, d] = await Promise.all([getEscrowConfig(), api.get("/escrow/deals")]);
    setCfg(c);
    setDeals(d.data);
  };
  useEffect(() => { load(); }, []);

  const act = async (deal, kind) => {
    setBusy(deal.id + kind);
    try {
      let txHash;
      if (kind === "confirm") txHash = await confirmDeal(cfg, deal.onchain_id);
      else txHash = await refundDeal(cfg, deal.onchain_id);
      const both = kind === "confirm" && ((address === deal.buyer && deal.seller_confirmed) || (address === deal.seller && deal.buyer_confirmed));
      const state = kind === "refund" ? "Refunded" : both ? "Released" : "Awaiting";
      await api.patch(`/escrow/deals/${deal.id}`, { state, tx_hash: txHash });
      push(kind === "refund" ? "Refund executed on-chain" : "Confirmation recorded on-chain", "success");
      load();
    } catch (e) {
      push(e?.reason || e?.message || "Transaction failed", "error");
    }
    setBusy(null);
  };

  if (!cfg) return <PageLoader />;

  const badge = (s) => ({
    Awaiting: "text-gold border-gold/40 bg-gold/10",
    Released: "text-green-400 border-green-500/40 bg-green-500/10",
    Refunded: "text-crimson border-crimson/40 bg-crimson/10",
  }[s] || "text-slate-400 border-white/20");

  return (
    <div className="max-w-4xl mx-auto">
      <SectionHeader
        eyebrow="Trustless"
        title="Escrow Center"
        subtitle="Real on-chain escrow on Sepolia. Funds lock in a smart contract and release only when both parties confirm."
      />

      {cfg.deployed ? (
        <div className="glass rounded-xl p-4 mb-6 flex items-center gap-3 border border-green-500/30" data-testid="escrow-status-deployed">
          <ShieldCheck className="w-5 h-5 text-green-400 shrink-0" />
          <div className="text-sm">
            <span className="text-slate-300">Escrow contract live at </span>
            <a href={`https://sepolia.etherscan.io/address/${cfg.address}`} target="_blank" rel="noreferrer" className="font-mono text-cyan hover:underline">
              {shortAddr(cfg.address)} <ExternalLink className="w-3 h-3 inline" />
            </a>
          </div>
        </div>
      ) : (
        <div className="glass rounded-xl p-4 mb-6 flex items-start gap-3 border border-gold/30" data-testid="escrow-status-pending">
          <AlertTriangle className="w-5 h-5 text-gold shrink-0 mt-0.5" />
          <p className="text-sm text-slate-300">
            The escrow smart contract isn't deployed yet. Fund the deployer wallet with Sepolia test ETH and deploy to activate on-chain escrow. Everything below is ready and will go live automatically.
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.div key={s.title} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="glass gold-border rounded-2xl p-5">
              <div className="w-10 h-10 rounded-xl bg-gold/10 border border-gold/25 flex items-center justify-center mb-3">
                <Icon className="w-5 h-5 text-gold" />
              </div>
              <p className="text-xs font-mono text-gold/70 mb-1">STEP {i + 1}</p>
              <h3 className="font-display font-bold">{s.title}</h3>
              <p className="text-slate-400 text-sm mt-1">{s.desc}</p>
            </motion.div>
          );
        })}
      </div>

      <h3 className="font-display text-xl font-bold mb-4">My Escrow Deals</h3>
      {deals.length === 0 ? (
        <div className="glass gold-border rounded-2xl p-10 text-center" data-testid="escrow-empty">
          <Lock className="w-10 h-10 text-gold mx-auto mb-3" />
          <p className="text-slate-400">No escrow deals yet. Start one from a Classifieds listing with "Pay via Escrow".</p>
        </div>
      ) : (
        <div className="space-y-4">
          {deals.map((d) => {
            const role = d.buyer === address ? "Buyer" : "Seller";
            const canAct = cfg.deployed && d.state === "Awaiting" && d.onchain_id != null;
            return (
              <div key={d.id} className="glass gold-border rounded-2xl p-5" data-testid="escrow-deal-row">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p className="font-semibold">{d.title || d.ref}</p>
                    <p className="text-xs text-slate-500 font-mono mt-1">
                      {role} · buyer {shortAddr(d.buyer)} · seller {shortAddr(d.seller)}
                    </p>
                  </div>
                  <span className={`text-xs px-3 py-1 rounded-full border ${badge(d.state)}`}>{d.state}</span>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <span className="font-mono text-gold text-lg">{d.amount} ETH</span>
                  <div className="flex gap-2">
                    <button onClick={() => act(d, "confirm")} disabled={!canAct || busy} className="btn-gold rounded-full px-4 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-40" data-testid="escrow-confirm-button">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                    </button>
                    <button onClick={() => act(d, "refund")} disabled={!canAct || busy} className="btn-ghost rounded-full px-4 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-40" data-testid="escrow-refund-button">
                      <RotateCcw className="w-3.5 h-3.5" /> Refund
                    </button>
                  </div>
                </div>
                {d.tx_hash && (
                  <a href={`https://sepolia.etherscan.io/tx/${d.tx_hash}`} target="_blank" rel="noreferrer" className="text-xs font-mono text-cyan hover:underline mt-2 inline-block">
                    View deposit tx <ExternalLink className="w-3 h-3 inline" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
