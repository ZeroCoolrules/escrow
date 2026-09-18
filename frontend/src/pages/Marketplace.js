import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader, VerifiedBadge } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Star, ShoppingCart, Plus, X } from "lucide-react";

const CATS = ["NFT Art", "Collectible", "Membership", "Audio", "Digital"];

function ListingModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ title: "", category: "NFT Art", price: "", currency: "ETH", desc: "", image: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass gold-border rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()} data-testid="listing-modal">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-display text-xl font-bold">List an item</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <input placeholder="Title" value={form.title} onChange={set("title")} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="listing-title-input" />
          <textarea placeholder="Description" value={form.desc} onChange={set("desc")} rows={2} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 resize-none" data-testid="listing-desc-input" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={set("category")} className="bg-black/30 rounded-xl px-3 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="listing-category-select">
              {CATS.map((c) => <option key={c} className="bg-panel">{c}</option>)}
            </select>
            <select value={form.currency} onChange={set("currency")} className="bg-black/30 rounded-xl px-3 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="listing-currency-select">
              {["ETH", "USDT", "VELVET"].map((c) => <option key={c} className="bg-panel">{c}</option>)}
            </select>
          </div>
          <input type="number" step="0.01" placeholder="Price" value={form.price} onChange={set("price")} className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 font-mono" data-testid="listing-price-input" />
        </div>
        <button
          disabled={busy || !form.title || !form.price}
          onClick={async () => { setBusy(true); await onCreate({ ...form, price: parseFloat(form.price), image: form.image || "https://images.unsplash.com/photo-1625014618427-fbc980b974f5?crop=entropy&cs=srgb&fm=jpg&q=85&w=800" }); setBusy(false); }}
          className="btn-gold rounded-xl w-full py-3 mt-5"
          data-testid="listing-create-submit"
        >
          {busy ? "Listing…" : "Publish Listing"}
        </button>
      </motion.div>
    </div>
  );
}

export default function Marketplace() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState(false);
  const { push } = useToast();
  const { refreshUser } = useWallet();

  const load = async () => setItems((await api.get("/marketplace")).data);
  useEffect(() => { load(); }, []);

  const buy = async (item) => {
    try { await api.post("/marketplace/buy", { item_id: item.id }); push(`Purchased ${item.title}!`, "success"); refreshUser(); }
    catch (e) { push(e?.response?.data?.detail || "Purchase failed", "error"); }
  };
  const create = async (form) => {
    await api.post("/marketplace", form); push("Listing published!", "success"); setModal(false); load();
  };

  if (!items) return <PageLoader />;
  const cats = ["All", ...Array.from(new Set(items.map((i) => i.category)))];
  const shown = filter === "All" ? items : items.filter((i) => i.category === filter);

  return (
    <div>
      <SectionHeader
        eyebrow="Trade"
        title="Crypto Marketplace"
        subtitle="Buy & sell NFTs, exclusive content and collectibles with your connected wallet."
        right={<button onClick={() => setModal(true)} className="btn-gold rounded-full px-5 py-2.5 flex items-center gap-2" data-testid="marketplace-list-button"><Plus className="w-4 h-4" /> List Item</button>}
      />
      <div className="flex gap-2 flex-wrap mb-6">
        {cats.map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`px-4 py-1.5 rounded-full text-sm transition-all ${filter === c ? "btn-gold" : "btn-ghost"}`} data-testid={`market-filter-${c.toLowerCase().replace(/\s+/g, "-")}`}>
            {c}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {shown.map((item) => (
          <motion.div key={item.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden card-hover" data-testid="marketplace-item">
            <div className="relative h-48">
              <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
              <span className="absolute top-3 left-3 tag-chip">{item.category}</span>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-1.5">
                <h3 className="font-semibold text-sm flex-1 line-clamp-1">{item.title}</h3>
                <VerifiedBadge show={item.verified} />
              </div>
              <p className="text-xs text-slate-500 mt-1">by <Link to={`/creator/${encodeURIComponent(item.seller)}`} className="hover:text-gold transition-colors" data-testid="marketplace-seller-link">{item.seller}</Link></p>
              <div className="flex items-center gap-1 text-xs text-gold mt-1">
                <Star className="w-3.5 h-3.5 fill-gold" /> {item.rating}
              </div>
              <div className="flex items-center justify-between mt-3">
                <span className="font-mono text-gold">{item.price} {item.currency}</span>
                <button onClick={() => buy(item)} className="btn-gold rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5" data-testid="marketplace-buy-now-button">
                  <ShoppingCart className="w-3.5 h-3.5" /> Buy
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      {modal && <ListingModal onClose={() => setModal(false)} onCreate={create} />}
    </div>
  );
}
