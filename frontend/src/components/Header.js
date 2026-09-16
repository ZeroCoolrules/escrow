import React, { useState } from "react";
import { useWallet } from "../context/WalletContext";
import { shortAddr } from "./common";
import { Wallet2, LogOut, Bell, Gem, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function Header({ onMenu }) {
  const { user, address, connect, disconnect, connecting } = useWallet();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const bal = user?.balances || {};

  return (
    <header className="sticky top-0 z-40 glass border-b border-white/10">
      <div className="flex items-center gap-4 px-4 sm:px-6 h-16">
        <button className="lg:hidden text-slate-300" onClick={onMenu} data-testid="mobile-menu-button">
          <Menu className="w-6 h-6" />
        </button>
        <div
          className="flex items-center gap-2 cursor-pointer select-none"
          onClick={() => navigate("/")}
          data-testid="brand-logo"
        >
          <div className="w-8 h-8 rounded-lg btn-gold flex items-center justify-center">
            <Gem className="w-4 h-4" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight hidden sm:block">
            Velvet<span className="gold-text">Vault</span>
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden md:inline text-[10px] uppercase tracking-widest font-mono text-cyan/80 border border-cyan/30 rounded-full px-2 py-0.5">
            Sepolia Testnet
          </span>

          {address ? (
            <>
              <div className="hidden sm:flex items-center gap-3 glass rounded-full px-4 py-1.5 gold-border" data-testid="wallet-balance-pill">
                <span className="font-mono text-xs text-gold">{(bal.ETH ?? 0).toFixed(2)} ETH</span>
                <span className="w-px h-3 bg-white/10" />
                <span className="font-mono text-xs text-slate-300">{Math.round(bal.VELVET ?? 0)} VLT</span>
              </div>
              <button className="text-slate-400 hover:text-gold transition-colors" data-testid="notifications-button">
                <Bell className="w-5 h-5" />
              </button>
              <div className="relative">
                <button
                  onClick={() => setOpen((o) => !o)}
                  className="flex items-center gap-2 btn-ghost rounded-full pl-1 pr-3 py-1"
                  data-testid="wallet-account-button"
                >
                  <img src={user?.photo} alt="me" className="w-7 h-7 rounded-full object-cover" />
                  <span className="font-mono text-xs">{shortAddr(address)}</span>
                </button>
                {open && (
                  <div className="absolute right-0 mt-2 w-48 glass gold-border rounded-xl overflow-hidden py-1" data-testid="account-dropdown">
                    <button
                      className="w-full text-left px-4 py-2 text-sm hover:bg-white/5 flex items-center gap-2"
                      onClick={() => { setOpen(false); navigate("/wallet"); }}
                      data-testid="menu-wallet-button"
                    >
                      <Wallet2 className="w-4 h-4 text-gold" /> My Vault
                    </button>
                    <button
                      className="w-full text-left px-4 py-2 text-sm hover:bg-white/5 flex items-center gap-2 text-crimson"
                      onClick={() => { setOpen(false); disconnect(); }}
                      data-testid="disconnect-button"
                    >
                      <LogOut className="w-4 h-4" /> Disconnect
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              onClick={connect}
              disabled={connecting}
              className="btn-gold rounded-full px-5 py-2 flex items-center gap-2 text-sm"
              data-testid="connect-wallet-button"
            >
              <Wallet2 className="w-4 h-4" />
              {connecting ? "Connecting…" : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
