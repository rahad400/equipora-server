import { ObjectId } from "mongodb";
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

// Build MongoDB query and sort options for equipment listings
const buildEquipmentQueryAndSort = ({
  baseQuery = {},
  search = "",
  category = "all",
  availability = "all",
  sort = "newest",
}) => {
  const query = { ...baseQuery };
  const searchValue = typeof search === "string" ? search.trim() : "";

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

  return { query, sortOption };
};

// Get all equipment with search, filters, and sorting
export const getAllEquipmentCollection = async (
  search = "",
  category = "all",
  availability = "all",
  sort = "newest",
) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  const { query, sortOption } = buildEquipmentQueryAndSort({
    search,
    category,
    availability,
    sort,
  });

  return await equipmentCollection.find(query).sort(sortOption).toArray();
};

// Get all equipment posted by a specific owner
export const getEquipmentByOwnerId = async (
  ownerId,
  search = "",
  category = "all",
  availability = "all",
  sort = "newest",
) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  const { query, sortOption } = buildEquipmentQueryAndSort({
    baseQuery: { ownerId },
    search,
    category,
    availability,
    sort,
  });

  return await equipmentCollection.find(query).sort(sortOption).toArray();
};

// A real MongoDB id is exactly 24 hex characters.
// ObjectId.isValid() also accepts some other strings, so do not use it alone.
export const isValidEquipmentId = (equipmentId) => {
  return (
    typeof equipmentId === "string" && /^[a-fA-F0-9]{24}$/.test(equipmentId)
  );
};

// Get a single public equipment item by id
export const getPublicEquipmentById = async (equipmentId) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection.findOne({
    _id: new ObjectId(equipmentId),
  });
};

// Get a single equipment item belonging to a specific owner
export const getOwnerEquipmentById = async (equipmentId, ownerId) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection.findOne({
    _id: new ObjectId(equipmentId),
    ownerId,
  });
};

// Update equipment belonging to a specific owner
export const updateOwnerEquipmentById = async (
  equipmentId,
  ownerId,
  updateData,
) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection.updateOne(
    {
      _id: new ObjectId(equipmentId),
      ownerId,
    },
    {
      $set: {
        ...updateData,
        updatedAt: new Date(),
      },
    },
  );
};

// Delete equipment belonging to a specific owner
export const deleteOwnerEquipmentById = async (
  equipmentId,
  ownerId
) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection.deleteOne({
    _id: new ObjectId(equipmentId),
    ownerId,
  });
};