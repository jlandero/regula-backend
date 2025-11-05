import cors from "cors";

export function corsMiddleware(origin) {
  return cors({
    origin,
    credentials: false,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  });
}

export function securityHeaders(req, res, next) {
  // endurece un poco la superficie
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  // Si sirves imágenes base64 en responses, podrías necesitar permitir blob:
  // res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:");
  next();
}
