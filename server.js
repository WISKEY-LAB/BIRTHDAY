const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const root = __dirname;
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 8765);
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8"
};
const recentSubmissions = new Map();

function respondJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function getWebhookUrl() {
  const value = process.env.DISCORD_WEBHOOK_URL;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "discord.com" && url.pathname.startsWith("/api/webhooks/")) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

async function handleAddressSubmission(request, response) {
  const origin = request.headers.origin;
  try {
    if (!origin || new URL(origin).host !== request.headers.host) {
      respondJson(response, 403, { error: "This form can only be submitted from the birthday website." });
      return;
    }
  } catch {
    respondJson(response, 403, { error: "This form can only be submitted from the birthday website." });
    return;
  }

  if (!request.headers["content-type"]?.startsWith("application/json")) {
    respondJson(response, 415, { error: "The form request must be JSON." });
    return;
  }

  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) {
    respondJson(response, 503, { error: "Discord webhook is not configured on the server." });
    return;
  }

  const address = request.socket.remoteAddress || "local";
  const now = Date.now();
  if (now - (recentSubmissions.get(address) || 0) < 15000) {
    respondJson(response, 429, { error: "Please wait a moment before trying again." });
    return;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) {
      respondJson(response, 413, { error: "The submitted form is too large." });
      return;
    }
    chunks.push(chunk);
  }

  let submission;
  try {
    submission = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    respondJson(response, 400, { error: "The form data is invalid." });
    return;
  }

  if (
    submission.consent !== true ||
    submission.gift !== "The mystery gift box" ||
    typeof submission.address !== "string" ||
    submission.address.trim().length < 8 ||
    submission.address.trim().length > 1500
  ) {
    respondJson(response, 400, { error: "Please provide a valid address and confirm the sharing notice." });
    return;
  }

  const content = [
    "Qirat's birthday gift request",
    `Gift: ${submission.gift}`,
    `Delivery address: ${submission.address.trim()}`
  ].join("\n");

  try {
    const discordResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } })
    });
    if (!discordResponse.ok) {
      console.error("Discord rejected a gift address submission with status", discordResponse.status);
      respondJson(response, 502, { error: "Discord could not receive the request. Please try again later." });
      return;
    }
  } catch {
    console.error("Could not deliver a gift address submission to Discord.");
    respondJson(response, 502, { error: "Could not reach Discord. Please try again later." });
    return;
  }

  recentSubmissions.set(address, now);
  respondJson(response, 200, { ok: true });
}

const server = http.createServer(async (request, response) => {
  if (request.method === "POST" && request.url === "/api/address") {
    await handleAddressSubmission(request, response);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD, POST" });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end();
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  if (relativePath.split(/[\\/]/).some((part) => part.startsWith("."))) {
    response.writeHead(404);
    response.end();
    return;
  }

  const filePath = path.resolve(root, relativePath);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(404);
    response.end();
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Length": stats.size,
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(port, host, () => {
  console.log(`Birthday site running at http://${host}:${port}`);
});
