import { connection } from "next/server";
import { handleError, json } from "@/server/http";
import { getHospital } from "@/server/store";

export async function GET(): Promise<Response> {
  await connection(); // live data (paused doctors), never prerendered
  try {
    return json(getHospital());
  } catch (error) {
    return handleError(error, "hospital");
  }
}
