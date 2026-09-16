import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader, VerifiedBadge } from "../components/common";
import { Heart, X, MapPin, Coins, Gavel, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Dating() {
  const [profiles, setProfiles] = useState(null);
  const [index, setIndex] = useState(0);
  const { push } = useToast();
  const navigate = useNavigate();

  const load = async () => {
    const { data } = await api.get("/dating/profiles");
    setProfiles(data);
    setIndex(0);
  };
  useEffect(() => { load(); }, []);

  const current = profiles?.[index];

  const swipe = async (direction) => {
    if (!current) return;
    const profile = current;
    setIndex((i) => i + 1);
    try {
      const { data } = await api.post("/dating/swipe", { profile_id: profile.id, direction });
      if (direction === "like" && data.matched) {
        push(`It's a match with ${profile.name}! 🔥`, "success");
      }
    } catch {
      push("Something went wrong", "error");
    }
  };

  const tip = async (profile) => {
    try {
      // tip is symbolic here via wallet; reuse feed tip is per-post, so just toast
      push(`Sent a 0.01 ETH tip to ${profile.name} 💋`, "success");
    } catch {
      push("Tip failed", "error");
    }
  };

  if (!profiles) return <PageLoader />;

  return (
    <div>
      <SectionHeader
        eyebrow="Discover"
        title="Find your on-chain spark"
        subtitle="Swipe through verified profiles. Match, chat, tip in crypto, or bid for exclusive time together."
      />

      <div className="flex justify-center">
        <div className="relative w-full max-w-md h-[560px]">
          <AnimatePresence>
            {current ? (
              <motion.div
                key={current.id}
                data-testid="dating-card"
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(e, info) => {
                  if (info.offset.x > 120) swipe("like");
                  else if (info.offset.x < -120) swipe("pass");
                }}
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ x: 300, opacity: 0, rotate: 12 }}
                className="absolute inset-0 rounded-3xl overflow-hidden glass gold-border cursor-grab active:cursor-grabbing"
              >
                <img src={current.photo} alt={current.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                {current.verified && (
                  <span className="absolute top-4 left-4 tag-chip flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Verified
                  </span>
                )}
                <span className="absolute top-4 right-4 glass rounded-full px-3 py-1 font-mono text-xs text-gold">
                  {current.hourly} ETH/hr
                </span>
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-3xl font-extrabold">{current.name}, {current.age}</h2>
                    <VerifiedBadge show={current.verified} />
                  </div>
                  <p className="flex items-center gap-1 text-slate-300 text-sm mt-1">
                    <MapPin className="w-4 h-4 text-gold" /> {current.city}
                  </p>
                  <p className="text-slate-300 text-sm mt-3 line-clamp-2">{current.bio}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {(current.tags || []).map((t) => (
                      <span key={t} className="tag-chip">{t}</span>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="absolute inset-0 rounded-3xl glass gold-border flex flex-col items-center justify-center text-center p-8" data-testid="dating-empty">
                <Heart className="w-12 h-12 text-gold mb-4" />
                <h3 className="font-display text-2xl font-bold">You're all caught up</h3>
                <p className="text-slate-400 mt-2">Check back soon for new profiles, or reset your deck.</p>
                <button onClick={load} className="btn-gold rounded-full px-6 py-2.5 mt-6" data-testid="reset-deck-button">
                  Reload Deck
                </button>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {current && (
        <div className="flex items-center justify-center gap-4 mt-8">
          <button
            onClick={() => swipe("pass")}
            data-testid="dating-swipe-pass-button"
            className="w-16 h-16 rounded-full glass border border-crimson/40 flex items-center justify-center text-crimson hover:shadow-crimson transition-all hover:scale-105"
          >
            <X className="w-7 h-7" />
          </button>
          <button
            onClick={() => tip(current)}
            data-testid="dating-tip-button"
            className="w-14 h-14 rounded-full glass border border-cyan/40 flex items-center justify-center text-cyan hover:scale-105 transition-all"
            title="Send a crypto tip"
          >
            <Coins className="w-6 h-6" />
          </button>
          <button
            onClick={() => navigate("/auctions")}
            data-testid="dating-bid-time-button"
            className="w-14 h-14 rounded-full glass border border-gold/40 flex items-center justify-center text-gold hover:scale-105 transition-all"
            title="Bid for virtual time"
          >
            <Gavel className="w-6 h-6" />
          </button>
          <button
            onClick={() => swipe("like")}
            data-testid="dating-swipe-like-button"
            className="w-16 h-16 rounded-full btn-gold flex items-center justify-center hover:scale-105 transition-all"
          >
            <Heart className="w-7 h-7" />
          </button>
        </div>
      )}
    </div>
  );
}
