import { NextResponse } from "next/server";
import { stopAllCampaigns } from "@/lib/service";

export async function POST() {
  return NextResponse.json({ stopped: await stopAllCampaigns() });
}
