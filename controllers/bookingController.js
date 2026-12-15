import { getPublicEquipmentById } from "../models/owner/equipmentModel.js";
import {
  createBookingRecord,
  enrichBookingsWithImage,
  getBookingById,
  getBookingCollection,
  getOverlappingBookedQuantity,
  isObjectIdString,
  toPublicBooking,
} from "../models/bookingModel.js";
import { calculateRentalTotal, getRentalType } from "../utils/rentalPricing.js";
import {
  createCheckoutSession,
  getStripe,
  isStripeConfigured,
  markBookingPaid,
} from "../utils/stripePayments.js";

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

// "Today" in Bangladesh time, so a booking for today is not rejected in
// the early morning when UTC is still on the previous day.
const getTodayDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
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

    // Only approved (or legacy no-status) equipment can be booked.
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
      customerEmail: req.user.email || "",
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

    // The booking is saved either way; Stripe checkout is attached when
    // configured. A Stripe failure must not lose the booking.
    if (!isStripeConfigured()) {
      return res.status(201).json({
        success: true,
        message:
          "Booking saved with pending payment. Stripe is not configured on the server yet, so online payment is unavailable.",
        data: {
          ...toPublicBooking(booking),
          checkoutUrl: null,
          stripeConfigured: false,
        },
      });
    }

    try {
      const session = await createCheckoutSession(booking, req.user.email);

      return res.status(201).json({
        success: true,
        message: "Booking created. Redirecting to Stripe checkout.",
        data: {
          ...toPublicBooking(booking),
          checkoutUrl: session.url,
          stripeConfigured: true,
        },
      });
    } catch (stripeError) {
      console.error("Stripe checkout session failed:", stripeError.message);

      return res.status(201).json({
        success: true,
        message:
          "Booking saved with pending payment, but Stripe checkout could not be started. Please try paying again from My Rentals.",
        data: {
          ...toPublicBooking(booking),
          checkoutUrl: null,
          stripeConfigured: true,
        },
      });
    }
  } catch (error) {
    console.error("Error creating booking:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /bookings/my — the logged-in customer's rentals, newest first.
export const getMyBookings = async (req, res) => {
  try {
    const bookings = await getBookingCollection()
      .find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    const enriched = await enrichBookingsWithImage(bookings);

    return res.status(200).json({
      success: true,
      message: "My rentals fetched successfully.",
      data: enriched.map(toPublicBooking),
    });
  } catch (error) {
    console.error("Error fetching my bookings:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// GET /bookings/owner — rentals of the logged-in owner's equipment.
export const getOwnerBookings = async (req, res) => {
  try {
    const bookings = await getBookingCollection()
      .find({ ownerId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    const enriched = await enrichBookingsWithImage(bookings);

    return res.status(200).json({
      success: true,
      message: "Owner rentals fetched successfully.",
      data: enriched.map(toPublicBooking),
    });
  } catch (error) {
    console.error("Error fetching owner bookings:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// POST /bookings/:id/checkout — start Stripe checkout again for an unpaid
// booking that belongs to the logged-in customer.
export const createBookingCheckout = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isObjectIdString(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await getBookingById(id);

    if (!booking || booking.customerId !== req.user.id) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This booking has already been paid.",
      });
    }

    if (!isStripeConfigured()) {
      return res.status(400).json({
        success: false,
        message: "Stripe is not configured on the server yet.",
      });
    }

    const session = await createCheckoutSession(booking, req.user.email);

    return res.status(200).json({
      success: true,
      message: "Stripe checkout session created.",
      data: { checkoutUrl: session.url },
    });
  } catch (error) {
    console.error("Error creating checkout session:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to start Stripe checkout.",
    });
  }
};

// POST /bookings/verify-payment — called from the payment success page.
// Confirms the Stripe session really belongs to this customer and is paid,
// then updates the booking and records the transaction.
export const verifyBookingPayment = async (req, res) => {
  try {
    const sessionId = cleanText(req.body?.sessionId);

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "Stripe session ID is required.",
      });
    }

    if (!isStripeConfigured()) {
      return res.status(400).json({
        success: false,
        message: "Stripe is not configured on the server yet.",
      });
    }

    const session = await getStripe().checkout.sessions.retrieve(sessionId);

    const bookingId =
      session.metadata?.bookingId || session.client_reference_id || "";

    if (!isObjectIdString(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "This payment session is not linked to a booking.",
      });
    }

    const booking = await getBookingById(bookingId);

    if (!booking || booking.customerId !== req.user.id) {
      return res.status(404).json({
        success: false,
        message: "Booking not found for this payment.",
      });
    }

    if (session.payment_status !== "paid") {
      return res.status(400).json({
        success: false,
        message: "Payment has not been completed yet.",
        data: toPublicBooking(booking),
      });
    }

    const updatedBooking = await markBookingPaid(bookingId, session);

    return res.status(200).json({
      success: true,
      message: "Payment verified. Your booking is confirmed.",
      data: toPublicBooking(updatedBooking),
    });
  } catch (error) {
    console.error("Error verifying payment:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to verify payment.",
    });
  }
};
