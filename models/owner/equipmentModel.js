import { getDatabase } from "../../config/db.js";

// Get the equipment collection from MongoDB
export const getOwnerEquipmentCollection = () => {
  const db = getDatabase();

  return db.collection("equipment");
};

// Escape special characters in search text
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Get all equipment from the database with optional search
export const getAllEquipmentCollection = async (search = "") => {
  const equipmentCollection = getOwnerEquipmentCollection();

  const query = {};
  const searchValue = search.trim();

  // Search equipment by name, brand, or model
  if (searchValue) {
    const searchRegex = escapeRegex(searchValue);

    query.$or = [
      { name: { $regex: searchRegex, $options: "i" } },
      { brand: { $regex: searchRegex, $options: "i" } },
      { model: { $regex: searchRegex, $options: "i" } },
    ];
  }

  return await equipmentCollection
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();
};
