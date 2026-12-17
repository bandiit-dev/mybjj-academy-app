"use node";

import { v } from "convex/values";
import { sendSystemEmail } from "../src/resend";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

export const sendAccountDeletion = internalAction({
  args: {
    requestId: v.id("privacyRequests"),
    kind: v.union(v.literal("received"), v.literal("completed")),
    attempt: v.optional(v.number()),
  },
  handler: async (ctx, { requestId, kind, attempt = 1 }): Promise<void> => {
    const inbox = process.env.PRIVACY_ACCOUNT_DELETION_INBOX;
    if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return;
    const request = await ctx.runQuery(internal.privacy.privacyEmailDetails, { requestId });
    if (!request) return;
    const protocol = `LGPD-${requestId}`;
    try {
      if (inbox && kind === "received") {
        const result = await sendSystemEmail({
          to: inbox, subject: `Solicitação de exclusão da conta ${protocol}`,
          text: `Nova solicitação em Privacidade, no espaço da plataforma. Protocolo ${protocol}.`,
          idempotencyKey: `account-deletion/inbox/${requestId}`,
        });
        if (result.error) throw new Error("Falha ao notificar a equipe de privacidade.");
      }
      const result = await sendSystemEmail({
        to: request.email, subject: `My BJJ Academy · Exclusão de conta · ${protocol}`,
        text: kind === "received"
          ? `Recebemos sua solicitação de exclusão. Protocolo ${protocol}. Enviaremos a conclusão por este e-mail. Previsão de resposta até ${request.dueOn?.split("-").reverse().join("/")}.`
          : `A análise do protocolo ${protocol} foi concluída.\n\n${request.resolution ?? ""}`,
        idempotencyKey: `account-deletion/${kind}/${requestId}`,
      });
      if (result.error) throw new Error("Falha no envio do protocolo de privacidade.");
    } catch {
      if (attempt < 3) await ctx.scheduler.runAfter(attempt * 60_000, internal.privacyEmails.sendAccountDeletion, { requestId, kind, attempt: attempt + 1 });
      else console.error("privacy.account_deletion_email_failed", { requestId, kind });
    }
  },
});
