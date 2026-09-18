import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Star, ShoppingBag, PackageCheck, EyeOff, Search, Loader2, ArrowUpDown, Factory } from "lucide-react";

const PAGE = 36;
const SORTS = [
  { id: "", label: "Newest" },
  { id: "price_asc", label: "Price: Low to High" },
  { id: "price_desc", label: "Price: High to Low" },
  { id: "name", label: "Name (A–Z)" },
  { id: "manufacturer", label: "Manufacturer (A–Z)" },
];

export default function Store() {
  const [cats, setCats] = useState(null);
  const [manus, setManus] = useState([]);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState("All");
  const [manufacturer, setManufacturer] = useState("All");
  const [sort, setSort] = useState("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(false);
  const [buying, setBuying] = useState(null);
  const { push } = useToast();
  const { refreshUser } = useWallet();

  useEffect(() => {
    api.get("/store/categories").then((r) => setCats(r.data.categories));
    api.get("/store/manufacturers").then((r) => setManus(r.data.manufacturers));
  }, []);

  const fetchPage = useCallback(async (reset) => {
    setLoading(true);
    const s = reset ? 0 : skip;
    const { data } = await api.get("/store", { params: { category, manufacturer, sort, q: search, skip: s, limit: PAGE } });
    setTotal(data.total);
    setItems((prev) => (reset ? data.items : [...prev, ...data.items]));
    setSkip(s + PAGE);
    setLoading(false);
  }, [category, manufacturer, sort, search, skip]);

  useEffect(() => { fetchPage(true); /* eslint-disable-next-line */ }, [category, manufacturer, sort, search]);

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
        subtitle={`${total.toLocaleString()} premium products — paid in crypto, delivered discreetly.`}
        right={
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setSearch(q)}
              placeholder="Search products…"
              className="bg-black/30 rounded-full pl-9 pr-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 w-64"
              data-testid="store-search-input"
            />
          </div>
        }
      />

      <div className="glass rounded-xl p-3 mb-5 flex items-center gap-2 text-sm text-slate-300 border border-gold/20">
        <EyeOff className="w-4 h-4 text-gold shrink-0" /> All orders ship in unmarked, discreet packaging. Your privacy is protected.
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative">
          <Factory className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gold pointer-events-none" />
          <select value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} className="appearance-none bg-black/30 rounded-full pl-9 pr-8 py-2 outline-none border border-white/10 focus:border-gold/40 text-sm" data-testid="store-manufacturer-select">
            <option value="All" className="bg-panel">All manufacturers</option>
            {manus.map((m) => <option key={m.name} value={m.name} className="bg-panel">{m.name} ({m.count})</option>)}
          </select>
        </div>
        <div className="relative">
          <ArrowUpDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gold pointer-events-none" />
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="appearance-none bg-black/30 rounded-full pl-9 pr-8 py-2 outline-none border border-white/10 focus:border-gold/40 text-sm" data-testid="store-sort-select">
            {SORTS.map((s) => <option key={s.id} value={s.id} className="bg-panel">{s.label}</option>)}
          </select>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap mb-6 max-h-20 overflow-y-auto no-scrollbar">
        <button onClick={() => setCategory("All")} className={`px-3 py-1 rounded-full text-xs transition-all ${category === "All" ? "btn-gold" : "btn-ghost"}`} data-testid="store-filter-all">All</button>
        {cats.map((c) => (
          <button key={c.name} onClick={() => setCategory(c.name)} className={`px-3 py-1 rounded-full text-xs transition-all ${category === c.name ? "btn-gold" : "btn-ghost"}`} data-testid={`store-filter-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
            {c.name} <span className="opacity-50">{c.count}</span>
          </button>
        ))}
      </div>

      {items.length === 0 && !loading ? (
        <div className="glass gold-border rounded-2xl p-12 text-center" data-testid="store-empty">
          <ShoppingBag className="w-10 h-10 text-gold mx-auto mb-3" />
          <p className="text-slate-400">No products found. Try another search or filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3">
          {items.map((item) => (
            <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-xl overflow-hidden card-hover flex flex-col" data-testid="store-item">
              <div className="relative aspect-square bg-white/5">
                <img src={item.image} alt={item.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0.2; }} />
                {item.discreet && <span className="absolute top-1.5 right-1.5 glass rounded-full p-1 text-gold" title="Discreet"><PackageCheck className="w-3 h-3" /></span>}
                {!item.in_stock && <span className="absolute bottom-1.5 left-1.5 glass rounded-full px-2 py-0.5 text-[9px] text-crimson">Out of stock</span>}
              </div>
              <div className="p-2.5 flex flex-col flex-1">
                <h3 className="font-medium text-xs line-clamp-2 min-h-[2rem] leading-tight">{item.title}</h3>
                {item.manufacturer && <p className="text-[9px] text-slate-500 mt-1 uppercase tracking-wide font-mono truncate">{item.manufacturer}</p>}
                <div className="flex items-center gap-1 text-[10px] text-gold mt-1"><Star className="w-3 h-3 fill-gold" /> {item.rating}</div>
                <div className="flex items-center justify-between mt-2 gap-1">
                  <span className="font-mono text-gold text-xs truncate">{item.price} <span className="text-gold/60">{item.currency}</span></span>
                  <button onClick={() => buy(item)} disabled={buying === item.id} className="btn-gold rounded-full p-1.5 shrink-0" data-testid="store-buy-button" title="Buy">
                    {buying === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShoppingBag className="w-3 h-3" />}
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
