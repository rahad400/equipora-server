import express from "express";

import {
  addFavorite,
  getMyFavorites,
  removeFavorite,
} from "../controllers/favoriteController.js";
import verifyToken, { verifyRenter } from "../middleware/verifyToken.js";

const router = express.Router();

// Favorites belong to customers (renters) only.
router.post("/", verifyToken, verifyRenter, addFavorite);
router.get("/", verifyToken, verifyRenter, getMyFavorites);
router.delete("/:equipmentId", verifyToken, verifyRenter, removeFavorite);

export default router;
