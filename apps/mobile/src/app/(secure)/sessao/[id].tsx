import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { SessionDetails } from "@/screens/classes";

export default function Route() {
  const { id } = useLocalSearchParams<{ id: Id<"classSessions"> }>();
  return (
    <Access>
      <Stack.Screen options={{ title: "Registro da aula" }} />
      <SessionDetails id={id} />
    </Access>
  );
}
