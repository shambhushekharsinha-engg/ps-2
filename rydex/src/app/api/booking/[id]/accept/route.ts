import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import axios from "axios";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function POST(
  req: Request,
   context : { params: Promise<{ id: string }> }
) {
  await connectDb();
  
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const id=(await context.params).id
  const booking = await Booking.findById(id);

  if (!booking || booking.status !== "requested")
    return NextResponse.json({ message: "Invalid" }, { status: 400 });

  if (booking.driver.toString() !== session.user.id) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  booking.status = "awaiting_payment";
  booking.paymentDeadline = new Date(Date.now() + 5 * 60 * 1000);

  await booking.save();

  await axios.post(
  `${process.env.NEXT_PUBLIC_SOCKET_SERVER}/emit`,
  {
    userId: booking.user,
    event: "booking-updated",
    data: {
      bookingId: booking._id,
      status: "awaiting_payment",
    },
  }
);

  return NextResponse.json({ success: true });
}