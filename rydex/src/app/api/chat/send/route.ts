import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import ChatMessage from "@/models/chatMessage.model";
import Booking from "@/models/booking.model";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDb();

    const { rideId, text } = await req.json();

    if (!rideId || !text) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }

    const booking = await Booking.findById(rideId);
    if (!booking) {
      return NextResponse.json({ message: "Ride not found" }, { status: 404 });
    }

    const userIdStr = String(session.user.id);
    const isUser = String(booking.user) === userIdStr;
    const isDriver = String(booking.driver) === userIdStr;

    if (!isUser && !isDriver) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const msg = await ChatMessage.create({
      rideId,
      text,
      sender: isUser ? "user" : "driver",
    });

    return NextResponse.json({
      success: true,
      message: msg,
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: error.message || "Server error" },
      { status: 500 }
    );
  }
}