import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { SessionDetails } from "@/screens/session-details";

export default function Route() {
  const { id } = useLocalSearchParams<{ id: Id<"classSessions"> }>();
  return (
    <Access>
      <Stack.Screen options={{ headerShown: false }} />
      <SessionDetails id={id} />
    </Access>
  );
}
