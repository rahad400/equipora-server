import express from "express";

import {
  createBooking,
  createBookingCheckout,
  getMyBookings,
  getOwnerBookings,
  verifyBookingPayment,
} from "../controllers/bookingController.js";
import verifyToken, {
  verifyOwner,
  verifyRenter,
} from "../middleware/verifyToken.js";

const router = express.Router();

// Create a booking and start Stripe checkout (customers only)
router.post("/", verifyToken, verifyRenter, createBooking);

// Logged-in customer's rentals
router.get("/my", verifyToken, verifyRenter, getMyBookings);

// Rentals of the logged-in owner's equipment
router.get("/owner", verifyToken, verifyOwner, getOwnerBookings);

// Verify a completed Stripe payment from the success page
router.post(
  "/verify-payment",
  verifyToken,
  verifyRenter,
  verifyBookingPayment
);

// Start Stripe checkout again for an unpaid booking
router.post("/:id/checkout", verifyToken, verifyRenter, createBookingCheckout);

export default router;
