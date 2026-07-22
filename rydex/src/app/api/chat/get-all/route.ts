import { NextResponse } from "next/server";
import ChatMessage from "@/models/chatMessage.model";
import Booking from "@/models/booking.model";
import connectDb from "@/lib/db";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { rideId } = await req.json();
    if (!rideId) {
      return NextResponse.json({ message: "Ride ID required" }, { status: 400 });
    }

    await connectDb();

    const booking = await Booking.findById(rideId);
    if (!booking) {
      return NextResponse.json({ message: "Ride not found" }, { status: 404 });
    }

    const userIdStr = String(session.user.id);
    const isUser = String(booking.user) === userIdStr;
    const isDriver = String(booking.driver) === userIdStr;

    if (!isUser && !isDriver && session.user.role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const messages = await ChatMessage.find({ rideId }).sort({ createdAt: 1 });

    return NextResponse.json({ messages });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || "Server error" },
      { status: 500 }
    );
  }
}