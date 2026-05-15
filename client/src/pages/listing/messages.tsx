import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { apiGet, apiUpload, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatBytes, initials, relativeTime, cn } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";

export default function Messages({ listingId }: { listingId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: msgs } = useQuery<any[]>({
    queryKey: [`/api/listings/${listingId}/messages`],
    queryFn: () => apiGet(`/api/listings/${listingId}/messages`),
    refetchInterval: 8000, // poll every 8 seconds for new messages
  });

  // mark messages as read whenever the list updates
  useEffect(() => {
    if (msgs && msgs.length > 0) {
      apiPost(`/api/listings/${listingId}/messages/read`).catch(() => {});
    }
  }, [msgs, listingId]);

  // scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!body.trim() && !file) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("body", body);
      if (file) fd.append("attachment", file);
      await apiUpload(`/api/listings/${listingId}/messages`, fd);
      setBody("");
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: [`/api/listings/${listingId}/messages`] });
    } catch (err: any) {
      toast({ message: err.message || "Could not send", variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      <h2 className="display text-2xl font-medium">Messages</h2>

      <Card className="flex flex-col" style={{ height: "calc(100vh - 320px)", minHeight: 400 }}>
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {!msgs?.length && (
            <div className="text-center text-sm text-[var(--ink-soft)]/60 py-10">
              No messages yet. Say hi.
            </div>
          )}
          {msgs?.map((m, idx) => {
            const isMe = m.senderId === user?.id;
            const prevSender = idx > 0 ? msgs[idx - 1].senderId : null;
            const showAvatar = prevSender !== m.senderId;
            return (
              <div key={m.id} className={cn("flex gap-3", isMe && "flex-row-reverse")}>
                <div className="w-8 shrink-0 flex justify-center">
                  {showAvatar && (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-medium text-[var(--paper)]"
                      style={{ background: m.sender?.avatarColor || "var(--clay)" }}
                      title={m.sender?.name}
                    >
                      {initials(m.sender?.name || "?")}
                    </div>
                  )}
                </div>
                <div className={cn("max-w-[75%] min-w-0", isMe && "text-right")}>
                  {showAvatar && (
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-soft)]/60 mb-1 px-2">
                      {m.sender?.name} · {m.sender?.role}
                    </div>
                  )}
                  <div
                    className={cn(
                      "inline-block rounded-lg px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words",
                      isMe
                        ? "bg-[var(--ink)] text-[var(--paper)] rounded-br-sm"
                        : "bg-[var(--paper-deep)] text-[var(--ink)] rounded-bl-sm",
                    )}
                  >
                    {m.body}
                    {m.attachmentUrl && (
                      <a
                        href={m.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          "block mt-2 text-xs underline opacity-80 hover:opacity-100",
                          isMe ? "text-[var(--paper)]" : "text-[var(--ink-soft)]",
                        )}
                      >
                        📎 {m.attachmentName} {m.attachmentSize && `· ${formatBytes(m.attachmentSize)}`}
                      </a>
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--ink-soft)]/50 mt-1 px-2">{relativeTime(m.createdAt)}</div>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={send} className="border-t border-[var(--rule)] p-3 flex gap-2 items-end">
          <label className="cursor-pointer p-2 text-[var(--ink-soft)]/70 hover:text-[var(--ink)] transition">
            📎
            <input ref={fileRef} type="file" className="hidden" />
          </label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type a message…"
            className="flex-1 min-h-[44px] max-h-32"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(e as any);
              }
            }}
          />
          <Button type="submit" disabled={submitting || (!body.trim() && !fileRef.current?.files?.[0])}>
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}
