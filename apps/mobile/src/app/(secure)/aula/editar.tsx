import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { ClassEditor } from "@/screens/classes";

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: Id<"classes"> }>();
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Aula recorrente" }} />
      <ClassEditor id={id} />
    </Access>
  );
}
