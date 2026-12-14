import "dotenv/config";

import express from "express";
import cors from "cors";
import { connectToMongoDB } from "./config/db.js";

import equipmentRoutes from "./routers/equipmentRoutes.js";
import ownerEquipmentRoutes from "./routers/owner/equipmentRoutes.js";
import bookingRoutes from "./routers/bookingRoutes.js";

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

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
  }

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

app.use(express.json({ limit: "1mb" }));

// Health check route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Equipora server is running.",
  });
});

// Public equipment routes
app.use("/equipment", equipmentRoutes);

// Owner equipment routes
app.use("/owner/create/equipment", ownerEquipmentRoutes);

// Customer booking routes
app.use("/bookings", bookingRoutes);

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

startServer();
