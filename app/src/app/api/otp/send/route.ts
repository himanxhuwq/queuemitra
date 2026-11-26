import { otpSendSchema, type OtpSendResponse } from "@/lib/contracts";
import { clientIp, globalRateLimit, handleError, json, rateLimit, readBody } from "@/server/http";
import { sendOtp } from "@/server/otp";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "otp");
    globalRateLimit("otpGlobal");
    const input = await readBody(request, otpSendSchema);
    // The code proves ownership of whichever contact it was sent to: the email or the mobile number.
    const contact = input.channel === "email" ? input.email! : input.phone!;
    const { demoCode } = await sendOtp(clientIp(request), contact, Date.now(), { channel: input.channel, email: input.email });
    const body: OtpSendResponse = demoCode ? { sent: true, channel: input.channel, demoCode } : { sent: true, channel: input.channel };
    return json(body);
  } catch (error) {
    return handleError(error, "otp-send");
  }
}
