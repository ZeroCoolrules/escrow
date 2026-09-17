import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Star, ShoppingBag, PackageCheck, EyeOff, Search, Loader2 } from "lucide-react";

const PAGE = 24;

export default function Store() {
  const [cats, setCats] = useState(null);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState("All");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(false);
  const [buying, setBuying] = useState(null);
  const { push } = useToast();
  const { refreshUser } = useWallet();

  useEffect(() => { api.get("/store/categories").then((r) => setCats(r.data.categories)); }, []);

  const fetchPage = useCallback(async (reset) => {
    setLoading(true);
    const s = reset ? 0 : skip;
    const { data } = await api.get("/store", { params: { category, q: search, skip: s, limit: PAGE } });
    setTotal(data.total);
    setItems((prev) => (reset ? data.items : [...prev, ...data.items]));
    setSkip(s + PAGE);
    setLoading(false);
  }, [category, search, skip]);

  useEffect(() => { fetchPage(true); /* eslint-disable-next-line */ }, [category, search]);

  const buy = async (item) => {
    setBuying(item.id);
    try { const { data } = await api.post("/store/buy", { item_id: item.id }); push(data.message, "success"); refreshUser(); }
    catch (e) { push(e?.response?.data?.detail || "Order failed", "error"); }
    setBuying(null);
  };

  if (!cats) return <PageLoader />;

  return (
    <div>
      <SectionHeader
        eyebrow="18+ Boutique"
        title="Adult Store"
        subtitle={`${total.toLocaleString()} premium products \u2014 paid in crypto, delivered discreetly.`}
        right={
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setSearch(q)}
              placeholder="Search products\u2026"
              className="bg-black/30 rounded-full pl-9 pr-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 w-64"
              data-testid="store-search-input"
            />
          </div>
        }
      />

      <div className="glass rounded-xl p-3 mb-6 flex items-center gap-2 text-sm text-slate-300 border border-gold/20">
        <EyeOff className="w-4 h-4 text-gold shrink-0" /> All orders ship in unmarked, discreet packaging. Your privacy is protected.
      </div>

      <div className="flex gap-2 flex-wrap mb-6 max-h-24 overflow-y-auto no-scrollbar">
        <button onClick={() => setCategory("All")} className={`px-4 py-1.5 rounded-full text-sm transition-all ${category === "All" ? "btn-gold" : "btn-ghost"}`} data-testid="store-filter-all">
          All
        </button>
        {cats.map((c) => (
          <button key={c.name} onClick={() => setCategory(c.name)} className={`px-4 py-1.5 rounded-full text-sm transition-all ${category === c.name ? "btn-gold" : "btn-ghost"}`} data-testid={`store-filter-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
            {c.name} <span className="opacity-50">{c.count}</span>
          </button>
        ))}
      </div>

      {items.length === 0 && !loading ? (
        <div className="glass gold-border rounded-2xl p-12 text-center" data-testid="store-empty">
          <ShoppingBag className="w-10 h-10 text-gold mx-auto mb-3" />
          <p className="text-slate-400">No products found. Try another search or category.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item) => (
            <motion.div key={item.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden card-hover flex flex-col" data-testid="store-item">
              <div className="relative h-52 bg-white/5">
                <img src={item.image} alt={item.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0.2; }} />
                <span className="absolute top-3 left-3 tag-chip">{item.category}</span>
                {item.discreet && <span className="absolute top-3 right-3 glass rounded-full px-2.5 py-1 text-[10px] text-gold flex items-center gap-1"><PackageCheck className="w-3 h-3" /> Discreet</span>}
                {!item.in_stock && <span className="absolute bottom-3 left-3 glass rounded-full px-2.5 py-1 text-[10px] text-crimson">Out of stock</span>}
              </div>
              <div className="p-4 flex flex-col flex-1">
                <h3 className="font-semibold text-sm line-clamp-2 min-h-[2.5rem]">{item.title}</h3>
                {item.manufacturer && <p className="text-[11px] text-slate-500 mt-1 uppercase tracking-wider font-mono">{item.manufacturer}</p>}
                <div className="flex items-center gap-1 text-xs text-gold mt-2"><Star className="w-3.5 h-3.5 fill-gold" /> {item.rating}</div>
                <div className="flex items-center justify-between mt-3 pt-2">
                  <span className="font-mono text-gold">{item.price} {item.currency}</span>
                  <button onClick={() => buy(item)} disabled={buying === item.id} className="btn-gold rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5" data-testid="store-buy-button">
                    {buying === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingBag className="w-3.5 h-3.5" />} Buy
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {items.length < total && (
        <div className="flex justify-center mt-10">
          <button onClick={() => fetchPage(false)} disabled={loading} className="btn-ghost rounded-full px-8 py-3 flex items-center gap-2" data-testid="store-load-more">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Load more ({items.length} / {total})
          </button>
        </div>
      )}
    </div>
  );
}
