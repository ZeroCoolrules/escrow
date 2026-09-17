import React, { useEffect, useState, useRef } from "react";
import api from "../lib/api";
import { streamSSE } from "../lib/stream";
import { PageLoader, SectionHeader, Spinner } from "../components/common";
import { Send, Heart, MessageCircle } from "lucide-react";

export default function Messages() {
  const [matches, setMatches] = useState(null);
  const [active, setActive] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { api.get("/dating/matches").then((r) => { setMatches(r.data); if (r.data[0]) openChat(r.data[0]); }); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, sending]);

  const openChat = async (m) => {
    setActive(m);
    const { data } = await api.get(`/messages/${m.id}`);
    setMsgs(data);
  };

  const send = async () => {
    if (!input.trim() || sending) return;
    const text = input.trim();
    setMsgs((m) => [...m, { id: "u" + Math.random(), sender: "me", text }]);
    setInput(""); setSending(true);
    const replyId = "r" + Math.random();
    setMsgs((m) => [...m, { id: replyId, sender: "them", text: "" }]);
    try {
      await streamSSE(`/messages/${active.id}/stream`, { text },
        (delta) => setMsgs((m) => m.map((x) => x.id === replyId ? { ...x, text: x.text + delta } : x)),
        () => setSending(false)
      );
    } catch {
      setMsgs((m) => m.map((x) => x.id === replyId ? { ...x, text: "Hey! 😊" } : x));
      setSending(false);
    }
  };

  if (!matches) return <PageLoader />;

  return (
    <div>
      <SectionHeader eyebrow="Connections" title="Messages" subtitle="Chat with your matches. They reply with AI-powered personalities." />
      {matches.length === 0 ? (
        <div className="glass gold-border rounded-2xl p-12 text-center" data-testid="messages-empty">
          <Heart className="w-12 h-12 text-gold mx-auto mb-4" />
          <h3 className="font-display text-xl font-bold">No matches yet</h3>
          <p className="text-slate-400 mt-2">Head to Dating and start swiping to make connections.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-[280px_1fr] gap-6 glass gold-border rounded-2xl overflow-hidden" style={{ height: 560 }}>
          <div className="border-r border-white/10 overflow-auto no-scrollbar">
            {matches.map((m) => (
              <button key={m.id} onClick={() => openChat(m)} className={`w-full flex items-center gap-3 p-4 text-left transition-colors ${active?.id === m.id ? "bg-gold/10" : "hover:bg-white/5"}`} data-testid="match-list-item">
                <img src={m.photo} alt={m.name} className="w-11 h-11 rounded-full object-cover" />
                <div>
                  <p className="font-semibold text-sm">{m.name}</p>
                  <p className="text-xs text-slate-500">Matched ❤️</p>
                </div>
              </button>
            ))}
          </div>
          <div className="flex flex-col">
            {active ? (
              <>
                <div className="flex items-center gap-3 p-4 border-b border-white/10">
                  <img src={active.photo} alt={active.name} className="w-9 h-9 rounded-full object-cover" />
                  <span className="font-semibold">{active.name}</span>
                </div>
                <div className="flex-1 overflow-auto p-4 space-y-3 no-scrollbar" data-testid="dm-messages">
                  {msgs.length === 0 && <p className="text-center text-slate-500 text-sm mt-8">Say hi to {active.name} 👋</p>}
                  {msgs.map((m) => (
                    <div key={m.id} className={`flex ${m.sender === "me" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.sender === "me" ? "btn-gold" : "glass border border-white/10 text-slate-200"}`}>
                        {m.text ? m.text : <Spinner className="w-4 h-4 text-gold" />}
                      </div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
                <div className="p-3 border-t border-white/10 flex gap-2">
                  <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={`Message ${active.name}…`} className="flex-1 bg-black/30 rounded-full px-4 py-2.5 outline-none border border-white/10 focus:border-gold/40" data-testid="dm-input" />
                  <button onClick={send} disabled={sending} className="btn-gold rounded-full px-4" data-testid="dm-send-button"><Send className="w-4 h-4" /></button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500"><MessageCircle className="w-6 h-6 mr-2" /> Select a match</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
