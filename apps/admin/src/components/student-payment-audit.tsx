"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { lastCoveredDay } from "@mybjj/backend/convex/lib/studentPlans";
import { usePaginatedQuery } from "convex/react";
import { formatBrl } from "@/utils/currency";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const dateLabel = (value: string) => value.split("-").reverse().join("/");
const actions = {
  recorded: "Baixa",
  corrected: "Correção",
  reversed: "Estorno da baixa",
};

function PaymentSnapshot({
  payment,
}: {
  payment: {
    paid: boolean;
    paidOn?: string;
    amountCents?: number;
    notes: string;
  } | null;
}) {
  if (!payment) return <span>Sem registro</span>;
  return (
    <>
      <strong>{payment.paid ? "Pago" : "Pendente"}</strong>
      {payment.amountCents !== undefined && (
        <small>{formatBrl(payment.amountCents)}</small>
      )}
      {payment.paidOn && <small>{dateLabel(payment.paidOn)}</small>}
      {payment.notes && <small>{payment.notes}</small>}
    </>
  );
}

export function StudentPaymentAudit({
  studentId,
}: {
  studentId: Id<"students">;
}) {
  const { results, loadMore, status } = usePaginatedQuery(
    api.studentPlans.listPaymentEvents,
    { studentId },
    { initialNumItems: 10 },
  );

  return (
    <section
      className="academy-card student-billing"
      aria-labelledby="student-payment-audit"
    >
      <header>
        <h2 id="student-payment-audit">Alterações nos pagamentos</h2>
      </header>
      {status === "LoadingFirstPage" ? (
        <p className="empty-copy" role="status">
          Carregando alterações...
        </p>
      ) : results.length === 0 ? (
        <p className="empty-copy">Nenhuma alteração auditada até agora.</p>
      ) : (
        <>
          <div className="table-scroll">
            <table className="payments-table payment-audit-table">
              <thead>
                <tr>
                  <th scope="col">Alteração</th>
                  <th scope="col">Plano / período</th>
                  <th scope="col">Antes</th>
                  <th scope="col">Depois</th>
                  <th scope="col">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {results.map((event) => (
                  <tr key={event._id}>
                    <td>
                      <strong>{actions[event.kind]}</strong>
                      <small>{event.actorName || event.actorId}</small>
                      <small>{dateTime.format(event.recordedAt)}</small>
                    </td>
                    <td>
                      <strong>{event.planType}</strong>
                      <small>
                        {dateLabel(event.periodStart)} a{" "}
                        {dateLabel(lastCoveredDay(event.periodEnd))}
                      </small>
                    </td>
                    <td>
                      <PaymentSnapshot payment={event.before} />
                    </td>
                    <td>
                      <PaymentSnapshot payment={event.after} />
                    </td>
                    <td>{event.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {status !== "Exhausted" && (
            <div className="students-pagination">
              <button
                type="button"
                className="button secondary"
                disabled={status === "LoadingMore"}
                onClick={() => loadMore(10)}
              >
                {status === "LoadingMore"
                  ? "Carregando..."
                  : "Carregar mais alterações"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
