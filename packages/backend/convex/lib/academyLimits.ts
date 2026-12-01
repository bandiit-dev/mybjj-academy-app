import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const hour = 60 * 60 * 1000;
const limits = {
  invitation: { period: hour, perUser: 60, perAcademy: 120 },
  photo: { period: hour, perUser: 60, perAcademy: 240 },
} as const;

export async function reserveAcademyCapacity(
  ctx: Pick<MutationCtx, "db">,
  kind: keyof typeof limits,
  gymId: Id<"gyms">,
  actorId: string,
) {
  const { period, perUser, perAcademy } = limits[kind];
  const expiresAt = (Math.floor(Date.now() / period) + 1) * period;
  const keys = [
    `${kind}:${gymId}:${expiresAt}`,
    `${kind}:${gymId}:${expiresAt}:${actorId}`,
  ];
  const buckets = await Promise.all(
    keys.map((key) =>
      ctx.db
        .query("academyRateLimits")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique(),
    ),
  );
  const scope =
    (buckets[1]?.count ?? 0) >= perUser
      ? "user"
      : (buckets[0]?.count ?? 0) >= perAcademy
        ? "academy"
        : null;
  if (scope) {
    console.warn("security.rate_limit", { kind, scope, gymId });
    return false;
  }
  await Promise.all(
    buckets.map((bucket, index) =>
      bucket
        ? ctx.db.patch(bucket._id, { count: bucket.count + 1 })
        : ctx.db.insert("academyRateLimits", {
            key: keys[index],
            expiresAt,
            count: 1,
          }),
    ),
  );
  return true;
}
