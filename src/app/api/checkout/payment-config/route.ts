import { connection } from "next/server";
import { getRazorpayConfig } from "@/lib/razorpay";

export async function GET() {
  await connection();
  try {
    const config = getRazorpayConfig();
    return Response.json({ razorpayEnabled: Boolean(config) });
  } catch (error) {
    return Response.json({
      error: error instanceof Error ? error.message : "Razorpay configuration is invalid.",
      razorpayEnabled: false,
    }, { status: 503 });
  }
}
