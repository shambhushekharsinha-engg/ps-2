import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { auth } from "@/auth";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connectDb();
  
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const id =(await context.params).id;
  const booking = await Booking.findById(id);

  if (!booking)
    return NextResponse.json({ message: "Not found" }, { status: 404 });

  if (booking.user.toString() !== session.user.id && booking.driver.toString() !== session.user.id) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  if (booking.status !== "requested") {
    return NextResponse.json({ message: "Invalid status for cancellation" }, { status: 400 });
  }

  booking.status = "cancelled";
  await booking.save();

  return NextResponse.json({ success: true });
}