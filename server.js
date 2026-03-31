const express = require("express");

const PORT = Number(process.env.PORT) || 3000;
const TIMEFRAME_MS = 60 * 1000;
const LIMIT = 10;

function createApp() {
  const app = express();
  app.use(express.json());

  const notes = [];
  const requestCounts = new Map();

  function rateLimiter(request, response, next) {
    const userID = request.get("X-User-Id")?.trim();

    if (!userID) {
      return response.status(400).json({
        error: "missing X-User-Id header",
      });
    }

    const now = Date.now();
    const windowStart = Math.floor(now / TIMEFRAME_MS) * TIMEFRAME_MS;

    // Remove stale windows to avoid unbounded map growth in this demo.
    for (const key of requestCounts.keys()) {
      const keyWindow = Number(key.split(":")[1]);
      if (Number.isFinite(keyWindow) && keyWindow < windowStart) {
        requestCounts.delete(key);
      }
    }

    const key = `${userID}:${windowStart}`;
    const count = requestCounts.get(key) || 0;
    const resetInSec = Math.ceil((windowStart + TIMEFRAME_MS - now) / 1000);

    response.setHeader("X-RateLimit-Limit", LIMIT);
    response.setHeader("X-RateLimit-Remaining", Math.max(LIMIT - count, 0));
    response.setHeader("X-RateLimit-Reset", resetInSec);

    if (count >= LIMIT) {
      response.setHeader("Retry-After", resetInSec);
      return response.status(429).json({
        error: "Too Many Requests",
        message: `Rate limit exceeded. Try again in ${resetInSec}s`,
      });
    }

    requestCounts.set(key, count + 1);
    response.setHeader("X-RateLimit-Remaining", LIMIT - (count + 1));

    return next();
  }

  app.use("/notes", rateLimiter);

  app.get("/notes", (_req, res) => {
    res.status(200).json({ notes });
  });

  app.post("/notes", (req, res) => {
    const text = req.body?.text?.trim();

    if (!text) {
      return res.status(400).json({ error: "text is required" });
    }

    const note = {
      id: notes.length + 1,
      text,
      createdAt: new Date().toISOString(),
    };

    notes.push(note);
    return res.status(201).json(note);
  });

  app.get("/", (_req, res) => {
    res.send("API Rate Limiter demo is running");
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = {
  createApp,
  LIMIT,
};
