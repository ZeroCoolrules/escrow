import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { getEscrowConfig, createDeal } from "../lib/escrow";
import { useToast } from "../components/Toast";
import { useNavigate } from "react-router-dom";
import { PageLoader, SectionHeader, VerifiedBadge } from "../components/common";
import { MapPin, ShieldCheck, Plus, X, Lock } from "lucide-react";

const CATS = ["Companionship", "Experience", "Creative", "Events", "Travel"];

function Modal({ onClose, onCreate }) {
  const [form, setForm] = useState({ title: "", category: "Companionship", location: "", price: "", currency: "ETH", desc: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass gold-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()} data-testid="classified-modal">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-display text-xl font-bold">Post a Classified</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <input placeholder="Title" value={form.title} onChange={set("title")} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="classified-title-input" />
          <textarea placeholder="Description" value={form.desc} onChange={set("desc")} rows={2} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 resize-none" data-testid="classified-desc-input" />
          <input placeholder="Location" value={form.location} onChange={set("location")} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="classified-location-input" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={set("category")} className="bg-black/30 rounded-xl px-3 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="classified-category-select">
              {CATS.map((c) => <option key={c} className="bg-panel">{c}</option>)}
            </select>
            <input type="number" step="0.01" placeholder="Price" value={form.price} onChange={set("price")} className="bg-black/30 rounded-xl px-3 py-2.5 outline-none border border-white/10 focus:border-gold/40 font-mono" data-testid="classified-price-input" />
          </div>
        </div>
        <button disabled={busy || !form.title || !form.price} onClick={async () => { setBusy(true); await onCreate({ ...form, price: parseFloat(form.price) }); setBusy(false); }} className="btn-gold rounded-xl w-full py-3 mt-5" data-testid="classified-create-submit">
          {busy ? "Posting…" : "Post Listing"}
        </button>
      </motion.div>
    </div>
  );
}

export default function Classifieds() {
  const [items, setItems] = useState(null);
  const [modal, setModal] = useState(false);
  const [escrowCfg, setEscrowCfg] = useState({ deployed: false });
  const [paying, setPaying] = useState(null);
  const { push } = useToast();
  const navigate = useNavigate();

  const load = async () => setItems((await api.get("/classifieds")).data);
  useEffect(() => { load(); getEscrowConfig().then(setEscrowCfg).catch(() => {}); }, []);

  const create = async (form) => { await api.post("/classifieds", form); push("Classified posted!", "success"); setModal(false); load(); };

  const payEscrow = async (c) => {
    if (!escrowCfg.deployed) {
      push("On-chain escrow is being activated — deployer wallet needs Sepolia funds. Try again soon.", "info");
      return;
    }
    if (!window.ethereum) {
      push("Connect MetaMask (with Sepolia ETH) to pay via on-chain escrow.", "info");
      return;
    }
    if (c.currency !== "ETH") {
      push("On-chain escrow currently supports ETH deals only.", "info");
      return;
    }
    const seller = c.poster_address;
    if (!seller) {
      push("This listing has no on-chain seller address. Escrow request sent off-chain instead.", "info");
      return;
    }
    setPaying(c.id);
    try {
      const { txHash, onchainId } = await createDeal(escrowCfg, seller, c.price, c.id);
      await api.post("/escrow/deals", { ref: c.id, title: c.title, seller, amount: c.price, onchain_id: onchainId, tx_hash: txHash });
      push("Funds locked in escrow! View it in the Escrow Center.", "success");
      navigate("/escrow");
    } catch (e) {
      push(e?.reason || e?.message || "Escrow deposit failed", "error");
    }
    setPaying(null);
  };

  if (!items) return <PageLoader />;

  return (
    <div>
      <SectionHeader
        eyebrow="Discreet"
        title="New-Age Classifieds"
        subtitle="Verified, escrow-protected listings for companionship, experiences & creative collaborations."
        right={<button onClick={() => setModal(true)} className="btn-gold rounded-full px-5 py-2.5 flex items-center gap-2" data-testid="classifieds-create-listing-button"><Plus className="w-4 h-4" /> Post Listing</button>}
      />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-6">
        {items.map((c) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl p-5 card-hover" data-testid="classified-card">
            <div className="flex items-start justify-between">
              <span className="tag-chip">{c.category}</span>
              <VerifiedBadge show={c.verified} />
            </div>
            <h3 className="font-display font-bold text-lg mt-3">{c.title}</h3>
            <p className="text-slate-400 text-sm mt-1 line-clamp-2">{c.desc}</p>
            <p className="flex items-center gap-1 text-sm text-slate-300 mt-3"><MapPin className="w-4 h-4 text-gold" /> {c.location}</p>
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/10">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-xs text-cyan"><ShieldCheck className="w-3.5 h-3.5" /> Trust {c.trust_score}</span>
                {c.escrow && <span className="flex items-center gap-1 text-xs text-gold"><Lock className="w-3.5 h-3.5" /> Escrow</span>}
              </div>
              <span className="font-mono text-gold">{c.price} {c.currency}</span>
            </div>
            <button onClick={() => payEscrow(c)} disabled={paying === c.id} className="btn-ghost rounded-xl w-full py-2.5 mt-4 text-sm flex items-center justify-center gap-2" data-testid="classified-contact-button">
              <Lock className="w-4 h-4 text-gold" /> {paying === c.id ? "Locking funds…" : "Pay via Escrow"}
            </button>
          </motion.div>
        ))}
      </div>
      {modal && <Modal onClose={() => setModal(false)} onCreate={create} />}
    </div>
  );
}
