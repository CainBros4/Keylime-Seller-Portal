import type { Express } from "express";
import { registerAuthRoutes } from "./routes/auth";
import { registerListingRoutes } from "./routes/listings";
import { registerContentRoutes } from "./routes/content";
import { registerTransactionRoutes } from "./routes/transaction";
import { registerInboundEmailRoutes } from "./routes/inbound-email";

export function registerRoutes(app: Express) {
  registerAuthRoutes(app);
  registerListingRoutes(app);
  registerContentRoutes(app);
  registerTransactionRoutes(app);
  registerInboundEmailRoutes(app);
}
