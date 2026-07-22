import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import axios from "axios";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connectDb();
  const id = (await context.params).id;

  const booking = await Booking.findOneAndUpdate(
    {
      _id: id,
      status: { $in: ["requested", "confirmed", "arriving", "arrived"] },
    },
    { status: "cancelled" },
    { new: true }
  );

  if (!booking) {
    return NextResponse.json(
      { message: "Ride cannot be cancelled or not found" },
      { status: 400 }
    );
  }

  if (booking.driver) {
    try {
      await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER}/emit`, {
        userId: booking.driver,
        event: "booking-updated",
        data: { bookingId: booking._id, status: "cancelled" },
      });
    } catch (err) {
      console.error("Failed to emit socket cancellation to driver:", err);
    }
  }

  return NextResponse.json({ success: true, booking });
}