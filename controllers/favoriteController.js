import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import {
  getPublicEquipmentById,
  isValidEquipmentId,
} from "../models/owner/equipmentModel.js";
import { getRentalType } from "../utils/rentalPricing.js";

const getFavoritesCollection = () => getDatabase().collection("favorites");

let favoriteIndexReady = false;

// One favorite per user + equipment. Index creation is best-effort; the
// upsert below already keeps requests idempotent.
const ensureFavoriteIndex = async (favorites) => {
  if (favoriteIndexReady) return;
  favoriteIndexReady = true;

  try {
    await favorites.createIndex(
      { userId: 1, equipmentId: 1 },
      { unique: true }
    );
  } catch (error) {
    console.error("Could not create favorites index:", error.message);
  }
};

// POST /favorites — add equipment to the customer's favorites.
// Adding the same equipment twice is safe and returns the same favorite.
export const addFavorite = async (req, res) => {
  try {
    const equipmentId =
      typeof req.body?.equipmentId === "string"
        ? req.body.equipmentId.trim()
        : "";

    if (!isValidEquipmentId(equipmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    // Only approved (or legacy no-status) equipment can be favorited.
    const equipment = await getPublicEquipmentById(equipmentId);

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    const favorites = getFavoritesCollection();
    await ensureFavoriteIndex(favorites);

    const favorite = await favorites.findOneAndUpdate(
      { userId: req.user.id, equipmentId },
      {
        $setOnInsert: {
          userId: req.user.id,
          equipmentId,
          createdAt: new Date(),
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    return res.status(201).json({
      success: true,
      message: "Added to favorites.",
      data: {
        _id: favorite._id,
        favoriteId: favorite._id,
        equipmentId: favorite.equipmentId,
        createdAt: favorite.createdAt,
      },
    });
  } catch (error) {
    console.error("Error adding favorite:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /favorites — the customer's favorite equipment, newest first.
export const getMyFavorites = async (req, res) => {
  try {
    const db = getDatabase();
    const favorites = await getFavoritesCollection()
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    if (favorites.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Favorites fetched successfully.",
        data: [],
      });
    }

    const equipmentIds = favorites
      .map((favorite) => favorite.equipmentId)
      .filter((id) => isValidEquipmentId(id))
      .map((id) => new ObjectId(id));

    const equipment = await db
      .collection("equipment")
      .find({ _id: { $in: equipmentIds } })
      .toArray();

    const equipmentById = new Map(
      equipment.map((item) => [String(item._id), item])
    );

    // Keep favorite order; skip favorites whose equipment was deleted.
    const data = [];
    for (const favorite of favorites) {
      const item = equipmentById.get(String(favorite.equipmentId));
      if (!item) continue;

      const publicItem = { ...item };
      delete publicItem.ownerId;

      data.push({
        ...publicItem,
        rentalType: getRentalType(item.rentalType),
        favoriteId: favorite._id,
        createdAt: favorite.createdAt,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Favorites fetched successfully.",
      data,
    });
  } catch (error) {
    console.error("Error fetching favorites:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// DELETE /favorites/:equipmentId — remove one favorite.
export const removeFavorite = async (req, res) => {
  try {
    const { equipmentId } = req.params;

    if (!isValidEquipmentId(equipmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const result = await getFavoritesCollection().deleteOne({
      userId: req.user.id,
      equipmentId,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Favorite not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Removed from favorites.",
    });
  } catch (error) {
    console.error("Error removing favorite:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
