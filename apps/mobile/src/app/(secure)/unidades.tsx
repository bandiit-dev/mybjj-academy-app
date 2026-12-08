import { Stack } from "expo-router";
import { Access } from "@/lib/session";
import { Units } from "@/screens/academy";

export default function Route() {
  return (
    <Access admin>
      <Stack.Screen options={{ headerShown: false }} />
      <Units />
    </Access>
  );
}
