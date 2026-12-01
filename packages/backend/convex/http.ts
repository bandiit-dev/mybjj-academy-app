import { readBodyWithinLimit } from "./lib/requestBody";
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { verifyStripeSignature } from "./lib/stripeApi";
import { serve as serveStudentPhoto } from "./studentPhotos";

export const stripeWebhook = httpAction(async(ctx,request)=>{
  const secret=process.env.STRIPE_WEBHOOK_SECRET;
  if(!secret) return new Response("Payments unavailable",{status:503});
  const signature=request.headers.get("stripe-signature");
  if(!signature) return new Response("Missing signature",{status:400});
  let bytes;
  try {
    bytes = await readBodyWithinLimit(request, 2_000_000);
  } catch {
    return new Response("Invalid payload", { status: 400 });
  }
  if (bytes === null) {
    console.warn("security.stripe_payload_limit");
    return new Response("Payload too large", { status: 413 });
  }
  if(!await verifyStripeSignature(bytes,signature,secret)) return new Response("Invalid signature",{status:400});
  let body: string;
  try {
    body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const event=JSON.parse(body);
    if(typeof event.id!=="string"||typeof event.type!=="string"||!Number.isSafeInteger(event.created)||!event.data?.object) return new Response("Invalid event",{status:400});
  } catch { return new Response("Invalid event",{status:400}); }
  try {
    await ctx.runAction(internal.stripe.processWebhook,{event:body});
    return Response.json({received:true});
  } catch {
    console.error("security.stripe_webhook_processing_failed");
    return new Response("Webhook processing failed",{status:500});
  }
});
const http=httpRouter();
http.route({path:"/stripe/webhook",method:"POST",handler:stripeWebhook});
http.route({ path: "/student-photo", method: "GET", handler: serveStudentPhoto });
export default http;
