import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { auth } from "@/auth";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  await connectDb();

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const booking = await Booking.findById(params.id);
  if (!booking)
    return NextResponse.json({ message: "Not found" }, { status: 404 });

  if (booking.driver.toString() !== session.user.id) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

booking.status = "completed";
booking.completedAt = new Date();

  await booking.save();

  return NextResponse.json({ success: true });
}