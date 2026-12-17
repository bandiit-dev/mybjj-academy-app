import { Stack } from "expo-router";
import { SessionGate } from "@/lib/session";
import { colors } from "@/components/ui";

export default function PrivateLayout() {
  return (
    <SessionGate>
      <Stack
        screenOptions={{
          headerBackButtonDisplayMode: "minimal",
          headerTintColor: colors.ink,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="moderacao" options={{ headerShown: false }} />
      </Stack>
    </SessionGate>
  );
}
