import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { ClassHistory } from "@/screens/classes";

export default function Route() {
  const { id } = useLocalSearchParams<{ id: Id<"classes"> }>();
  return (
    <Access>
      <Stack.Screen options={{ headerShown: false }} />
      <ClassHistory id={id} />
    </Access>
  );
}
