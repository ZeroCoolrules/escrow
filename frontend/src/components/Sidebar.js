import React from "react";
import { NavLink } from "react-router-dom";
import { Flame, LayoutGrid, Gavel, Store, Newspaper, ShoppingBag, Sparkles, MessageCircle, Wallet2, ShieldCheck, X } from "lucide-react";

const links = [
  { to: "/", label: "Dating", icon: Flame, testid: "nav-dating", end: true },
  { to: "/feed", label: "Social Feed", icon: LayoutGrid, testid: "nav-feed" },
  { to: "/auctions", label: "Time Auctions", icon: Gavel, testid: "nav-auctions" },
  { to: "/marketplace", label: "Marketplace", icon: Store, testid: "nav-marketplace" },
  { to: "/classifieds", label: "Classifieds", icon: Newspaper, testid: "nav-classifieds" },
  { to: "/store", label: "Adult Store", icon: ShoppingBag, testid: "nav-store" },
  { to: "/ai", label: "AI Matchmaker", icon: Sparkles, testid: "nav-ai" },
  { to: "/messages", label: "Messages", icon: MessageCircle, testid: "nav-messages" },
  { to: "/escrow", label: "Escrow Center", icon: ShieldCheck, testid: "nav-escrow" },
  { to: "/wallet", label: "My Vault", icon: Wallet2, testid: "nav-wallet" },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed lg:sticky top-0 lg:top-16 left-0 z-40 lg:z-0 h-full lg:h-[calc(100vh-4rem)] w-64 glass border-r border-white/10 p-4 transition-transform duration-300 ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex items-center justify-between lg:hidden mb-4 px-2">
          <span className="font-display font-bold">Menu</span>
          <button onClick={onClose} className="text-slate-400"><X className="w-5 h-5" /></button>
        </div>
        <nav className="flex flex-col gap-1">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                onClick={onClose}
                data-testid={l.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-gold/20 to-transparent text-gold gold-border"
                      : "text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent"
                  }`
                }
              >
                <Icon className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
                {l.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-6 glass gold-border rounded-2xl p-4">
          <p className="text-xs uppercase tracking-widest font-mono text-gold/80 mb-1">Privacy First</p>
          <p className="text-xs text-slate-400">Escrow-protected deals, verified identities, and discreet delivery on every order.</p>
        </div>
      </aside>
    </>
  );
}
