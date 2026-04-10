import express from "express";
import { createServer as createViteServer } from "vite";
import dns from "dns/promises";
import https from "https";
import http from "http";
import net from "net";
import path from "path";
import crypto from "crypto";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // OSINT Engine - Gravatar Email Enumeration
  const EMAIL_DOMAINS = [
    "gmail.com", "yahoo.com", "outlook.com", "hotmail.com",
    "protonmail.com", "icloud.com", "aol.com", "mail.com",
    "runehall.com", "rh420.xyz"
  ];

  function generateEmails(username: string): string[] {
    const emails: string[] = [];
    const clean = username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const lower = username.toLowerCase();
    
    for (const domain of EMAIL_DOMAINS) {
      emails.push(`${lower}@${domain}`);
      emails.push(`${clean}@${domain}`);
      emails.push(`${lower}1@${domain}`);
      emails.push(`${lower}123@${domain}`);
      emails.push(`${lower}_@${domain}`);
      emails.push(`${lower}.@${domain}`);
      
      for (const sep of ['.', '_', '-']) {
        if (clean.length > 3) {
          const mid = Math.floor(clean.length / 2);
          emails.push(`${clean.slice(0, mid)}${sep}${clean.slice(mid)}@${domain}`);
        }
      }
    }
    return [...new Set(emails)].slice(0, 30);
  }

  app.post("/api/osint/scan", async (req, res) => {
    const { usernames } = req.body;
    if (!Array.isArray(usernames)) return res.status(400).json({ error: "Invalid input" });

    const results = [];

    for (const username of usernames) {
      const emails = generateEmails(username);
      
      for (const email of emails.slice(0, 15)) {
        const hash = crypto.createHash('md5').update(email.trim().toLowerCase()).digest('hex');
        try {
          const response = await fetch(`https://www.gravatar.com/${hash}.json`, {
            headers: { 'User-Agent': 'Mozilla/5.0' }
          });
          
          if (response.ok) {
            const data = await response.json();
            results.push({
              username,
              email,
              profile: data.entry?.[0] || {}
            });
            break; // Found it, stop checking emails for this user
          }
        } catch (e) {
          // Ignore fetch errors
        }
        // Small delay to prevent rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    res.json({ results });
  });

  // Live Target Recon
  app.get("/api/target/:domain", async (req, res) => {
    const domain = req.params.domain;
    try {
      const ips = await dns.resolve4(domain).catch(() => []);
      
      let headers = {};
      let statusCode = null;
      
      try {
        await new Promise((resolve, reject) => {
          const request = https.request(`https://${domain}`, { method: 'HEAD', timeout: 3000 }, (response) => {
            headers = response.headers;
            statusCode = response.statusCode;
            resolve(null);
          });
          request.on('error', reject);
          request.on('timeout', () => { request.destroy(); reject(new Error('Timeout')); });
          request.end();
        });
      } catch (e) {
        // Ignore HTTP errors
      }

      res.json({ domain, ips, headers, statusCode, timestamp: new Date().toISOString() });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  // Live Port Scanner (Safe Recon)
  app.get("/api/scan/:ip", async (req, res) => {
    const ip = req.params.ip;
    const ports = [21, 22, 80, 443, 3000, 3306, 5000, 6379, 8000, 8080, 27017];
    const results: Record<number, string> = {};

    const checkPort = (port: number): Promise<void> => {
      return new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(1500); // 1.5s timeout for fast scanning
        
        socket.on('connect', () => {
          results[port] = 'OPEN';
          socket.destroy();
          resolve();
        });
        
        socket.on('timeout', () => {
          results[port] = 'TIMEOUT';
          socket.destroy();
          resolve();
        });
        
        socket.on('error', (err) => {
          results[port] = 'CLOSED';
          resolve();
        });
        
        socket.connect(port, ip);
      });
    };

    await Promise.all(ports.map(checkPort));
    res.json({ ip, ports: results, timestamp: new Date().toISOString() });
  });

  // Live Latency & Auth Endpoint Check
  app.get("/api/ping/:host", async (req, res) => {
    const host = req.params.host;
    const start = Date.now();
    try {
      let statusCode = null;
      await new Promise((resolve, reject) => {
        const protocol = host.includes('151.0.214.242') ? http : https;
        const reqObj = protocol.request(
          host.includes('151.0.214.242') ? `http://${host}` : `https://${host}`, 
          { method: 'HEAD', timeout: 2000 }, 
          (response) => {
            statusCode = response.statusCode;
            resolve(null);
          }
        );
        reqObj.on('error', reject);
        reqObj.on('timeout', () => { reqObj.destroy(); reject(new Error('timeout')); });
        reqObj.end();
      });
      res.json({ host, latency: Date.now() - start, status: 'ONLINE', statusCode });
    } catch(e) {
      res.json({ host, latency: -1, status: 'OFFLINE/ERROR', error: String(e) });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
