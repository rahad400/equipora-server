import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import {
  getAllEquipmentCollection,
  getPublicEquipmentById,
  isValidEquipmentId,
} from "../models/owner/equipmentModel.js";
import { getRentalType } from "../utils/rentalPricing.js";
import {
  cleanQueryNumber,
  cleanQueryString,
} from "../utils/queryHelpers.js";

const hideOwnerId = (item) => {
  const publicItem = { ...item };
  delete publicItem.ownerId;
  return publicItem;
};


// Today's date in Bangladesh as YYYY-MM-DD, matching booking dates.
const getTodayDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(
    new Date()
  );

// Quantity shown to customers is what is free right now: total stock
// minus paid bookings that cover today. After a payment the quantity
// goes down, and after the rental end date it comes back up.
const getBookedQuantityToday = async (equipmentIds) => {
  const today = getTodayDate();
  const db = getDatabase();
  const bookings = await db
    .collection("bookings")
    .find({
      equipmentId: { $in: equipmentIds },
      paymentStatus: "paid",
      startDate: { $lte: today },
      endDate: { $gte: today },
    })
    .toArray();

  const bookedByEquipment = new Map();
  for (const booking of bookings) {
    const quantity = Number(booking.quantity);
    if (Number.isInteger(quantity) && quantity > 0) {
      bookedByEquipment.set(
        booking.equipmentId,
        (bookedByEquipment.get(booking.equipmentId) || 0) + quantity
      );
    }
  }
  return bookedByEquipment;
};

const withAvailableQuantity = (item, bookedQuantity) => {
  const totalQuantity = Number(item.quantity) || 0;
  const availableQuantity = Math.max(0, totalQuantity - bookedQuantity);
  return {
    ...item,
    totalQuantity,
    availableQuantity,
    quantity: availableQuantity,
    availability:
      availableQuantity > 0 ? item.availability : "unavailable",
  };
};

const getOwnerPublicProfile = async (ownerId) => {
  if (!ownerId) {
    return {
      name: "Equipment Owner",
    };
  }

  const db = getDatabase();
  const userCollection = db.collection("user");

  const ownerQuery = [{ id: ownerId }, { _id: ownerId }];

  if (typeof ownerId === "string" && /^[a-fA-F0-9]{24}$/.test(ownerId)) {
    ownerQuery.push({ _id: new ObjectId(ownerId) });
  }

  const owner = await userCollection.findOne({ $or: ownerQuery });

  return {
    name: owner?.name || "Equipment Owner",
  };
};

const toPublicEquipmentDetails = async (equipment) => {
  const owner = await getOwnerPublicProfile(equipment.ownerId);
  const bookedByEquipment = await getBookedQuantityToday([
    String(equipment._id),
  ]);
  const publicEquipment = withAvailableQuantity(
    hideOwnerId(equipment),
    bookedByEquipment.get(String(equipment._id)) || 0
  );

  return {
    ...publicEquipment,
    rentalType: getRentalType(equipment.rentalType),
    owner,
  };
};

export const getAllEquipment = async (req, res) => {
  try {
    // Sanitize every query param to a plain string/number so values like
    // ?category[$ne]=x can never inject MongoDB operators.
    const search = cleanQueryString(req.query.search);
    const category = cleanQueryString(req.query.category) || "all";
    const availability = cleanQueryString(req.query.availability) || "all";
    const rentalType = cleanQueryString(req.query.rentalType) || "all";
    const sort = cleanQueryString(req.query.sort) || "newest";
    const minPrice = cleanQueryNumber(req.query.minPrice);
    const maxPrice = cleanQueryNumber(req.query.maxPrice);

    // Pagination is opt-in: without a limit all matches are returned
    // (existing clients rely on this). Limit is capped at 100.
    const rawLimit = cleanQueryNumber(req.query.limit);
    const limit =
      rawLimit && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 100) : null;
    const rawPage = cleanQueryNumber(req.query.page);
    const page = rawPage && rawPage >= 1 ? Math.floor(rawPage) : 1;

    const result = await getAllEquipmentCollection({
      search,
      category,
      availability,
      rentalType,
      minPrice,
      maxPrice,
      sort,
      limit,
      page,
    });

    const bookedByEquipment = await getBookedQuantityToday(
      result.equipment.map((item) => String(item._id))
    );

    res.status(200).json({
      success: true,
      message: "Equipment fetched successfully",
      data: result.equipment.map((item) => ({
        ...withAvailableQuantity(
          hideOwnerId(item),
          bookedByEquipment.get(String(item._id)) || 0
        ),
        rentalType: getRentalType(item.rentalType),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
  } catch (error) {
    console.error("Error fetching equipment:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch equipment",
    });
  }
};

export const getEquipmentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
        data: null,
      });
    }

    const equipment = await getPublicEquipmentById(id);

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment details fetched successfully.",
      data: await toPublicEquipmentDetails(equipment),
    });
  } catch (error) {
    console.error("Error fetching equipment details:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch equipment details.",
      data: null,
    });
  }
};
