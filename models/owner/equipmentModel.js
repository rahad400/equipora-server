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

// Get all equipment with search, filters, and sorting
export const getAllEquipmentCollection = async (
  search = "",
  category = "all",
  availability = "all",
  sort = "newest",
) => {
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

  // Filter equipment by category
  if (category && category !== "all") {
    query.category = category;
  }

  // Filter equipment by availability
  if (availability && availability !== "all") {
    query.availability = {
      $regex: `^${escapeRegex(availability)}$`,
      $options: "i",
    };
  }

  // Set sorting option
  let sortOption = { createdAt: -1 };

  switch (sort) {
    case "oldest":
      sortOption = { createdAt: 1 };
      break;

    case "price-asc":
      sortOption = { price: 1 };
      break;

    case "price-desc":
      sortOption = { price: -1 };
      break;

    default:
      sortOption = { createdAt: -1 };
  }

  return await equipmentCollection.find(query).sort(sortOption).toArray();
};



// Get all equipment posted by a specific owner
export const getEquipmentByOwnerId = async (ownerId) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection
    .find({ ownerId })
    .sort({ createdAt: -1 })
    .toArray();
};