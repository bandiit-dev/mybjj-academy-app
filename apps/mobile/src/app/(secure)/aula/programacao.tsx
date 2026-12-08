import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { Occurrence } from "@/screens/classes";

export default function Route() {
  const { id, date } = useLocalSearchParams<{
    id: Id<"classes">;
    date?: string;
  }>();
  return (
    <Access>
      <Stack.Screen options={{ title: "Programação" }} />
      <Occurrence id={id} initialDate={date} />
    </Access>
  );
}
