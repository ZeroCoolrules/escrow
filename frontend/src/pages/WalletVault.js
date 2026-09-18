import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BrowserProvider } from "ethers";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { useWallet } from "../context/WalletContext";
import { PageLoader, SectionHeader, shortAddr } from "../components/common";
import { Copy, Droplets, ArrowDownRight, ArrowUpRight, Package, Save, Coins, Banknote, BadgeCheck, ShieldCheck } from "lucide-react";

const TOKENS = [
  { key: "ETH", label: "Ethereum", color: "text-cyan" },
  { key: "USDT", label: "Tether", color: "text-green-400" },
  { key: "VELVET", label: "Velvet Token", color: "text-gold" },
];

export default function WalletVault() {
  const [data, setData] = useState(null);
  const [claiming, setClaiming] = useState(false);
  const { address, user, refreshUser, setUser } = useWallet();
  const { push } = useToast();
  const [profile, setProfile] = useState({ name: "", city: "", bio: "" });
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(null);
  const [aw, setAw] = useState({ enabled: false, mode: "threshold", currency: "ETH", threshold: 1 });
  const [savingAw, setSavingAw] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const verify = async () => {
    setVerifying(true);
    try {
      let payload = {};
      if (window.ethereum) {
        const { data: n } = await api.get("/creators/verify/nonce");
        const provider = new BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const sig = await signer.signMessage(n.message);
        payload = { signature: sig };
      }
      const { data } = await api.post("/creators/verify", payload);
      setUser(data);
      push("You're verified! Gold checkmark unlocked.", "success");
    } catch (e) { push(e?.response?.data?.detail || e?.message || "Verification failed", "error"); }
    setVerifying(false);
  };

  const load = async () => setData((await api.get("/wallet")).data);
  useEffect(() => { load(); }, []);
  useEffect(() => { if (user) setProfile({ name: user.name || "", city: user.city || "", bio: user.bio || "" }); }, [user]);
  useEffect(() => { if (data?.auto_withdraw) setAw(data.auto_withdraw); }, [data]);

  const saveAutoWithdraw = async (next) => {
    setSavingAw(true);
    try {
      const { data: res } = await api.put("/wallet/auto-withdraw", next);
      setAw(res.auto_withdraw);
      push(next.enabled ? "Auto-payout enabled" : "Auto-payout disabled", "success");
      refreshUser(); load();
    } catch (e) { push(e?.response?.data?.detail || "Save failed", "error"); }
    setSavingAw(false);
  };

  const faucet = async () => {
    setClaiming(true);
    try { await api.post("/wallet/faucet"); push("Claimed 1 ETH + 1000 VLT from faucet!", "success"); refreshUser(); load(); }
    catch { push("Faucet failed", "error"); }
    setClaiming(false);
  };

  const saveProfile = async () => {
    setSaving(true);
    try { const { data } = await api.put("/profile", profile); setUser(data); push("Profile saved!", "success"); }
    catch { push("Save failed", "error"); }
    setSaving(false);
  };

  const withdraw = async (currency, amount) => {
    if (!amount || amount <= 0) return;
    setWithdrawing(currency);
    try {
      const { data } = await api.post("/wallet/withdraw", { currency, amount });
      push(`Payout sent! Tx ${data.tx_hash.slice(0, 10)}…`, "success");
      refreshUser(); load();
    } catch (e) { push(e?.response?.data?.detail || "Withdrawal failed", "error"); }
    setWithdrawing(null);
  };

  if (!data) return <PageLoader />;
  const bal = data.balances || {};

  return (
    <div className="max-w-4xl mx-auto">
      <SectionHeader
        eyebrow="Your Wallet"
        title="The Vault"
        subtitle="Manage balances, claim testnet tokens, review transactions and edit your profile."
        right={<button onClick={faucet} disabled={claiming} className="btn-gold rounded-full px-5 py-2.5 flex items-center gap-2" data-testid="faucet-button"><Droplets className="w-4 h-4" /> {claiming ? "Claiming…" : "Testnet Faucet"}</button>}
      />

      <div className="glass gold-border rounded-2xl p-5 mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest font-mono text-gold/80">Connected Wallet</p>
          <p className="font-mono text-lg mt-1">{shortAddr(address)}</p>
        </div>
        <button onClick={() => { navigator.clipboard.writeText(address); push("Address copied", "info"); }} className="btn-ghost rounded-full px-4 py-2 flex items-center gap-2 text-sm" data-testid="copy-address-button">
          <Copy className="w-4 h-4" /> Copy
        </button>
      </div>

      <div className="glass gold-border rounded-2xl p-5 mb-6 flex items-center justify-between gap-4 flex-wrap" data-testid="verification-panel">
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${user?.verified ? "bg-cyan/15 border border-cyan/30" : "bg-gold/10 border border-gold/25"}`}>
            {user?.verified ? <BadgeCheck className="w-5 h-5 text-cyan" /> : <ShieldCheck className="w-5 h-5 text-gold" />}
          </div>
          <div>
            <p className="font-semibold flex items-center gap-2">Creator Verification {user?.verified && <span className="text-cyan text-xs">· Verified</span>}</p>
            <p className="text-xs text-slate-400 mt-0.5">{user?.verified ? "Your wallet is verified — you carry the gold checkmark that boosts buyer trust." : "Prove you own this wallet to earn a trust-boosting checkmark on your profile & listings."}</p>
          </div>
        </div>
        {!user?.verified && (
          <button onClick={verify} disabled={verifying} className="btn-gold rounded-full px-5 py-2.5 flex items-center gap-2 text-sm" data-testid="verify-creator-button">
            <BadgeCheck className="w-4 h-4" /> {verifying ? "Verifying…" : "Get Verified"}
          </button>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {TOKENS.map((t) => (
          <motion.div key={t.key} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl p-5" data-testid={`balance-${t.key}`}>
            <p className="text-xs uppercase tracking-widest font-mono text-slate-500">{t.label}</p>
            <p className={`font-mono text-2xl mt-2 ${t.color}`}>{(bal[t.key] ?? 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
            <p className="text-xs text-slate-500 mt-1">{t.key}</p>
          </motion.div>
        ))}
      </div>

      <div className="glass gold-border rounded-2xl p-6 mb-8" data-testid="creator-earnings-panel">
        <div className="flex items-center gap-2 mb-1">
          <Coins className="w-5 h-5 text-gold" />
          <h3 className="font-display font-bold text-lg">Creator Earnings</h3>
        </div>
        <p className="text-slate-400 text-sm mb-5">Tips, collects and sales you've earned. Withdraw straight to your connected wallet.</p>
        <div className="grid sm:grid-cols-3 gap-4">
          {TOKENS.map((t) => {
            const earned = (data.earnings || {})[t.key] ?? 0;
            return (
              <div key={t.key} className="glass rounded-xl p-4 border border-white/10" data-testid={`earning-${t.key}`}>
                <p className="text-xs uppercase tracking-widest font-mono text-slate-500">{t.label}</p>
                <p className={`font-mono text-xl mt-1 ${t.color}`}>{earned.toLocaleString(undefined, { maximumFractionDigits: 4 })} {t.key}</p>
                <button
                  onClick={() => withdraw(t.key, earned)}
                  disabled={earned <= 0 || withdrawing === t.key}
                  className="btn-gold rounded-full w-full py-2 mt-3 text-xs flex items-center justify-center gap-1.5"
                  data-testid={`withdraw-${t.key}-button`}
                >
                  <Banknote className="w-3.5 h-3.5" /> {withdrawing === t.key ? "Sending…" : "Withdraw All"}
                </button>
              </div>
            );
          })}
        </div>
        <div className="mt-5 pt-4 border-t border-white/10" data-testid="auto-payout-settings">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-sm font-semibold flex items-center gap-2"><Banknote className="w-4 h-4 text-gold" /> Auto-Payout</p>
              <p className="text-xs text-slate-500 mt-1">Automatically withdraw earnings when they reach your threshold.</p>
            </div>
            <button
              onClick={() => saveAutoWithdraw({ ...aw, enabled: !aw.enabled })}
              disabled={savingAw}
              className={`relative w-12 h-6 rounded-full transition-colors ${aw.enabled ? "bg-gold" : "bg-white/15"}`}
              data-testid="auto-payout-toggle"
              aria-label="Toggle auto payout"
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-obsidian transition-transform ${aw.enabled ? "translate-x-6" : ""}`} />
            </button>
          </div>
          {aw.enabled && (
            <div className="mt-4 space-y-4">
              <div className="flex gap-2">
                {[{ id: "threshold", label: "At threshold" }, { id: "daily", label: "Daily" }, { id: "weekly", label: "Weekly" }].map((m) => (
                  <button key={m.id} onClick={() => setAw({ ...aw, mode: m.id })} className={`px-4 py-1.5 rounded-full text-xs transition-all ${aw.mode === m.id ? "btn-gold" : "btn-ghost"}`} data-testid={`auto-payout-mode-${m.id}`}>
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-3 flex-wrap">
                <div>
                  <label className="text-xs text-slate-500 font-mono">Currency</label>
                  <select value={aw.currency} onChange={(e) => setAw({ ...aw, currency: e.target.value })} className="block bg-black/30 rounded-xl px-3 py-2 mt-1 outline-none border border-white/10 focus:border-gold/40" data-testid="auto-payout-currency">
                    {["ETH", "USDT", "VELVET"].map((c) => <option key={c} className="bg-panel">{c}</option>)}
                  </select>
                </div>
                {aw.mode === "threshold" ? (
                  <div>
                    <label className="text-xs text-slate-500 font-mono">Threshold</label>
                    <input type="number" step="0.01" value={Number.isFinite(aw.threshold) ? aw.threshold : ""} onChange={(e) => setAw({ ...aw, threshold: e.target.value === "" ? "" : parseFloat(e.target.value) })} className="block w-28 bg-black/30 rounded-xl px-3 py-2 mt-1 font-mono outline-none border border-white/10 focus:border-gold/40" data-testid="auto-payout-threshold" />
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 pb-2 max-w-xs">Earnings in {aw.currency} auto-withdraw to your wallet every {aw.mode === "daily" ? "24 hours" : "7 days"}.</p>
                )}
                <button onClick={() => saveAutoWithdraw({ ...aw, enabled: true })} disabled={savingAw} className="btn-gold rounded-xl px-5 py-2 text-sm" data-testid="auto-payout-save">
                  {savingAw ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          )}
        </div>

        {(data.withdrawals || []).length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/10">
            <p className="text-xs uppercase tracking-widest font-mono text-gold/80 mb-3">Payout History</p>            <div className="space-y-2 max-h-40 overflow-auto no-scrollbar">
              {data.withdrawals.map((w) => (
                <div key={w.id} className="flex items-center justify-between text-sm" data-testid="withdrawal-row">
                  <a href={`https://sepolia.etherscan.io/tx/${w.tx_hash}`} target="_blank" rel="noreferrer" className="font-mono text-cyan text-xs hover:underline truncate max-w-[55%]">
                    {w.tx_hash.slice(0, 14)}…
                  </a>
                  <span className="text-xs text-green-400 capitalize">{w.status}</span>
                  <span className="font-mono text-gold text-sm">{w.amount} {w.currency}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="glass gold-border rounded-2xl p-5">
          <h3 className="font-display font-bold mb-4">Recent Transactions</h3>
          <div className="space-y-3 max-h-72 overflow-auto no-scrollbar">
            {data.transactions.length === 0 && <p className="text-sm text-slate-500">No transactions yet.</p>}
            {data.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center gap-3" data-testid="transaction-row">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center ${tx.amount < 0 ? "bg-crimson/15 text-crimson" : "bg-green-500/15 text-green-400"}`}>
                  {tx.amount < 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{tx.meta}</p>
                  <p className="text-xs text-slate-500 capitalize">{tx.kind}</p>
                </div>
                <span className={`font-mono text-sm ${tx.amount < 0 ? "text-crimson" : "text-green-400"}`}>{tx.amount > 0 ? "+" : ""}{tx.amount} {tx.currency}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass gold-border rounded-2xl p-5">
          <h3 className="font-display font-bold mb-4">Edit Profile</h3>
          <div className="space-y-3">
            <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Display name" className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="profile-name-input" />
            <input value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} placeholder="City" className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="profile-city-input" />
            <textarea value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} rows={3} placeholder="Bio" className="w-full bg-black/30 rounded-xl px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40 resize-none" data-testid="profile-bio-input" />
            <button onClick={saveProfile} disabled={saving} className="btn-gold rounded-xl w-full py-2.5 flex items-center justify-center gap-2" data-testid="profile-save-button">
              <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save Profile"}
            </button>
          </div>
        </div>
      </div>

      <div className="glass gold-border rounded-2xl p-5 mt-6">
        <h3 className="font-display font-bold mb-4 flex items-center gap-2"><Package className="w-5 h-5 text-gold" /> My Orders</h3>
        {data.orders.length === 0 ? <p className="text-sm text-slate-500">No orders yet.</p> : (
          <div className="space-y-2">
            {data.orders.map((o) => (
              <div key={o.id} className="flex justify-between text-sm border-b border-white/5 pb-2" data-testid="order-row">
                <span className="text-slate-300">{o.title}</span>
                <span className="font-mono text-gold">{o.price} {o.currency}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
