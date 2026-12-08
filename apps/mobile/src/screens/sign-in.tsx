import { isClerkAPIResponseError, useSignIn } from "@clerk/expo";
import { AuthView } from "@clerk/expo/native";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { colors } from "@/components/ui";

const background = require("../../assets/login/background.png");
const mail = require("../../assets/login/mail.png");
const wordmark = require("../../assets/splash/logo.png");

type Step = "email" | "password" | "emailCode" | "deviceCode";

const steps = {
  email: {
    heading: "Faça o login\nem sua conta",
    description: "Utilize seu e-mail para continuar.",
    field: "Seu e-mail",
    button: "Continuar",
  },
  password: {
    heading: "Digite sua senha",
    description: "Use a senha da sua conta para entrar.",
    field: "Sua senha",
    button: "Entrar",
  },
  emailCode: {
    heading: "Confira seu e-mail",
    description: "Digite o código que enviamos para você.",
    field: "Código de verificação",
    button: "Verificar código",
  },
  deviceCode: {
    heading: "Confirme seu acesso",
    description:
      "Digite o código enviado por e-mail para confirmar este acesso.",
    field: "Código de verificação",
    button: "Verificar código",
  },
} as const;

function checkClerk(result: { error: unknown }) {
  if (result.error) throw result.error;
}

function errorCopy(cause: unknown, step: Step) {
  const code = isClerkAPIResponseError(cause)
    ? cause.errors[0]?.code
    : undefined;
  switch (code) {
    case "form_password_incorrect":
      return "Senha incorreta. Confira e tente novamente.";
    case "form_code_incorrect":
      return "Código incorreto. Confira o e-mail e tente novamente.";
    case "verification_expired":
      return "O código expirou. Solicite um novo código.";
    default:
      return step === "email"
        ? "Não foi possível continuar com este e-mail. Confira o endereço ou use outra opção de acesso."
        : "Não foi possível entrar. Tente novamente ou use outra opção de acesso.";
  }
}

export function SignInScreen() {
  const { signIn } = useSignIn();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInput>(null);
  const inFlight = useRef(false);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [credential, setCredential] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [providerView, setProviderView] = useState(false);

  const content = steps[step];
  const isEmail = step === "email";
  const isPassword = step === "password";
  const isCode = !isEmail && !isPassword;
  const inputValue = isEmail ? email : credential;
  const logoWidth = Math.min(352, width - 38);
  const edgePadding = Math.max(insets.top, insets.bottom, 16);
  const verticalOffset = Math.max(
    0,
    Math.min(183, ((height - 580) * 183) / 264),
  );

  function changeStep(next: Step) {
    Keyboard.dismiss();
    setCredential("");
    setStep(next);
    setError("");
    setMessage("");
  }

  function openProviderView() {
    changeStep("email");
    setProviderView(true);
  }

  async function run(operation: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (cause) {
      if (
        step === "email" &&
        isClerkAPIResponseError(cause) &&
        cause.errors.some(({ code }) => code === "form_identifier_not_found")
      ) {
        openProviderView();
      } else {
        setError(errorCopy(cause, step));
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function finishSignIn() {
    if (signIn.status === "complete") {
      Keyboard.dismiss();
      checkClerk(await signIn.finalize());
      return;
    }

    const needsVerification =
      signIn.status === "needs_client_trust" ||
      signIn.status === "needs_second_factor";
    if (
      needsVerification &&
      signIn.supportedSecondFactors.some(
        ({ strategy }) => strategy === "email_code",
      )
    ) {
      checkClerk(await signIn.mfa.sendEmailCode());
      changeStep("deviceCode");
      return;
    }
    openProviderView();
  }

  async function resendCode() {
    await run(async () => {
      checkClerk(
        step === "deviceCode"
          ? await signIn.mfa.sendEmailCode()
          : await signIn.emailCode.sendCode(),
      );
      setCredential("");
      setMessage("Enviamos um novo código para seu e-mail.");
    });
  }

  async function submit() {
    const address = email.trim();
    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("Digite um e-mail válido para continuar.");
      input.current?.focus();
      return;
    }
    if (!isEmail && !credential.trim()) {
      setError(
        isPassword ? "Digite sua senha." : "Digite o código de verificação.",
      );
      input.current?.focus();
      return;
    }

    await run(async () => {
      switch (step) {
        case "email":
          checkClerk(await signIn.create({ identifier: address }));
          if (
            signIn.supportedFirstFactors.some(
              ({ strategy }) => strategy === "password",
            )
          ) {
            changeStep("password");
          } else if (
            signIn.supportedFirstFactors.some(
              ({ strategy }) => strategy === "email_code",
            )
          ) {
            checkClerk(await signIn.emailCode.sendCode());
            changeStep("emailCode");
          } else {
            await finishSignIn();
          }
          return;
        case "password":
          checkClerk(await signIn.password({ password: credential }));
          break;
        case "emailCode":
          checkClerk(
            await signIn.emailCode.verifyCode({ code: credential.trim() }),
          );
          break;
        case "deviceCode":
          checkClerk(
            await signIn.mfa.verifyEmailCode({ code: credential.trim() }),
          );
          break;
      }
      await finishSignIn();
    });
  }

  if (providerView) {
    return (
      <SafeAreaView style={styles.provider}>
        <StatusBar style="dark" />
        <AuthView mode="signInOrUp" onDismiss={() => setProviderView(false)} />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Image
        source={background}
        resizeMode="stretch"
        style={styles.background}
      />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: edgePadding,
            paddingBottom: edgePadding + verticalOffset,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          style={[
            styles.logoFrame,
            { width: logoWidth, height: logoWidth / 4 },
          ]}
        >
          <Image
            accessibilityRole="image"
            accessibilityLabel="My BJJ Academy"
            source={wordmark}
            style={{
              width: logoWidth,
              height: logoWidth,
              top: -(logoWidth / 4) * 1.3226,
            }}
          />
        </View>

        <View style={styles.content}>
          <View style={styles.headline}>
            <Text accessibilityRole="header" style={styles.title}>
              {content.heading}
            </Text>
            <Text style={styles.description}>{content.description}</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              {isEmail && <Image source={mail} style={styles.mail} />}
              <TextInput
                key={step}
                ref={input}
                accessibilityLabel={content.field}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={
                  isEmail
                    ? "email"
                    : isPassword
                      ? "current-password"
                      : "one-time-code"
                }
                editable={!busy}
                keyboardType={
                  isEmail ? "email-address" : isCode ? "number-pad" : "default"
                }
                onChangeText={isEmail ? setEmail : setCredential}
                onSubmitEditing={() => void submit()}
                placeholder={content.field}
                placeholderTextColor={colors.muted}
                returnKeyType="go"
                secureTextEntry={isPassword}
                style={styles.input}
                value={inputValue}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={content.button}
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => void submit()}
              style={({ pressed }) => [
                styles.continue,
                pressed && styles.pressed,
              ]}
            >
              {busy ? (
                <ActivityIndicator color={fieldInk} />
              ) : (
                <Text style={styles.buttonLabel}>{content.button}</Text>
              )}
            </Pressable>
          </View>

          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          {!!message && (
            <Text accessibilityLiveRegion="polite" style={styles.description}>
              {message}
            </Text>
          )}
          {(!isEmail || !!error) && (
            <View style={styles.actions}>
              {isCode && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void resendCode()}
                >
                  <Text style={styles.action}>Reenviar código</Text>
                </Pressable>
              )}
              {!isEmail && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => changeStep("email")}
                >
                  <Text style={styles.action}>Trocar e-mail</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={openProviderView}
              >
                <Text style={styles.action}>Outras opções de acesso</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const fieldInk = "#1a1c1e";
const copyColor = "#eee";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#1e2022" },
  provider: { flex: 1, backgroundColor: colors.card },
  background: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  scroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logoFrame: { overflow: "hidden", marginBottom: 68, marginLeft: -10 },
  content: { width: "100%", maxWidth: 327, gap: 32 },
  headline: { gap: 12, alignItems: "center" },
  title: {
    color: copyColor,
    fontFamily: "Inter-Bold",
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 41.6,
    textAlign: "center",
    includeFontPadding: false,
  },
  description: {
    color: copyColor,
    fontFamily: "Inter-Medium",
    fontSize: 12,
    letterSpacing: -0.12,
    lineHeight: 16.8,
    textAlign: "center",
    includeFontPadding: false,
  },
  form: { gap: 24 },
  field: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.card,
    shadowColor: "#e4e5e7",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.24,
    shadowRadius: 2,
  },
  mail: { width: 16, height: 16 },
  input: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 0,
    color: fieldInk,
    fontFamily: "Inter-Medium",
    fontSize: 14,
    letterSpacing: -0.14,
  },
  continue: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#eff0f6",
    borderRadius: 10,
    backgroundColor: colors.card,
    boxShadow: "inset 0 -3px 6px rgba(244,245,250,0.6)",
  },
  pressed: { backgroundColor: "#f4f5fa" },
  buttonLabel: {
    color: fieldInk,
    fontFamily: "Inter-Medium",
    fontSize: 14,
    letterSpacing: -0.14,
    lineHeight: 19.6,
    textAlign: "center",
    includeFontPadding: false,
  },
  error: {
    color: "#ffd4d4",
    fontFamily: "Inter-Medium",
    fontSize: 14,
    textAlign: "center",
  },
  actions: { alignItems: "center", gap: 4, marginTop: -16 },
  action: {
    color: copyColor,
    fontFamily: "Inter-Medium",
    fontSize: 13,
    lineHeight: 20,
    padding: 12,
    textDecorationLine: "underline",
  },
});
