import { API } from "./api";

// POST a JSON body and stream back Server-Sent Events.
// Calls onDelta(text) for each token chunk; onDone() when finished.
export async function streamSSE(path, body, onDelta, onDone) {
  const token = localStorage.getItem("vv_token");
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Stream failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop();
    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") { onDone && onDone(); return; }
      try {
        const obj = JSON.parse(payload);
        if (obj.delta) onDelta(obj.delta);
      } catch {
        /* ignore keep-alive/non-json lines */
      }
    }
  }
  onDone && onDone();
}
