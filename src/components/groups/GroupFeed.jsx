import React, { useEffect, useState } from "react";
import { Loader2, Pin, Trash2, Send } from "lucide-react";
import { groupAction, groupError, timeAgo } from "@/lib/studyGroups";

const MAX = 500;

export default function GroupFeed({ groupId }) {
  const [posts, setPosts] = useState([]);
  const [canPin, setCanPin] = useState(false);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const data = await groupAction("feed", { groupId });
      setPosts(data.posts || []);
      setCanPin(!!data.can_pin);
      setError("");
    } catch (e) {
      setError(groupError(e, "Couldn't load the feed."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    setPosting(true);
    setError("");
    try {
      await groupAction("post", { groupId, body: text });
      setBody("");
      await load();
    } catch (e) {
      setError(groupError(e, "Couldn't post that."));
    } finally {
      setPosting(false);
    }
  };

  const remove = async (postId) => {
    try {
      await groupAction("deletePost", { groupId, postId });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (e) {
      setError(groupError(e, "Couldn't delete that post."));
    }
  };

  const togglePin = async (post) => {
    try {
      await groupAction("pinPost", { groupId, postId: post.id, pinned: !post.pinned });
      await load();
    } catch (e) {
      setError(groupError(e, "Couldn't pin that post."));
    }
  };

  return (
    <section className="p-5 bg-card border border-border rounded-xl">
      <h2 className="font-display text-2xl text-foreground">Group feed</h2>

      <div className="mt-3">
        <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Post to this group
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, MAX))}
          rows={3}
          placeholder="Share what you're revising…"
          className="w-full mt-1.5 px-3 py-2.5 bg-background border border-border font-body text-sm focus:outline-none focus:border-primary rounded-md resize-none"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {body.length}/{MAX}
          </span>
          <button
            onClick={submit}
            disabled={posting || !body.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity rounded-md"
          >
            {posting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {posting ? "Posting…" : "Post"}
          </button>
        </div>
      </div>

      {error && <p className="mt-3 font-body text-sm text-destructive">{error}</p>}

      {loading ? (
        <div className="py-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" /> Loading…
        </div>
      ) : posts.length === 0 ? (
        <p className="mt-4 font-body text-sm text-muted-foreground">
          Nothing posted yet. Share what you're revising.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {posts.map((post) => (
            <li key={post.id} className={`py-3 ${post.pinned ? "bg-primary/5 px-2 rounded-md" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {post.author_name} · {timeAgo(post.created_date)}
                    {post.pinned && (
                      <span className="ml-2 inline-flex items-center gap-1 text-primary">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                  </p>
                  <p className="mt-1 font-body text-sm text-foreground whitespace-pre-wrap break-words">
                    {post.body}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {canPin && (
                    <button
                      onClick={() => togglePin(post)}
                      aria-label={post.pinned ? "Unpin post" : "Pin post"}
                      className={`p-1.5 rounded-md transition-colors ${
                        post.pinned ? "text-primary" : "text-muted-foreground hover:text-primary"
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {post.can_delete && (
                    <button
                      onClick={() => remove(post.id)}
                      aria-label="Delete post"
                      className="p-1.5 text-muted-foreground hover:text-destructive transition-colors rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}