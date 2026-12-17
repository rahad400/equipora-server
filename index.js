import "dotenv/config";

import express from "express";
import cors from "cors";
import { connectToMongoDB } from "./config/db.js";

import equipmentRoutes from "./routers/equipmentRoutes.js";
import ownerEquipmentRoutes from "./routers/owner/equipmentRoutes.js";
import ownerRoutes from "./routers/ownerRoutes.js";
import bookingRoutes from "./routers/bookingRoutes.js";
import favoriteRoutes from "./routers/favoriteRoutes.js";
import adminRoutes from "./routers/adminRoutes.js";
import contactRoutes from "./routers/contactRoutes.js";
import { stripeWebhook } from "./controllers/paymentController.js";

const app = express();
const port = process.env.PORT || 8000;

// Validate required environment variables before starting
const validateEnvironment = () => {
  const hasMongoUri = Boolean(process.env.MONGODB_URI?.trim());
  const hasMongoCreds =
    Boolean(process.env.MONGODB_USR?.trim()) &&
    Boolean(process.env.MONGODB_PWD?.trim());

  if (!hasMongoUri && !hasMongoCreds) {
    throw new Error(
      "Missing MongoDB environment variables. Set MONGODB_URI or MONGODB_USR and MONGODB_PWD."
    );
  }

  if (!process.env.BETTER_AUTH_URL?.trim()) {
    throw new Error(
      "Missing BETTER_AUTH_URL environment variable for JWT verification."
    );
  }
};

// Build list of allowed frontend origins for CORS
const getAllowedOrigins = () => {
  const origins = new Set();

  if (process.env.ALLOWED_ORIGINS) {
    for (const origin of process.env.ALLOWED_ORIGINS.split(",")) {
      const cleanedOrigin = origin.trim().replace(/\/$/, "");
      if (cleanedOrigin) {
        origins.add(cleanedOrigin);
      }
    }
  }

  if (process.env.BETTER_AUTH_URL) {
    origins.add(process.env.BETTER_AUTH_URL.trim().replace(/\/$/, ""));
  }

  if (process.env.CLIENT_URL) {
    origins.add(process.env.CLIENT_URL.trim().replace(/\/$/, ""));
  }

  // Always allow local development, even when the frontend runs on
  // localhost but talks to the deployed production server.
  origins.add("http://localhost:3000");
  origins.add("http://127.0.0.1:3000");

  return Array.from(origins);
};

const allowedOrigins = getAllowedOrigins();

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (curl, server-to-server, health checks)
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS policy."));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Stripe webhook needs the raw body for signature verification, so it is
// registered before the JSON body parser. The handler connects to the
// database itself, after checking the webhook is configured.
app.post(
  "/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook
);

app.use(express.json({ limit: "1mb" }));

// Health check route (does not need the database)
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Equipora server is running.",
  });
});

// Make sure MongoDB is connected before any API route runs. On Vercel
// there is no startup phase, so the first request connects (cached after).
async function ensureDatabaseConnection(req, res, next) {
  try {
    await connectToMongoDB();
    next();
  } catch (error) {
    console.error("Database connection failed:", error.message);
    return res.status(503).json({
      success: false,
      message: "Database is unavailable. Please try again shortly.",
    });
  }
}

// Only API routes need the database; health and unknown routes do not.
app.use(
  ["/equipment", "/owner", "/bookings", "/favorites", "/admin", "/contact"],
  ensureDatabaseConnection
);

// Public equipment routes
app.use("/equipment", equipmentRoutes);

// Owner equipment routes
app.use("/owner/create/equipment", ownerEquipmentRoutes);

// Owner analytics
app.use("/owner", ownerRoutes);

// Customer booking routes
app.use("/bookings", bookingRoutes);

// Customer favorites
app.use("/favorites", favoriteRoutes);

// Admin routes
app.use("/admin", adminRoutes);

// Public contact form
app.use("/contact", contactRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.message === "Origin not allowed by CORS policy.") {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }

  // Malformed JSON body from the client is a 400, not a server error.
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in request body.",
    });
  }

  console.error("Unhandled server error:", err);

  return res.status(err.statusCode || 500).json({
    success: false,
    message: "Internal Server Error",
  });
});

const startServer = async () => {
  try {
    validateEnvironment();
    await connectToMongoDB();

    app.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
  } catch (err) {
    console.error("Server startup failed:", err);
    process.exit(1);
  }
};

// On Vercel the app is exported as a serverless handler instead of
// listening on a port. Locally the server starts as before.
if (!process.env.VERCEL) {
  startServer();
}

export default app;
