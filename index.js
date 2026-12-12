
import "dotenv/config";

import express from "express";
import cors from "cors";
import { connectToMongoDB } from "./config/db.js";

import equipmentRoutes from "./routers/equipmentRoutes.js";
import ownerEquipmentRoutes from "./routers/owner/equipmentRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

// Public equipment routes
app.use("/equipment", equipmentRoutes);

// Owner equipment routes
app.use("/owner/create/equipment", ownerEquipmentRoutes);

const port = process.env.PORT || 8000;

app.get("/", (req, res) => {
  res.send("Hello equipora-server!");
});

const startServer = async () => {
  try {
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
