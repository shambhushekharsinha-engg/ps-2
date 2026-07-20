import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import PartnerBank from "@/models/partnerBank.model";
import razorpay from "@/lib/razorpay";
import axios from "axios";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    if (!signature) {
      return NextResponse.json({ message: "Missing signature" }, { status: 400 });
    }

    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    if (expectedSignature !== signature) {
      return NextResponse.json({ message: "Invalid signature" }, { status: 400 });
    }

    const eventData = JSON.parse(rawBody);
    const eventType = eventData.event;

    // We process the order.paid event, which contains the bookingId in the receipt
    if (eventType === "order.paid") {
      const orderEntity = eventData.payload?.order?.entity;
      const paymentEntity = eventData.payload?.payment?.entity;
      
      const bookingId = orderEntity?.receipt;
      const paymentId = paymentEntity?.id;

      if (!bookingId) {
        return NextResponse.json({ message: "Booking ID missing from receipt" }, { status: 400 });
      }

      await connectDb();
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return NextResponse.json({ message: "Booking not found" }, { status: 404 });
      }

      // If the booking is already confirmed, we don't process it again
      if (booking.paymentStatus !== "paid") {
        const adminCommission = booking.fare * 0.10;
        const partnerAmount = booking.fare - adminCommission;

        booking.paymentStatus = "paid";
        booking.status = "confirmed";
        booking.adminCommission = adminCommission;
        booking.partnerAmount = partnerAmount;

        await booking.save();

        /* TRIGGER RAZORPAY ROUTE SPLIT TRANSFER */
        if (paymentId) {
          try {
            const partnerBank = await PartnerBank.findOne({ owner: booking.driver });
            if (partnerBank?.linkedAccountId) {
              await razorpay.payments.transfer(paymentId, {
                transfers: [
                  {
                    account: partnerBank.linkedAccountId,
                    amount: Math.round(partnerAmount * 100), // convert to paise
                    currency: "INR"
                  }
                ]
              });
            }
          } catch (transferErr) {
            console.error("Webhook Razorpay Route split transfer failed:", transferErr);
          }
        }

        /* NOTIFY FRONTEND VIA SOCKET */
        try {
          await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER}/emit`, {
            userId: booking.user.toString(),
            event: "booking-updated",
            data: {
              bookingId: booking._id,
              status: "confirmed",
            },
          });
        } catch (socketErr) {
          console.error("Webhook socket notification failed:", socketErr);
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("WEBHOOK ERROR:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
