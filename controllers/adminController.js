import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import {
  getOwnerEquipmentCollection,
  isValidEquipmentId,
} from "../models/owner/equipmentModel.js";
import {
  enrichBookingsWithImage,
  getBookingCollection,
  toPublicBooking,
} from "../models/bookingModel.js";
import {
  EQUIPMENT_STATUSES,
  readEquipmentUpdate,
} from "../utils/equipmentInput.js";
import { getRentalType } from "../utils/rentalPricing.js";
import {
  buildMonthlyStats,
  isCompletedRental,
  sumPaidAmount,
} from "../utils/analytics.js";

const ROLES = ["customer", "owner", "admin"];

// BetterAuth stores users in the "user" collection. Only safe fields are
// returned here — never password hashes or tokens.
const toAdminUser = (user) => ({
  _id: user._id,
  id: user.id || String(user._id),
  name: user.name || "",
  email: user.email || "",
  role: ROLES.includes(user.role) ? user.role : "customer",
  image: user.image || null,
  createdAt: user.createdAt || null,
});

// Legacy equipment has no status field and is treated as approved in
// public lists, so the admin list shows "approved" for it too.
const toAdminEquipment = (item) => ({
  ...item,
  rentalType: getRentalType(item.rentalType),
  rentalTerms: item.rentalTerms || "",
  status: item.status || "approved",
});

// GET /admin/users
export const getAllUsers = async (req, res) => {
  try {
    const users = await getDatabase()
      .collection("user")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      data: users.map(toAdminUser),
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// PATCH /admin/users/:id/role — change a user's role.
// Note: the role is read from the JWT, so the change applies the next
// time that user logs in / refreshes their token.
export const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const role =
      typeof req.body?.role === "string"
        ? req.body.role.trim().toLowerCase()
        : "";

    if (!ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be customer, owner, or admin.",
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role.",
      });
    }

    const userQuery = [{ id }, { _id: id }];
    if (isValidEquipmentId(id)) {
      userQuery.push({ _id: new ObjectId(id) });
    }

    const result = await getDatabase()
      .collection("user")
      .updateOne(
        { $or: userQuery },
        { $set: { role, updatedAt: new Date() } }
      );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User role updated successfully.",
      data: { id, role },
    });
  } catch (error) {
    console.error("Error updating user role:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /admin/equipment — every listing, including pending/rejected.
export const getAllEquipmentForAdmin = async (req, res) => {
  try {
    const equipment = await getOwnerEquipmentCollection()
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      message: "Equipment fetched successfully.",
      data: equipment.map(toAdminEquipment),
    });
  } catch (error) {
    console.error("Error fetching admin equipment:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// PATCH /admin/equipment/:id/status — approve or reject a listing.
export const updateEquipmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const status =
      typeof req.body?.status === "string"
        ? req.body.status.trim().toLowerCase()
        : "";

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    if (!EQUIPMENT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be pending, approved, or rejected.",
      });
    }

    const result = await getOwnerEquipmentCollection().updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Equipment ${status} successfully.`,
      data: { _id: id, status },
    });
  } catch (error) {
    console.error("Error updating equipment status:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// PUT /admin/equipment/:id — same allowlisted fields as the owner update,
// plus status.
export const updateEquipmentForAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const equipmentUpdate = readEquipmentUpdate(req.body, {
      allowStatus: true,
    });

    if (equipmentUpdate.error) {
      return res.status(400).json({
        success: false,
        message: equipmentUpdate.error,
      });
    }

    const result = await getOwnerEquipmentCollection().updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...equipmentUpdate.data, updatedAt: new Date() } }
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
    console.error("Error updating equipment (admin):", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// DELETE /admin/equipment/:id
export const deleteEquipmentForAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const result = await getOwnerEquipmentCollection().deleteOne({
      _id: new ObjectId(id),
    });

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
    console.error("Error deleting equipment (admin):", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /admin/rentals — all bookings, newest first.
export const getAllRentalsForAdmin = async (req, res) => {
  try {
    const bookings = await getBookingCollection()
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const enriched = await enrichBookingsWithImage(bookings);

    return res.status(200).json({
      success: true,
      message: "Rentals fetched successfully.",
      data: enriched.map(toPublicBooking),
    });
  } catch (error) {
    console.error("Error fetching admin rentals:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /admin/analytics — platform totals and last-6-months bookings.
// Revenue counts paid bookings only; a completed rental is a paid booking
// with status confirmed/completed.
export const getAdminAnalytics = async (req, res) => {
  try {
    const db = getDatabase();

    const [totalUsers, totalEquipment, pendingApprovals, bookings] =
      await Promise.all([
        db.collection("user").countDocuments({}),
        getOwnerEquipmentCollection().countDocuments({}),
        getOwnerEquipmentCollection().countDocuments({ status: "pending" }),
        getBookingCollection().find({}).toArray(),
      ]);

    return res.status(200).json({
      success: true,
      message: "Admin analytics fetched successfully.",
      data: {
        totalUsers,
        totalEquipment,
        totalBookings: bookings.length,
        pendingApprovals,
        completedRentals: bookings.filter(isCompletedRental).length,
        totalRevenue: sumPaidAmount(bookings),
        monthlyBookings: buildMonthlyStats(bookings),
      },
    });
  } catch (error) {
    console.error("Error fetching admin analytics:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
