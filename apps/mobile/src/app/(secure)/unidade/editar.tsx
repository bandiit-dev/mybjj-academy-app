import { Stack, useLocalSearchParams } from "expo-router";
import type { Id } from "@/lib/data";
import { Access } from "@/lib/session";
import { UnitEditor } from "@/screens/academy";

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: Id<"unities"> }>();
  return (
    <Access admin>
      <Stack.Screen options={{ title: "Cadastro da unidade" }} />
      <UnitEditor id={id} />
    </Access>
  );
}
