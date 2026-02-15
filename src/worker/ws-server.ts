/**
 * SAFECRYPTOProof WebSocket Server
 *
 * Clients connect and subscribe to session slug channels.
 * Worker publishes events via HTTP POST /publish endpoint.
 *
 * Usage: npx tsx src/worker/ws-server.ts
 * Or via package.json: npm run ws-server
 */

import http from "http";
import { WebSocketServer, WebSocket } from "ws";

const WS_PORT = parseInt(process.env.WS_PORT || "3001", 10);
const WS_SECRET = process.env.WORKER_PUBLISH_SECRET || "dev-secret";

// slug -> Set of connected clients
const channels = new Map<string, Set<WebSocket>>();

// ──── WebSocket Server ────
const server = http.createServer((req, res) => {
  // HTTP endpoint for worker to publish events
  if (req.method === "POST" && req.url === "/publish") {
    const auth = req.headers.authorization;
    if (auth !== `Bearer ${WS_SECRET}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }

    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { slug, event } = JSON.parse(body);
        if (!slug || !event) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Missing slug or event" }));
          return;
        }

        const clients = channels.get(slug);
        if (clients && clients.size > 0) {
          const msg = JSON.stringify(event);
          let sent = 0;
          for (const ws of clients) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(msg);
              sent++;
            }
          }
          console.log(`[WS] Published to ${slug}: ${sent} clients`);
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, clients: clients?.size || 0 }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON" }));
      }
    });
    return;
  }

  // Health check
  if (req.method === "GET" && req.url === "/health") {
    const totalClients = Array.from(channels.values()).reduce((s, c) => s + c.size, 0);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        channels: channels.size,
        totalClients,
      })
    );
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  // Parse slug from URL: ws://host:port/?slug=xxx
  const url = new URL(req.url || "/", `http://localhost:${WS_PORT}`);
  const slug = url.searchParams.get("slug");

  if (!slug) {
    ws.send(JSON.stringify({ error: "Missing ?slug= parameter" }));
    ws.close(1008, "Missing slug");
    return;
  }

  // Subscribe to channel
  if (!channels.has(slug)) {
    channels.set(slug, new Set());
  }
  channels.get(slug)!.add(ws);
  console.log(`[WS] Client subscribed to ${slug} (${channels.get(slug)!.size} clients)`);

  // Send welcome
  ws.send(
    JSON.stringify({
      type: "CONNECTED",
      slug,
      ts: new Date().toISOString(),
    })
  );

  // Handle client messages (heartbeat / ping)
  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === "ping") {
        ws.send(JSON.stringify({ type: "pong", ts: new Date().toISOString() }));
      }
    } catch {
      // ignore
    }
  });

  // Cleanup on disconnect
  ws.on("close", () => {
    const ch = channels.get(slug);
    if (ch) {
      ch.delete(ws);
      if (ch.size === 0) {
        channels.delete(slug);
      }
      console.log(`[WS] Client disconnected from ${slug} (${ch.size} remaining)`);
    }
  });

  ws.on("error", () => {
    const ch = channels.get(slug);
    if (ch) {
      ch.delete(ws);
      if (ch.size === 0) channels.delete(slug);
    }
  });
});

// ──── Start ────
server.listen(WS_PORT, () => {
  console.log("═══════════════════════════════════════════════");
  console.log(`  SAFECRYPTOProof WS Server on port ${WS_PORT}`);
  console.log("═══════════════════════════════════════════════");
  console.log(`  WS:   ws://localhost:${WS_PORT}/?slug=<sessionSlug>`);
  console.log(`  HTTP: http://localhost:${WS_PORT}/publish (POST)`);
  console.log(`  Health: http://localhost:${WS_PORT}/health`);
});

// Graceful shutdown
const shutdown = () => {
  console.log("\n[WS] Shutting down...");
  wss.close();
  server.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
