import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Star, ShoppingBag, PackageCheck, EyeOff } from "lucide-react";

export default function Store() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("All");
  const { push } = useToast();
  const { refreshUser } = useWallet();

  const load = async () => setItems((await api.get("/store")).data);
  useEffect(() => { load(); }, []);

  const buy = async (item) => {
    try { const { data } = await api.post("/store/buy", { item_id: item.id }); push(data.message, "success"); refreshUser(); }
    catch (e) { push(e?.response?.data?.detail || "Order failed", "error"); }
  };

  if (!items) return <PageLoader />;
  const cats = ["All", ...Array.from(new Set(items.map((i) => i.category)))];
  const shown = filter === "All" ? items : items.filter((i) => i.category === filter);

  return (
    <div>
      <SectionHeader
        eyebrow="18+ Boutique"
        title="Adult Store"
        subtitle="Premium wellness, apparel & digital content — paid in crypto, delivered discreetly."
      />
      <div className="glass rounded-xl p-3 mb-6 flex items-center gap-2 text-sm text-slate-300 border border-gold/20">
        <EyeOff className="w-4 h-4 text-gold" /> All physical orders ship in unmarked, discreet packaging. Your privacy is protected.
      </div>
      <div className="flex gap-2 flex-wrap mb-6">
        {cats.map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`px-4 py-1.5 rounded-full text-sm transition-all ${filter === c ? "btn-gold" : "btn-ghost"}`} data-testid={`store-filter-${c.toLowerCase()}`}>{c}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {shown.map((item) => (
          <motion.div key={item.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden card-hover" data-testid="store-item">
            <div className="relative h-52">
              <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
              <span className="absolute top-3 left-3 tag-chip">{item.category}</span>
              {item.discreet && <span className="absolute top-3 right-3 glass rounded-full px-2.5 py-1 text-[10px] text-gold flex items-center gap-1"><PackageCheck className="w-3 h-3" /> Discreet</span>}
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-sm line-clamp-1">{item.title}</h3>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.desc}</p>
              <div className="flex items-center gap-1 text-xs text-gold mt-2"><Star className="w-3.5 h-3.5 fill-gold" /> {item.rating}</div>
              <div className="flex items-center justify-between mt-3">
                <span className="font-mono text-gold">{item.price} {item.currency}</span>
                <button onClick={() => buy(item)} className="btn-gold rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5" data-testid="store-buy-button">
                  <ShoppingBag className="w-3.5 h-3.5" /> Buy
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
