import {
  getOwnerEquipmentCollection,
  getEquipmentByOwnerId,
  getOwnerEquipmentById,
  isValidEquipmentId,
  updateOwnerEquipmentById,
  deleteOwnerEquipmentById,
} from "../../models/owner/equipmentModel.js";
import {
  readNewEquipment,
  readEquipmentUpdate,
} from "../../utils/equipmentInput.js";
import { getRentalType } from "../../utils/rentalPricing.js";
import { cleanQueryString } from "../../utils/queryHelpers.js";

// Legacy documents have no status/rentalType; show the effective values.
const toOwnerEquipment = (item) => ({
  ...item,
  rentalType: getRentalType(item.rentalType),
  rentalTerms: item.rentalTerms || "",
  status: item.status || "approved",
});

// Create new equipment. New listings start as "pending" until an admin
// approves them, so they do not appear in the public list yet.
export const createOwnerEquipment = async (req, res) => {
  try {
    const equipmentInput = readNewEquipment(req.body);

    if (equipmentInput.error) {
      return res.status(400).json({
        success: false,
        message: equipmentInput.error,
      });
    }

    const equipmentCollection = getOwnerEquipmentCollection();

    const newEquipment = {
      ...equipmentInput.data,
      status: "pending",
      ownerId: req.user.id,
      createdAt: new Date(),
    };

    const result = await equipmentCollection.insertOne(newEquipment);

    return res.status(201).json({
      success: true,
      message: "Owner's equipment created successfully",
      data: {
        _id: result.insertedId,
        ...newEquipment,
      },
    });
  } catch (error) {
    console.error("Error creating owner's equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Get equipment posted by the logged-in owner
export const getMyEquipment = async (req, res) => {
  try {
    const ownerId = req.user.id;

    const search = cleanQueryString(req.query.search);
    const category = cleanQueryString(req.query.category) || "all";
    const availability = cleanQueryString(req.query.availability) || "all";
    const sort = cleanQueryString(req.query.sort) || "newest";

    const equipment = await getEquipmentByOwnerId(
      ownerId,
      search,
      category,
      availability,
      sort,
    );

    return res.status(200).json({
      success: true,
      message: "Owner equipment fetched successfully",
      data: equipment.map(toOwnerEquipment),
    });
  } catch (error) {
    console.error("Error fetching owner equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Get single equipment belonging to the logged-in owner
export const getMyEquipmentDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user.id;

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const equipment = await getOwnerEquipmentById(id, ownerId);

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment details fetched successfully.",
      data: toOwnerEquipment(equipment),
    });
  } catch (error) {
    console.error("Error fetching equipment details:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};

// Update equipment belonging to the logged-in owner
export const updateOwnerEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user.id;

    // Check whether the equipment ID is valid
    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const equipmentUpdate = readEquipmentUpdate(req.body);

    if (equipmentUpdate.error) {
      return res.status(400).json({
        success: false,
        message: equipmentUpdate.error,
      });
    }

    const result = await updateOwnerEquipmentById(
      id,
      ownerId,
      equipmentUpdate.data,
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment updated successfully.",
    });
  } catch (error) {
    console.error("Error updating equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};

// Delete equipment belonging to the logged-in owner
export const deleteOwnerEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user.id;

    // Check whether the equipment ID is valid
    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    // Delete equipment using equipment ID and owner ID
    const result = await deleteOwnerEquipmentById(id, ownerId);

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment deleted successfully.",
    });
  } catch (error) {
    console.error("Error deleting equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};
