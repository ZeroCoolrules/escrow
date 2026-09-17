import React, { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import api from "../lib/api";
import { streamSSE } from "../lib/stream";
import { useToast } from "../components/Toast";
import { SectionHeader, Spinner } from "../components/common";
import { Sparkles, Wand2, MessageSquare, Send, Copy } from "lucide-react";

const TABS = [
  { id: "match", label: "Matchmaker", icon: Sparkles },
  { id: "bio", label: "Bio Writer", icon: Wand2 },
  { id: "chat", label: "AI Concierge", icon: MessageSquare },
];

function Matchmaker() {
  const [prefs, setPrefs] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const { push } = useToast();

  const run = async () => {
    if (!prefs.trim()) return;
    setLoading(true); setResult("");
    try { const { data } = await api.post("/ai/matchmaker", { preferences: prefs }); setResult(data.result); }
    catch (e) { push(e?.response?.data?.detail || "AI error", "error"); }
    setLoading(false);
  };

  return (
    <div className="glass gold-border rounded-2xl p-6">
      <p className="text-slate-400 text-sm mb-3">Describe your ideal partner, interests, and vibe. Our AI scores the best matches.</p>
      <textarea value={prefs} onChange={(e) => setPrefs(e.target.value)} rows={3} placeholder="e.g. Creative, into crypto & techno, loves travel and deep conversations…" className="w-full bg-black/30 rounded-xl px-4 py-3 outline-none border border-white/10 focus:border-gold/40 resize-none" data-testid="ai-matchmaker-input" />
      <button onClick={run} disabled={loading || !prefs.trim()} className="btn-gold rounded-xl px-6 py-2.5 mt-3 flex items-center gap-2" data-testid="ai-matchmaker-generate-button">
        {loading ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />} Find My Matches
      </button>
      {result && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5 glass rounded-xl p-4 whitespace-pre-wrap text-sm text-slate-200 leading-relaxed" data-testid="ai-matchmaker-result">
          {result}
        </motion.div>
      )}
    </div>
  );
}

function BioWriter() {
  const [kw, setKw] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const { push } = useToast();
  const run = async () => {
    if (!kw.trim()) return;
    setLoading(true); setResult("");
    try { const { data } = await api.post("/ai/bio", { keywords: kw }); setResult(data.result); }
    catch (e) { push(e?.response?.data?.detail || "AI error", "error"); }
    setLoading(false);
  };
  return (
    <div className="glass gold-border rounded-2xl p-6">
      <p className="text-slate-400 text-sm mb-3">Enter a few words about you — get 3 magnetic profile bios.</p>
      <input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="e.g. artist, wine lover, night owl, NFT collector" className="w-full bg-black/30 rounded-xl px-4 py-3 outline-none border border-white/10 focus:border-gold/40" data-testid="ai-bio-input" />
      <button onClick={run} disabled={loading || !kw.trim()} className="btn-gold rounded-xl px-6 py-2.5 mt-3 flex items-center gap-2" data-testid="ai-bio-generate-button">
        {loading ? <Spinner className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />} Write My Bios
      </button>
      {result && (
        <div className="mt-5 glass rounded-xl p-4 whitespace-pre-wrap text-sm text-slate-200 leading-relaxed relative" data-testid="ai-bio-result">
          <button onClick={() => { navigator.clipboard.writeText(result); push("Copied!", "info"); }} className="absolute top-3 right-3 text-slate-400 hover:text-gold" data-testid="ai-bio-copy"><Copy className="w-4 h-4" /></button>
          {result}
        </div>
      )}
    </div>
  );
}

function Concierge() {
  const [messages, setMessages] = useState([{ role: "assistant", text: "Hi, I'm Velvet — your AI concierge. Ask me anything about dating, bidding, buying NFTs, or your wallet. 💎" }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const sessionId = useRef("chat-" + Math.random().toString(36).slice(2));
  const endRef = useRef(null);
  const { push } = useToast();

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setMessages((m) => [...m, { role: "user", text: msg }]);
    setInput(""); setLoading(true);
    const idx = { current: null };
    setMessages((m) => { idx.current = m.length; return [...m, { role: "assistant", text: "" }]; });
    try {
      await streamSSE("/ai/chat/stream", { session_id: sessionId.current, message: msg },
        (delta) => setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", text: (copy[copy.length - 1].text || "") + delta };
          return copy;
        }),
        () => setLoading(false)
      );
    } catch (e) { push("AI error", "error"); setLoading(false); }
  };

  return (
    <div className="glass gold-border rounded-2xl flex flex-col h-[520px]">
      <div className="flex-1 overflow-auto p-5 space-y-4 no-scrollbar" data-testid="ai-chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "btn-gold" : "glass border border-white/10 text-slate-200"}`}>
              {m.text ? m.text : <Spinner className="w-4 h-4 text-gold" />}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="p-4 border-t border-white/10 flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask Velvet anything…" className="flex-1 bg-black/30 rounded-full px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="ai-chat-input" />
        <button onClick={send} disabled={loading} className="btn-gold rounded-full px-4" data-testid="ai-chat-send"><Send className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

export default function AIMatchmaker() {
  const [tab, setTab] = useState("match");
  return (
    <div className="max-w-2xl mx-auto">
      <SectionHeader eyebrow="Powered by AI" title="AI Studio" subtitle="Smart matchmaking, bio writing, and a 24/7 concierge." />
      <div className="flex gap-2 mb-6">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm transition-all ${tab === t.id ? "btn-gold" : "btn-ghost"}`} data-testid={`ai-tab-${t.id}`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>
      {tab === "match" && <Matchmaker />}
      {tab === "bio" && <BioWriter />}
      {tab === "chat" && <Concierge />}
    </div>
  );
}
