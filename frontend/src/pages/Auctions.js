import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getEscrowConfig, createDeal } from "../lib/escrow";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader, VerifiedBadge } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Gavel, Clock, Users, TrendingUp, Lock } from "lucide-react";

function BidModal({ auction, onClose, onBid }) {
  const min = +(auction.current_bid + 0.01).toFixed(3);
  const [amount, setAmount] = useState(min);
  const [busy, setBusy] = useState(false);

  return (
    <div className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="glass gold-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}
        data-testid="bid-modal"
      >
        <h3 className="font-display text-xl font-bold mb-1">Place a Bid</h3>
        <p className="text-slate-400 text-sm mb-4">{auction.title}</p>
        <div className="glass rounded-xl p-4 mb-4 flex justify-between items-center">
          <span className="text-slate-400 text-sm">Current bid</span>
          <span className="font-mono text-gold text-lg">{auction.current_bid} {auction.currency}</span>
        </div>
        <label className="text-xs uppercase tracking-widest font-mono text-gold/80">Your bid ({auction.currency})</label>
        <input
          type="number" step="0.01" min={min} value={amount}
          onChange={(e) => setAmount(parseFloat(e.target.value))}
          className="w-full bg-black/30 rounded-xl px-4 py-3 mt-2 mb-4 font-mono outline-none border border-white/10 focus:border-gold/40"
          data-testid="place-bid-input"
        />
        <p className="text-xs text-slate-500 mb-4">Minimum bid: {min} {auction.currency}</p>
        <div className="flex gap-3">
          <button onClick={onClose} className="btn-ghost rounded-xl px-4 py-2.5 flex-1" data-testid="bid-cancel-button">Cancel</button>
          <button
            disabled={busy}
            onClick={async () => { setBusy(true); await onBid(auction, amount); setBusy(false); }}
            className="btn-gold rounded-xl px-4 py-2.5 flex-1"
            data-testid="place-bid-submit-button"
          >
            {busy ? "Bidding…" : "Confirm Bid"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function Auctions() {
  const [auctions, setAuctions] = useState(null);
  const [active, setActive] = useState(null);
  const [escrowCfg, setEscrowCfg] = useState({ deployed: false });
  const [securing, setSecuring] = useState(null);
  const { push } = useToast();
  const { refreshUser } = useWallet();
  const navigate = useNavigate();

  const load = async () => setAuctions((await api.get("/auctions")).data);
  useEffect(() => { load(); getEscrowConfig().then(setEscrowCfg).catch(() => {}); }, []);

  const bid = async (auction, amount) => {
    try {
      const { data } = await api.post(`/auctions/${auction.id}/bid`, { amount });
      push(`Bid placed! You're now top bidder at ${data.current_bid} ${auction.currency}`, "success");
      setActive(null);
      refreshUser();
      load();
    } catch (e) {
      push(e?.response?.data?.detail || "Bid failed", "error");
    }
  };

  const secureWithEscrow = async (a) => {
    if (!escrowCfg.deployed) {
      push("On-chain escrow is being activated — deployer wallet needs Sepolia funds. Try again soon.", "info");
      return;
    }
    if (!window.ethereum) {
      push("Connect MetaMask (with Sepolia ETH) to lock your booking in escrow.", "info");
      return;
    }
    if (!a.host_address) {
      push("This host hasn't linked an on-chain wallet yet, so escrow isn't available for this auction.", "info");
      return;
    }
    setSecuring(a.id);
    try {
      const { txHash, onchainId } = await createDeal(escrowCfg, a.host_address, a.current_bid, a.id);
      await api.post("/escrow/deals", { ref: a.id, title: a.title, seller: a.host_address, amount: a.current_bid, onchain_id: onchainId, tx_hash: txHash });
      push("Booking funds locked in escrow! See the Escrow Center.", "success");
      navigate("/escrow");
    } catch (e) {
      push(e?.reason || e?.message || "Escrow deposit failed", "error");
    }
    setSecuring(null);
  };

  if (!auctions) return <PageLoader />;

  return (
    <div>
      <SectionHeader
        eyebrow="Live Bidding"
        title="Virtual Time Auctions"
        subtitle="Bid crypto to win exclusive 1-on-1 virtual time — dates, consults & sessions with real people."
      />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        {auctions.map((a) => (
          <motion.div key={a.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden card-hover" data-testid="auction-card">
            <div className="relative h-44">
              <img src={a.avatar} alt={a.host} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
              <span className="absolute top-3 right-3 glass rounded-full px-3 py-1 text-xs flex items-center gap-1.5 text-crimson">
                <Clock className="w-3.5 h-3.5" /> {a.hours_left}h left
              </span>
              <div className="absolute bottom-3 left-4 flex items-center gap-1.5">
                <Link to={`/creator/${encodeURIComponent(a.host)}`} className="font-display font-bold text-lg hover:text-gold transition-colors" data-testid="auction-host-link">{a.host}</Link>
                <VerifiedBadge show={a.verified} />
              </div>
            </div>
            <div className="p-5">
              <h3 className="font-semibold">{a.title}</h3>
              <p className="text-slate-400 text-sm mt-1 line-clamp-2">{a.desc}</p>
              <div className="flex items-center justify-between mt-4">
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-widest font-mono">Current bid</p>
                  <p className="font-mono text-gold text-xl">{a.current_bid} {a.currency}</p>
                </div>
                <div className="text-right text-xs text-slate-400">
                  <p className="flex items-center gap-1 justify-end"><Users className="w-3.5 h-3.5" /> {a.bids_count} bids</p>
                  <p className="flex items-center gap-1 justify-end mt-1 font-mono"><TrendingUp className="w-3.5 h-3.5 text-cyan" /> {a.top_bidder}</p>
                </div>
              </div>
              <button onClick={() => setActive(a)} className="btn-gold rounded-xl w-full py-2.5 mt-4 flex items-center justify-center gap-2" data-testid="auction-bid-button">
                <Gavel className="w-4 h-4" /> Place Bid
              </button>
              <button onClick={() => secureWithEscrow(a)} disabled={securing === a.id} className="btn-ghost rounded-xl w-full py-2 mt-2 flex items-center justify-center gap-2 text-xs" data-testid="auction-escrow-button">
                <Lock className="w-3.5 h-3.5 text-gold" /> {securing === a.id ? "Locking funds…" : "Secure booking with Escrow"}
              </button>
            </div>
          </motion.div>
        ))}
      </div>
      {active && <BidModal auction={active} onClose={() => setActive(null)} onBid={bid} />}
    </div>
  );
}
