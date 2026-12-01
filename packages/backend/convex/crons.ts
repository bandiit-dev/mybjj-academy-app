import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.daily(
  "lembretes de mensalidade",
  { hourUTC: 12, minuteUTC: 15 },
  internal.monthlyReminders.queuePage,
  {},
);

crons.hourly("limpar cotas vencidas", { minuteUTC: 25 }, internal.academyLimits.prune, {});
crons.daily("expirar fotos de turma", { hourUTC: 6, minuteUTC: 25 }, internal.classSessions.expireClassPhotos, {});

export default crons;
