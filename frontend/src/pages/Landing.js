import React from "react";
import { motion } from "framer-motion";
import { useWallet } from "../context/WalletContext";
import { Gem, Wallet2, Flame, Gavel, Store, Sparkles, ShieldCheck, AlertTriangle, QrCode } from "lucide-react";

const features = [
  { icon: Flame, title: "Web3 Dating", desc: "Swipe, match & flirt with verified profiles. Tip in crypto." },
  { icon: Gavel, title: "Time Auctions", desc: "Bid to win 1-on-1 virtual time with real people." },
  { icon: Store, title: "Crypto Marketplace", desc: "Buy & sell NFTs, content and collectibles instantly." },
  { icon: Sparkles, title: "AI Matchmaker", desc: "AI-powered compatibility scoring and openers." },
];

export default function Landing() {
  const { connect, connectWalletConnect, loginDemo, connecting, error, hasMetaMask } = useWallet();

  return (
    <div className="app-bg min-h-screen">
      <div className="max-w-6xl mx-auto px-6 pt-10 pb-24">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center">
            <Gem className="w-5 h-5" />
          </div>
          <span className="font-display font-extrabold text-xl">Velvet<span className="gold-text">Vault</span></span>
          <span className="ml-3 text-[10px] uppercase tracking-widest font-mono text-cyan/80 border border-cyan/30 rounded-full px-2 py-0.5">
            Sepolia Testnet
          </span>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-center mt-16">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <p className="text-xs uppercase tracking-[0.3em] font-mono text-gold/90 mb-4">Web3 · Dating · Social · Marketplace</p>
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold leading-[1.05] tracking-tight">
              Where <span className="gold-text">desire</span> meets decentralization.
            </h1>
            <p className="text-slate-400 mt-6 text-lg max-w-xl">
              Connect your wallet to date, socialize like Zora, bid for virtual time with real humans, and
              trade in a crypto-native marketplace — all privacy-first, all on-chain.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-4">
              <button
                onClick={connect}
                disabled={connecting}
                className="btn-gold rounded-full px-8 py-4 flex items-center justify-center gap-2 text-base"
                data-testid="landing-connect-button"
              >
                <Wallet2 className="w-5 h-5" />
                {connecting ? "Connecting…" : "Connect MetaMask"}
              </button>
              <button
                onClick={connectWalletConnect}
                disabled={connecting}
                className="btn-ghost rounded-full px-8 py-4 flex items-center justify-center gap-2 text-base"
                data-testid="landing-walletconnect-button"
              >
                <QrCode className="w-5 h-5 text-gold" />
                WalletConnect
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <ShieldCheck className="w-4 h-4 text-cyan" /> Sign a message — no gas, no transaction.
            </div>


            <button
              onClick={loginDemo}
              disabled={connecting}
              className="mt-4 text-sm text-gold hover:text-goldlight underline underline-offset-4 transition-colors"
              data-testid="landing-demo-button"
            >
              No wallet? Explore with a Demo Wallet →
            </button>


            {!hasMetaMask && (
              <div className="mt-5 glass rounded-xl p-4 flex items-start gap-3 border border-crimson/30" data-testid="no-metamask-warning">
                <AlertTriangle className="w-5 h-5 text-crimson shrink-0 mt-0.5" />
                <p className="text-sm text-slate-300">
                  MetaMask not detected. Install the{" "}
                  <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" className="text-gold underline">
                    MetaMask extension
                  </a>{" "}
                  then reload to connect.
                </p>
              </div>
            )}
            {error && (
              <div className="mt-5 glass rounded-xl p-4 flex items-start gap-3 border border-crimson/30" data-testid="landing-error">
                <AlertTriangle className="w-5 h-5 text-crimson shrink-0 mt-0.5" />
                <p className="text-sm text-slate-300">{error}</p>
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative"
          >
            <div className="absolute -inset-4 bg-gradient-to-tr from-gold/20 via-crimson/10 to-transparent blur-3xl rounded-full" />
            <img
              src="https://images.unsplash.com/flagged/photo-1579451443170-44b3963c3341?crop=entropy&cs=srgb&fm=jpg&q=85&w=800"
              alt="VelvetVault"
              className="relative rounded-3xl gold-border w-full object-cover aspect-[4/5] shadow-2xl"
            />
            <div className="absolute bottom-4 left-4 right-4 glass gold-border rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-gold/80">LIVE AUCTION</p>
                <p className="text-sm font-semibold">1hr Virtual Date · Selene</p>
              </div>
              <span className="font-mono text-gold text-lg">0.42 ETH</span>
            </div>
          </motion.div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-20">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }}
                className="glass rounded-2xl p-6 card-hover gold-border"
              >
                <div className="w-11 h-11 rounded-xl bg-gold/10 border border-gold/25 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-gold" />
                </div>
                <h3 className="font-display font-bold text-lg">{f.title}</h3>
                <p className="text-slate-400 text-sm mt-2">{f.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
