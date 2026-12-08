import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { Academy } from "@/screens/academy";

export default function Route() {
  return (
    <Access admin>
      <Stack.Screen options={{ headerShown: false }} />
      <Academy />
    </Access>
  );
}
