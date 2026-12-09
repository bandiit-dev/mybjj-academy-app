import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { reloadAppAsync } from "expo";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Component, useEffect, useState, type ReactNode } from "react";
import { LaunchScreen } from "@/components/launch-screen";
import { appVersionFonts } from "@/components/app-version";
import {
  Button,
  Copy,
  Notice,
  Page,
  Title,
  colors,
  useTask,
} from "@/components/ui";

// Convex appends its API paths directly to the deployment URL.
const url = process.env.EXPO_PUBLIC_CONVEX_URL?.trim().replace(/\/+$/, "");
const clerkKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const convex = url ? new ConvexReactClient(url) : null;
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <Page>
        <Title>Não foi possível carregar a tela</Title>
        <Copy>Confira a conexão e tente novamente.</Copy>
        <Button
          label="Tentar novamente"
          onPress={() => this.setState({ failed: false })}
        />
      </Page>
    ) : (
      this.props.children
    );
  }
}

function Routes() {
  const { isLoaded, isSignedIn } = useAuth();
  const [startupTimedOut, setStartupTimedOut] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    ...appVersionFonts,
    "Geist-Regular": require("../../assets/fonts/Geist-Regular.ttf"),
    "Geist-SemiBold": require("../../assets/fonts/Geist-SemiBold.ttf"),
    "Geist-Bold": require("../../assets/fonts/Geist-Bold.ttf"),
    "Inter-Medium": require("../../assets/fonts/inter/Inter-Medium.ttf"),
    "Inter-Bold": require("../../assets/fonts/inter/Inter-Bold.ttf"),
  });
  const ready = isLoaded && (fontsLoaded || Boolean(fontError));
  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
      return;
    }
    const timer = setTimeout(() => setStartupTimedOut(true), 12_000);
    return () => clearTimeout(timer);
  }, [ready]);
  if (!ready)
    return startupTimedOut ? (
      <StartupError />
    ) : (
      <LaunchScreen onLayout={SplashScreen.hide} />
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(isSignedIn)}>
        <Stack.Screen name="(secure)" />
      </Stack.Protected>
    </Stack>
  );
}

function StartupError() {
  const retry = useTask();
  useEffect(() => SplashScreen.hide(), []);
  return (
    <Page>
      <Title>Não foi possível iniciar o app</Title>
      <Copy>Confira a conexão e tente novamente.</Copy>
      <Button
        label="Tentar novamente"
        disabled={retry.busy}
        onPress={() => void retry.run(() => reloadAppAsync())}
      />
      <Notice error={retry.error} />
    </Page>
  );
}

function SessionRoutes({ client }: { client: ConvexReactClient }) {
  const { isSignedIn, sessionId, sessionClaims } = useAuth();
  // Native sign-in can deliver the session ID before its claims. Reset the
  // Convex token fetcher when either the session or its token mode changes.
  const tokenMode = sessionClaims?.aud === "convex" ? "session" : "template";
  const key =
    isSignedIn && sessionId ? `${sessionId}:${tokenMode}` : "signed-out";

  return (
    <ConvexProviderWithClerk key={key} client={client} useAuth={useAuth}>
      <StatusBar style="dark" />
      <AppErrorBoundary>
        <Routes />
      </AppErrorBoundary>
    </ConvexProviderWithClerk>
  );
}

export default function RootLayout() {
  if (!convex || !clerkKey) {
    SplashScreen.hide();
    return (
      <Page>
        <Title>Ambiente indisponível</Title>
        <Copy>
          Configure os endereços do Convex e do Clerk para entrar no app.
        </Copy>
      </Page>
    );
  }
  return (
    <ClerkProvider publishableKey={clerkKey} tokenCache={tokenCache}>
      <SessionRoutes client={convex} />
    </ClerkProvider>
  );
}
