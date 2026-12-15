// Small helpers shared by the admin and owner analytics endpoints.

export const isPaidBooking = (booking) => booking.paymentStatus === "paid";

// A rental counts as completed once it is paid and confirmed (or later
// marked completed). Unpaid bookings never count.
export const isCompletedRental = (booking) =>
  isPaidBooking(booking) &&
  (booking.status === "confirmed" || booking.status === "completed");

export const sumPaidAmount = (bookings) =>
  bookings
    .filter(isPaidBooking)
    .reduce((sum, booking) => sum + (Number(booking.totalAmount) || 0), 0);

// Build the last 6 months (oldest first), counting bookings created in each
// month and revenue from paid bookings created in that month.
export const buildMonthlyStats = (bookings) => {
  const months = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleString("en-US", {
      month: "short",
      year: "numeric",
    });

    months.push({ month, label, bookings: 0, revenue: 0 });
  }

  for (const booking of bookings) {
    const createdAt = new Date(booking.createdAt);
    if (Number.isNaN(createdAt.getTime())) continue;

    const month = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, "0")}`;
    const bucket = months.find((item) => item.month === month);
    if (!bucket) continue;

    bucket.bookings += 1;
    if (isPaidBooking(booking)) {
      bucket.revenue += Number(booking.totalAmount) || 0;
    }
  }

  return months;
};
