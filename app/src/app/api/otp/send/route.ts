import { otpSendSchema, type OtpSendResponse } from "@/lib/contracts";
import { clientIp, globalRateLimit, handleError, json, rateLimit, readBody } from "@/server/http";
import { sendOtp } from "@/server/otp";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "otp");
    globalRateLimit("otpGlobal");
    const input = await readBody(request, otpSendSchema);
    const { demoCode } = await sendOtp(clientIp(request), input.phone);
    const body: OtpSendResponse = demoCode ? { sent: true, demoCode } : { sent: true };
    return json(body);
  } catch (error) {
    return handleError(error, "otp-send");
  }
}
