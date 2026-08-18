import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import multer from "multer";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// Trust exactly one ingress proxy hop (the Replit reverse proxy) so that
// express-rate-limit and req.ip resolve the real client IP from
// X-Forwarded-For rather than the proxy peer address.
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    res.status(400).json({ error: "That file is larger than 10 MB. Try a lighter export." });
    return;
  }
  if (error instanceof Error && error.message.startsWith("Unsupported file type")) {
    res.status(400).json({ error: error.message });
    return;
  }
  logger.error({ err: error }, "Unhandled API error");
  res.status(500).json({ error: "Something went wrong on the server. Please try again." });
});

export default app;
