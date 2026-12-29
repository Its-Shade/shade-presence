const http = require("http");
const PORT = process.env.PORT || 3000;
const TTL_MS = 150000; // removes offline players after 2.5 mins
const UUID_RE = /^[0-9a-f-]{32,36}$/i;
const online = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [id, ts] of online) if (now - ts > TTL_MS) online.delete(id);
}, 30000);

const readJson = (req) => new Promise((res) => {
  let data = "";
  req.on("data", (c) => { if (data.length < 65536) data += c; });
  req.on("end", () => { try { res(JSON.parse(data || "{}")); } catch { res({}); } });
});

http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if ((req.method === "GET" || req.method === "HEAD") && (req.url === "/health" || req.url === "/")) {
    return res.end(req.method === "HEAD" ? undefined : JSON.stringify({ ok: true, count: online.size }));
  }
  if (req.method === "POST" && req.url === "/heartbeat") {
    const { uuid } = await readJson(req);
    if (typeof uuid === "string" && UUID_RE.test(uuid) && online.size < 50000) {
      online.set(uuid.toLowerCase(), Date.now());
    }
    return res.end(JSON.stringify({ ok: true }));
  }
  if (req.method === "POST" && req.url === "/check") {
    const { uuids } = await readJson(req);
    const now = Date.now();
    const active = Array.isArray(uuids)
      ? uuids.filter((u) => typeof u === "string" && now - (online.get(u.toLowerCase()) || 0) <= TTL_MS)
      : [];
    return res.end(JSON.stringify({ active }));
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "not found" }));
}).listen(PORT, () => console.log("Shade server live on", PORT));
