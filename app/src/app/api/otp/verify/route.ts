import { otpVerifySchema, type OtpVerifyResponse } from "@/lib/contracts";
import { clientIp, handleError, json, rateLimit, readBody } from "@/server/http";
import { verifyOtp } from "@/server/otp";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "otp");
    const input = await readBody(request, otpVerifySchema);
    verifyOtp(clientIp(request), (input.email ?? input.phone)!, input.code);
    const body: OtpVerifyResponse = { verified: true };
    return json(body);
  } catch (error) {
    return handleError(error, "otp-verify");
  }
}
