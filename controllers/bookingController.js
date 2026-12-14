import { getPublicEquipmentById } from "../models/owner/equipmentModel.js";
import {
  createBookingRecord,
  getOverlappingBookedQuantity,
  isObjectIdString,
  toPublicBooking,
} from "../models/bookingModel.js";
import { calculateRentalTotal, getRentalType } from "../utils/rentalPricing.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const cleanText = (value) => {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
};

const isDateOnly = (value) => {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const getTodayDate = () => {
  return new Date().toISOString().slice(0, 10);
};

const readQuantity = (value) => {
  const quantity = typeof value === "number" ? value : Number(value);

  if (!Number.isInteger(quantity) || quantity < 1) {
    return null;
  }

  return quantity;
};

const isEquipmentAvailable = (availability) => {
  return String(availability || "").toLowerCase() === "available";
};

export const createBooking = async (req, res) => {
  try {
    if (req.user?.role !== "customer") {
      const message =
        req.user?.role === "admin"
          ? "Admins cannot book or rent equipment."
          : "Owners cannot book or rent equipment.";

      return res.status(403).json({
        success: false,
        message,
      });
    }

    const equipmentId = cleanText(req.body?.equipmentId);
    const startDate = cleanText(req.body?.startDate);
    const endDate = cleanText(req.body?.endDate);
    const customerName = cleanText(req.body?.customerName);
    const phoneNumber = cleanText(req.body?.phoneNumber);
    const deliveryAddress = cleanText(req.body?.deliveryAddress);
    const notes = cleanText(req.body?.notes);
    const quantity = readQuantity(req.body?.quantity);

    if (!isObjectIdString(equipmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    if (!isDateOnly(startDate) || !isDateOnly(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Please choose valid rental start and end dates.",
      });
    }

    if (startDate < getTodayDate()) {
      return res.status(400).json({
        success: false,
        message: "The rental start date cannot be in the past.",
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: "The rental end date cannot be earlier than the start date.",
      });
    }

    if (quantity === null) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 1.",
      });
    }

    if (!customerName) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required.",
      });
    }

    const phoneDigits = phoneNumber.replace(/\D/g, "");

    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number.",
      });
    }

    if (!deliveryAddress) {
      return res.status(400).json({
        success: false,
        message: "Delivery address is required.",
      });
    }

    const equipment = await getPublicEquipmentById(equipmentId);

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    if (!isEquipmentAvailable(equipment.availability)) {
      return res.status(400).json({
        success: false,
        message: "This equipment is not available for booking.",
      });
    }

    const availableQuantity = Number(equipment.quantity);

    if (!Number.isInteger(availableQuantity) || availableQuantity < 1) {
      return res.status(400).json({
        success: false,
        message: "This equipment does not have any available quantity.",
      });
    }

    const overlappingQuantity = await getOverlappingBookedQuantity(
      equipmentId,
      startDate,
      endDate,
    );
    const remainingQuantity = availableQuantity - overlappingQuantity;

    if (quantity > remainingQuantity) {
      return res.status(400).json({
        success: false,
        message:
          remainingQuantity < 1
            ? "This equipment is fully booked for the selected dates."
            : `Only ${remainingQuantity} item(s) are available for the selected dates.`,
      });
    }

    const pricing = calculateRentalTotal({
      price: equipment.price,
      rentalType: equipment.rentalType,
      startDate,
      endDate,
      quantity,
    });

    if (pricing.totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Unable to calculate a valid rental total for these dates.",
      });
    }

    const booking = await createBookingRecord({
      equipmentId,
      equipmentName: equipment.name,
      customerId: req.user.id,
      ownerId: equipment.ownerId,
      customerName,
      phoneNumber,
      deliveryAddress,
      notes,
      startDate,
      endDate,
      quantity,
      rentalType: getRentalType(equipment.rentalType),
      dayCount: pricing.dayCount,
      billingUnits: pricing.billingUnits,
      unitPrice: pricing.unitPrice,
      totalAmount: pricing.totalAmount,
      paymentStatus: "pending",
      status: "pending_payment",
      createdAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message:
        "Booking saved with pending payment. Stripe checkout is not connected yet.",
      data: toPublicBooking(booking),
    });
  } catch (error) {
    console.error("Error creating booking:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
