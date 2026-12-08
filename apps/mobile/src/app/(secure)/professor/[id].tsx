import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { TeacherHistory } from "@/screens/academy";

export default function Route() {
  const { id } = useLocalSearchParams<{ id: Id<"teachers"> }>();
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Professor" }} />
      <TeacherHistory id={id} />
    </Access>
  );
}
