import { NextRequest, NextResponse } from "next/server"
import connectDb from "@/lib/db"
import User from "@/models/user.model"
import Vehicle from "@/models/vehicle.model"

export async function POST(req: NextRequest) {
  try {
    await connectDb()

    const { latitude, longitude, vehicleType } = await req.json()

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      isNaN(lat) ||
      isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { message: "Invalid latitude or longitude coordinates" },
        { status: 400 }
      );
    }

    // 1️⃣ Find nearby vendors
    const vendors = await User.find({
      role: "vendor",
      isOnline: true,
      vendorStatus: "approved",
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [lng, lat]
          },
          $maxDistance: 5000
        }
      }
    })
      .select("_id")
      .limit(30);

    const vendorIds = vendors.map(v => v._id)

    if (!vendorIds.length) {
      return NextResponse.json({ success: true, vehicles: [] })
    }

    // 2️⃣ Get vehicles of those vendors
    const vehicles = await Vehicle.find({
      owner: { $in: vendorIds },
      status: "approved",
      isActive: true,
      ...(vehicleType && { type: vehicleType })
    }).lean()

    return NextResponse.json({
      success: true,
      vehicles
    })

  } catch (error) {
    return NextResponse.json(
      { success: false },
      { status: 500 }
    )
  }
}