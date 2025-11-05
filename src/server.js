import "dotenv/config";
import express from "express";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";
import fetch from "node-fetch";
import { corsMiddleware, securityHeaders } from "./security.js";

const {
  FACE_API_URL = "http://localhost:41101",
  DOC_API_URL  = "http://localhost:8080",
  PORT = 4000,
  ALLOWED_ORIGIN = "http://localhost:5173",
} = process.env;

const app = express();

app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));
app.use(securityHeaders);
app.use(corsMiddleware(ALLOWED_ORIGIN));

/**
 * Health check del backend propio
 */
app.get("/health", (_req, res) => {
  res.json({ ok: true, face: FACE_API_URL, doc: DOC_API_URL, ts: Date.now() });
});

/**
 * Proxies FACE API (recomendado: exponer rutas explícitas que realmente uses)
 * - Liveness (activo o pasivo)
 * - Match (selfie vs cara del documento)
 */
app.post("/api/face/liveness", async (req, res) => {
  try {
    const r = await fetch(`${FACE_API_URL}/api/liveness`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    const data = await r.text(); // puede ser stream/json; devolvemos tal cual
    res.status(r.status).type(r.headers.get("content-type") || "application/json").send(data);
  } catch (e) {
    console.error("face/liveness error:", e);
    res.status(502).json({ error: "Bad Gateway (face liveness)" });
  }
});

app.post("/api/face/match", async (req, res) => {
  try {
    const r = await fetch(`${FACE_API_URL}/api/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    const data = await r.text();
    res.status(r.status).type(r.headers.get("content-type") || "application/json").send(data);
  } catch (e) {
    console.error("face/match error:", e);
    res.status(502).json({ error: "Bad Gateway (face match)" });
  }
});

/**
 * Proxy “montado” para DOCUMENT READER
 * Con esto el WebClient puede inicializar con url = `${BACKEND}/api/doc`
 * y todas las llamadas se redirigen a tu DocReader API con licencia
 */
app.use(
  "/api/doc",
  createProxyMiddleware({
    target: DOC_API_URL,
    changeOrigin: true,
    pathRewrite: { "^/api/doc": "" }, // /api/doc/* -> /* en DOC_API_URL
    onProxyReq(proxyReq, req) {
      // Opcional: logging de request size/tipo
      // console.log("Proxy DOC:", req.method, req.originalUrl);
    },
    onError(err, _req, res) {
      console.error("doc proxy error:", err);
      res.status(502).json({ error: "Bad Gateway (doc)" });
    },
  })
);

app.listen(PORT, () => {
  console.log(`✅ Backend Regula escuchando en http://localhost:${PORT}`);
  console.log(`➡ FACE_API_URL = ${FACE_API_URL}`);
  console.log(`➡ DOC_API_URL  = ${DOC_API_URL}`);
});
