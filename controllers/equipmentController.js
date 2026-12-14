import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import {
  getAllEquipmentCollection,
  getPublicEquipmentById,
  isValidEquipmentId,
} from "../models/owner/equipmentModel.js";
import { getRentalType } from "../utils/rentalPricing.js";

const hideOwnerId = (item) => {
  const publicItem = { ...item };
  delete publicItem.ownerId;
  return publicItem;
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
  const publicEquipment = hideOwnerId(equipment);

  return {
    ...publicEquipment,
    rentalType: getRentalType(equipment.rentalType),
    owner,
  };
};

export const getAllEquipment = async (req, res) => {
  try {
    const {
      search = "",
      category = "all",
      availability = "all",
      sort = "newest",
    } = req.query;

    const equipment = await getAllEquipmentCollection(
      search,
      category,
      availability,
      sort,
    );

    res.status(200).json({
      success: true,
      message: "Equipment fetched successfully",
      data: equipment.map((item) => ({
        ...hideOwnerId(item),
        rentalType: getRentalType(item.rentalType),
      })),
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
