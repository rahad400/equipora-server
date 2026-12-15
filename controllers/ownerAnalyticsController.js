import { getOwnerEquipmentCollection } from "../models/owner/equipmentModel.js";
import { getBookingCollection } from "../models/bookingModel.js";
import {
  buildMonthlyStats,
  isCompletedRental,
  sumPaidAmount,
} from "../utils/analytics.js";

// GET /owner/analytics — the logged-in owner's totals and monthly earnings.
// Earnings count paid bookings only; a completed rental is a paid booking
// with status confirmed/completed.
export const getOwnerAnalytics = async (req, res) => {
  try {
    const ownerId = req.user.id;

    const [totalEquipment, bookings] = await Promise.all([
      getOwnerEquipmentCollection().countDocuments({ ownerId }),
      getBookingCollection().find({ ownerId }).toArray(),
    ]);

    const monthlyEarnings = buildMonthlyStats(bookings).map((month) => ({
      month: month.month,
      label: month.label,
      bookings: month.bookings,
      earnings: month.revenue,
      // The client chart reads "revenue", so send the same value with both names.
      revenue: month.revenue,
    }));

    return res.status(200).json({
      success: true,
      message: "Owner analytics fetched successfully.",
      data: {
        totalEquipment,
        totalBookings: bookings.length,
        completedRentals: bookings.filter(isCompletedRental).length,
        totalEarnings: sumPaidAmount(bookings),
        monthlyEarnings,
      },
    });
  } catch (error) {
    console.error("Error fetching owner analytics:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
