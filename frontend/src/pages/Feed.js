import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { useToast } from "../components/Toast";
import { PageLoader, SectionHeader, VerifiedBadge } from "../components/common";
import { useWallet } from "../context/WalletContext";
import { Heart, MessageCircle, Coins, Gem, Send, ImagePlus } from "lucide-react";

function Composer({ onPost }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState("");
  const [posting, setPosting] = useState(false);
  const { user } = useWallet();

  const submit = async () => {
    if (!text.trim()) return;
    setPosting(true);
    await onPost(text, image);
    setText(""); setImage(""); setPosting(false);
  };

  return (
    <div className="glass gold-border rounded-2xl p-5 mb-8">
      <div className="flex gap-3">
        <img src={user?.photo} alt="me" className="w-10 h-10 rounded-full object-cover" />
        <div className="flex-1">
          <textarea
            data-testid="post-composer-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share something with the Vault…"
            rows={2}
            className="w-full bg-transparent outline-none resize-none text-slate-100 placeholder:text-slate-500"
          />
          {image && <img src={image} alt="preview" className="rounded-xl mt-2 max-h-52 object-cover" />}
          <div className="flex items-center justify-between mt-2">
            <button
              onClick={() => setImage(image ? "" : "https://images.unsplash.com/photo-1625014618427-fbc980b974f5?crop=entropy&cs=srgb&fm=jpg&q=85&w=800")}
              className="btn-ghost rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5"
              data-testid="post-add-image-button"
            >
              <ImagePlus className="w-4 h-4 text-gold" /> {image ? "Remove image" : "Add image"}
            </button>
            <button onClick={submit} disabled={posting || !text.trim()} className="btn-gold rounded-full px-5 py-1.5 text-sm flex items-center gap-2" data-testid="post-submit-button">
              <Send className="w-4 h-4" /> {posting ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PostCard({ post, onLike, onCollect, onTip, onComment }) {
  const [showComments, setShowComments] = useState(false);
  const [comment, setComment] = useState("");

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass gold-border rounded-2xl overflow-hidden card-hover" data-testid="feed-post">
      <div className="p-5">
        <div className="flex items-center gap-3">
          <img src={post.avatar} alt={post.author} className="w-11 h-11 rounded-full object-cover" />
          <div>
            <div className="flex items-center gap-1.5">
              <Link to={`/creator/${encodeURIComponent(post.author)}`} className="font-semibold hover:text-gold transition-colors" data-testid="feed-author-link">{post.author}</Link>
              <VerifiedBadge show={post.verified} />
            </div>
            <span className="text-xs text-slate-500 font-mono">creator</span>
          </div>
        </div>
        <p className="mt-4 text-slate-200 leading-relaxed">{post.text}</p>
      </div>
      {post.image && <img src={post.image} alt="post" className="w-full max-h-[420px] object-cover" />}
      <div className="p-5">
        <div className="flex items-center gap-6 text-sm">
          <button onClick={() => onLike(post)} className="flex items-center gap-2 text-slate-400 hover:text-crimson transition-colors" data-testid="feed-like-button">
            <Heart className="w-5 h-5" /> {post.likes}
          </button>
          <button onClick={() => setShowComments((s) => !s)} className="flex items-center gap-2 text-slate-400 hover:text-cyan transition-colors" data-testid="feed-comment-toggle">
            <MessageCircle className="w-5 h-5" /> {post.comments?.length || 0}
          </button>
          <button onClick={() => onTip(post)} className="flex items-center gap-2 text-slate-400 hover:text-gold transition-colors" data-testid="feed-tip-button">
            <Coins className="w-5 h-5" /> {post.tips?.toFixed?.(2) ?? post.tips} ETH
          </button>
          <button onClick={() => onCollect(post)} className="ml-auto btn-gold rounded-full px-4 py-1.5 text-xs flex items-center gap-1.5" data-testid="feed-collect-button">
            <Gem className="w-3.5 h-3.5" /> Collect · {post.collects}
          </button>
        </div>

        {showComments && (
          <div className="mt-4 border-t border-white/10 pt-4">
            <div className="space-y-3 max-h-48 overflow-auto no-scrollbar">
              {(post.comments || []).map((c) => (
                <div key={c.id} className="text-sm">
                  <span className="font-semibold text-gold">{c.author}</span>{" "}
                  <span className="text-slate-300">{c.text}</span>
                </div>
              ))}
              {(post.comments || []).length === 0 && <p className="text-sm text-slate-500">Be the first to comment.</p>}
            </div>
            <div className="flex gap-2 mt-3">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add a comment…"
                className="flex-1 bg-black/30 rounded-full px-4 py-2 text-sm outline-none border border-white/10 focus:border-gold/40"
                data-testid="feed-comment-input"
              />
              <button
                onClick={async () => { if (comment.trim()) { await onComment(post, comment); setComment(""); } }}
                className="btn-gold rounded-full px-4 py-2 text-sm"
                data-testid="feed-comment-submit"
              >
                Send
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function Feed() {
  const [posts, setPosts] = useState(null);
  const { push } = useToast();
  const { refreshUser } = useWallet();

  const load = async () => setPosts((await api.get("/feed")).data);
  useEffect(() => { load(); }, []);

  const createPost = async (text, image) => {
    await api.post("/feed", { text, image: image || null });
    push("Posted to the Vault!", "success");
    load();
  };
  const onLike = async (p) => { await api.post(`/feed/${p.id}/like`); load(); };
  const onCollect = async (p) => {
    try { await api.post(`/feed/${p.id}/collect`); push("Collected for 10 VLT", "success"); refreshUser(); load(); }
    catch (e) { push(e?.response?.data?.detail || "Collect failed", "error"); }
  };
  const onTip = async (p) => {
    try { await api.post(`/feed/${p.id}/tip`, { amount: 0.01, currency: "ETH" }); push("Tipped 0.01 ETH", "success"); refreshUser(); load(); }
    catch (e) { push(e?.response?.data?.detail || "Tip failed", "error"); }
  };
  const onComment = async (p, text) => { await api.post(`/feed/${p.id}/comment`, { text }); load(); };

  if (!posts) return <PageLoader />;

  return (
    <div className="max-w-2xl mx-auto">
      <SectionHeader eyebrow="Social" title="The Feed" subtitle="Mintable posts, tips, and collects — social like Zora." />
      <Composer onPost={createPost} />
      <div className="space-y-6">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} onLike={onLike} onCollect={onCollect} onTip={onTip} onComment={onComment} />
        ))}
      </div>
    </div>
  );
}
