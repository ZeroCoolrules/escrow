import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../lib/api";
import { PageLoader, VerifiedBadge, shortAddr } from "../components/common";
import { ArrowLeft, Store, Gavel, LayoutGrid, Star, Clock, UserPlus, UserCheck } from "lucide-react";
import { useToast } from "../components/Toast";

const TABS = [
  { id: "posts", label: "Posts", icon: LayoutGrid },
  { id: "listings", label: "Listings", icon: Store },
  { id: "auctions", label: "Auctions", icon: Gavel },
];

export default function Storefront() {
  const { handle } = useParams();
  const navigate = useNavigate();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("posts");
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setData(null);
    api.get(`/creators/${encodeURIComponent(handle)}`).then((r) => {
      setData(r.data); setFollowing(r.data.is_following); setFollowers(r.data.followers);
    });
  }, [handle]);

  const toggleFollow = async () => {
    setBusy(true);
    try {
      const { data: res } = await api.post(`/creators/${encodeURIComponent(handle)}/follow`);
      setFollowing(res.following); setFollowers(res.followers);
      window.dispatchEvent(new Event("vv:notify-refresh"));
      push(res.following ? `Following ${data.creator.name}` : `Unfollowed ${data.creator.name}`, res.following ? "success" : "info");
    } catch { push("Action failed", "error"); }
    setBusy(false);
  };

  if (!data) return <PageLoader />;
  const c = data.creator;
  const isAddr = (c.name || "").startsWith("Anon") || (handle || "").startsWith("0x");

  return (
    <div className="max-w-4xl mx-auto">
      <button onClick={() => navigate(-1)} className="btn-ghost rounded-full px-4 py-2 text-sm flex items-center gap-2 mb-6" data-testid="storefront-back-button">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <div className="glass gold-border rounded-3xl overflow-hidden mb-8" data-testid="storefront-header">
        <div className="h-32 bg-gradient-to-r from-gold/25 via-crimson/15 to-transparent" />
        <div className="px-6 pb-6 -mt-12">
          <img src={c.photo} alt={c.name} className="w-24 h-24 rounded-2xl object-cover gold-border" />
          <div className="flex items-center gap-2 mt-4">
            <h1 className="font-display text-3xl font-extrabold">{c.name}</h1>
            <VerifiedBadge show={c.verified} />
            <button
              onClick={toggleFollow}
              disabled={busy}
              className={`ml-auto rounded-full px-5 py-2 text-sm flex items-center gap-2 ${following ? "btn-ghost" : "btn-gold"}`}
              data-testid="storefront-follow-button"
            >
              {following ? <><UserCheck className="w-4 h-4" /> Following</> : <><UserPlus className="w-4 h-4" /> Follow</>}
            </button>
          </div>
          {c.address && <p className="font-mono text-xs text-slate-500 mt-1">{shortAddr(c.address)}</p>}
          {c.city && !isAddr && <p className="text-slate-400 text-sm mt-1">{c.city}</p>}
          {c.bio && <p className="text-slate-300 mt-3 max-w-xl">{c.bio}</p>}
          <div className="flex flex-wrap gap-2 mt-3">{(c.tags || []).map((t) => <span key={t} className="tag-chip">{t}</span>)}</div>
          <div className="flex gap-6 mt-5">
            <div><span className="font-display text-xl font-bold gold-text">{followers}</span> <span className="text-slate-500 text-sm">followers</span></div>
            <div><span className="font-display text-xl font-bold gold-text">{data.stats.posts}</span> <span className="text-slate-500 text-sm">posts</span></div>
            <div><span className="font-display text-xl font-bold gold-text">{data.stats.listings}</span> <span className="text-slate-500 text-sm">listings</span></div>
            <div><span className="font-display text-xl font-bold gold-text">{data.stats.auctions}</span> <span className="text-slate-500 text-sm">auctions</span></div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm transition-all ${tab === t.id ? "btn-gold" : "btn-ghost"}`} data-testid={`storefront-tab-${t.id}`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "posts" && (
        <div className="space-y-4" data-testid="storefront-posts">
          {data.posts.length === 0 && <p className="text-slate-500">No posts yet.</p>}
          {data.posts.map((p) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden">
              <div className="p-5"><p className="text-slate-200">{p.text}</p></div>
              {p.image && <img src={p.image} alt="" className="w-full max-h-80 object-cover" />}
              <div className="px-5 py-3 text-xs text-slate-500 flex gap-4"><span>♥ {p.likes}</span><span>◈ {p.collects} collects</span><span>◇ {p.tips} ETH tipped</span></div>
            </motion.div>
          ))}
        </div>
      )}

      {tab === "listings" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="storefront-listings">
          {data.listings.length === 0 && <p className="text-slate-500">No listings yet.</p>}
          {data.listings.map((i) => (
            <div key={i.id} className="glass gold-border rounded-2xl overflow-hidden card-hover">
              <img src={i.image} alt={i.title} className="w-full h-40 object-cover" />
              <div className="p-4">
                <h3 className="font-semibold text-sm line-clamp-1">{i.title}</h3>
                <div className="flex items-center gap-1 text-xs text-gold mt-1"><Star className="w-3.5 h-3.5 fill-gold" /> {i.rating}</div>
                <p className="font-mono text-gold mt-2">{i.price} {i.currency}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "auctions" && (
        <div className="grid sm:grid-cols-2 gap-6" data-testid="storefront-auctions">
          {data.auctions.length === 0 && <p className="text-slate-500">No open auctions.</p>}
          {data.auctions.map((a) => (
            <div key={a.id} className="glass gold-border rounded-2xl p-5 card-hover cursor-pointer" onClick={() => navigate("/auctions")}>
              <h3 className="font-semibold">{a.title}</h3>
              <p className="text-slate-400 text-sm mt-1 line-clamp-2">{a.desc}</p>
              <div className="flex items-center justify-between mt-3">
                <span className="font-mono text-gold">{a.current_bid} {a.currency}</span>
                <span className="text-xs text-crimson flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {a.hours_left}h left</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
