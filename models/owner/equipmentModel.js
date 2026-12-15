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

// Only approved equipment is public. Older documents created before the
// approval flow have no status field; they stay visible so live data is
// not hidden.
export const approvedEquipmentQuery = {
  $or: [{ status: "approved" }, { status: { $exists: false } }, { status: null }],
};

export const isApprovedEquipment = (equipment) => {
  return !equipment?.status || equipment.status === "approved";
};

// Build MongoDB query and sort options for equipment listings.
// All filter values must already be plain strings/numbers (the controllers
// sanitize query params), never objects from the request.
const buildEquipmentQueryAndSort = ({
  baseQuery = null,
  search = "",
  category = "all",
  availability = "all",
  rentalType = "all",
  minPrice = null,
  maxPrice = null,
  sort = "newest",
}) => {
  const conditions = [];

  if (baseQuery) {
    conditions.push(baseQuery);
  }

  const searchValue = typeof search === "string" ? search.trim() : "";

  // Search equipment by name, location, category, brand, or model
  if (searchValue) {
    const searchRegex = escapeRegex(searchValue);

    conditions.push({
      $or: [
        { name: { $regex: searchRegex, $options: "i" } },
        { location: { $regex: searchRegex, $options: "i" } },
        { category: { $regex: searchRegex, $options: "i" } },
        { brand: { $regex: searchRegex, $options: "i" } },
        { model: { $regex: searchRegex, $options: "i" } },
      ],
    });
  }

  // Filter equipment by category
  if (category && category !== "all") {
    conditions.push({ category });
  }

  // Filter equipment by availability
  if (availability && availability !== "all") {
    conditions.push({
      availability: {
        $regex: `^${escapeRegex(availability)}$`,
        $options: "i",
      },
    });
  }

  // Filter by rental type. Legacy documents without a rentalType are
  // treated as "daily" everywhere else, so match them for daily too.
  if (rentalType && rentalType !== "all") {
    const rentalTypeRegex = {
      $regex: `^${escapeRegex(rentalType)}$`,
      $options: "i",
    };

    if (rentalType.toLowerCase() === "daily") {
      conditions.push({
        $or: [
          { rentalType: rentalTypeRegex },
          { rentalType: { $exists: false } },
          { rentalType: null },
          { rentalType: "" },
        ],
      });
    } else {
      conditions.push({ rentalType: rentalTypeRegex });
    }
  }

  // Filter by price range
  const priceQuery = {};
  if (typeof minPrice === "number") priceQuery.$gte = minPrice;
  if (typeof maxPrice === "number") priceQuery.$lte = maxPrice;
  if (Object.keys(priceQuery).length > 0) {
    conditions.push({ price: priceQuery });
  }

  const query =
    conditions.length === 0
      ? {}
      : conditions.length === 1
        ? conditions[0]
        : { $and: conditions };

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

    case "name-asc":
      sortOption = { name: 1 };
      break;

    default:
      sortOption = { createdAt: -1 };
  }

  return { query, sortOption };
};

// Get public (approved) equipment with search, filters, sorting, and
// optional pagination. Without a limit, all matching items are returned
// so existing clients keep working.
export const getAllEquipmentCollection = async ({
  search = "",
  category = "all",
  availability = "all",
  rentalType = "all",
  minPrice = null,
  maxPrice = null,
  sort = "newest",
  limit = null,
  page = 1,
} = {}) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  const { query, sortOption } = buildEquipmentQueryAndSort({
    baseQuery: approvedEquipmentQuery,
    search,
    category,
    availability,
    rentalType,
    minPrice,
    maxPrice,
    sort,
  });

  const total = await equipmentCollection.countDocuments(query);

  let cursor = equipmentCollection.find(query).sort(sortOption);

  if (limit) {
    cursor = cursor.skip((page - 1) * limit).limit(limit);
  }

  const equipment = await cursor.toArray();

  return { equipment, total, page: limit ? page : 1, limit: limit || total };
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

// Get a single public (approved or legacy) equipment item by id
export const getPublicEquipmentById = async (equipmentId) => {
  const equipmentCollection = getOwnerEquipmentCollection();

  return await equipmentCollection.findOne({
    _id: new ObjectId(equipmentId),
    ...approvedEquipmentQuery,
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
