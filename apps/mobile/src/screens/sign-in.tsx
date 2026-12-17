import { isClerkAPIResponseError, useSignIn } from "@clerk/expo";
import { AuthView, type AuthViewMode } from "@clerk/expo/native";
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
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { colors } from "@/components/ui";
import { PrivacyPolicyLink } from "@/components/account-privacy";

const background = require("../../assets/login/background.png");
const mail = require("../../assets/login/mail.png");
const wordmark = require("../../assets/login/wordmark.png");

const steps = {
  email: {
    heading: "Entrar na conta",
    description:
      "Informe seu e-mail para continuar com senha ou código de acesso.",
    field: "E-mail",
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
  recoveryEmail: {
    heading: "Recuperar acesso",
    description: "Informe o e-mail da sua conta para receber um código.",
    field: "E-mail",
    button: "Enviar código",
  },
  recoveryCode: {
    heading: "Confira seu e-mail",
    description: "Digite o código que enviamos para redefinir sua senha.",
    field: "Código de verificação",
    button: "Verificar código",
  },
  newPassword: {
    heading: "Crie uma nova senha",
    description: "Use esta senha no próximo acesso à sua conta.",
    field: "Nova senha",
    button: "Salvar senha",
  },
} as const;

type Step = keyof typeof steps;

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
      if (step === "recoveryEmail") {
        return "Não foi possível enviar o código. Confira o e-mail e tente novamente.";
      }
      if (step === "newPassword") {
        return "Não foi possível salvar a senha. Escolha outra senha e tente novamente.";
      }
      return step === "email"
        ? "Não foi possível continuar com este e-mail. Confira o endereço ou use outra opção de acesso."
        : "Não foi possível entrar. Tente novamente ou use outra opção de acesso.";
  }
}

export function SignInScreen() {
  const { signIn } = useSignIn();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInput>(null);
  const inFlight = useRef(false);
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [credential, setCredential] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [providerMode, setProviderMode] = useState<AuthViewMode>();

  const content = steps[step];
  const isEmail = step === "email" || step === "recoveryEmail";
  const isPassword = step === "password" || step === "newPassword";
  const isCode = !isEmail && !isPassword;
  const inputValue = isEmail ? email : credential;

  function changeStep(next: Step) {
    Keyboard.dismiss();
    setCredential("");
    setStep(next);
    setError("");
    setMessage("");
  }

  function openProviderView(mode: AuthViewMode = "signInOrUp") {
    changeStep("email");
    setProviderMode(mode);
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
      if (step === "deviceCode") {
        checkClerk(await signIn.mfa.sendEmailCode());
      } else if (step === "recoveryCode") {
        checkClerk(await signIn.resetPasswordEmailCode.sendCode());
      } else {
        checkClerk(await signIn.emailCode.sendCode());
      }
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
        case "recoveryEmail":
          checkClerk(await signIn.create({ identifier: address }));
          if (
            signIn.supportedFirstFactors.some(
              ({ strategy }) => strategy === "reset_password_email_code",
            )
          ) {
            checkClerk(await signIn.resetPasswordEmailCode.sendCode());
            changeStep("recoveryCode");
          } else if (
            signIn.supportedFirstFactors.some(
              ({ strategy }) => strategy === "email_code",
            )
          ) {
            checkClerk(await signIn.emailCode.sendCode());
            changeStep("emailCode");
          } else {
            openProviderView("signIn");
          }
          return;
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
        case "recoveryCode":
          checkClerk(
            await signIn.resetPasswordEmailCode.verifyCode({
              code: credential.trim(),
            }),
          );
          changeStep("newPassword");
          return;
        case "newPassword":
          checkClerk(
            await signIn.resetPasswordEmailCode.submitPassword({
              password: credential,
            }),
          );
          break;
      }
      await finishSignIn();
    });
  }

  if (providerMode) {
    return (
      <SafeAreaView style={styles.provider}>
        <StatusBar style="dark" />
        <AuthView
          mode={providerMode}
          onDismiss={() => setProviderMode(undefined)}
        />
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
        accessible={false}
      />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 24),
            paddingBottom: Math.max(insets.bottom, 32),
            paddingLeft: Math.max(insets.left, 19),
            paddingRight: Math.max(insets.right, 19),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.main}>
          <View style={styles.brand}>
            <Image
              source={wordmark}
              resizeMode="contain"
              accessibilityRole="image"
              accessibilityLabel="My BJJ Academy"
              style={styles.wordmark}
            />
            <Text style={styles.description}>
              A plataforma completa para gestão
            </Text>
            <Text style={styles.tagline}>da sua academia de jiu-jitsu.</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.headline}>
              <Text accessibilityRole="header" style={styles.title}>
                {content.heading}
              </Text>
              <Text style={styles.description}>{content.description}</Text>
            </View>

            <View style={styles.form}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{content.field}</Text>
                <View style={styles.field}>
                  {isEmail && (
                    <Image
                      source={mail}
                      style={styles.mail}
                      accessible={false}
                    />
                  )}
                  <TextInput
                    key={step}
                    ref={input}
                    accessibilityLabel={content.field}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={
                      isEmail
                        ? "email"
                        : step === "newPassword"
                          ? "new-password"
                          : isPassword
                            ? "current-password"
                            : "one-time-code"
                    }
                    editable={!busy}
                    keyboardType={
                      isEmail
                        ? "email-address"
                        : isCode
                          ? "number-pad"
                          : "default"
                    }
                    onChangeText={isEmail ? setEmail : setCredential}
                    onSubmitEditing={() => void submit()}
                    placeholder={isEmail ? "Seu e-mail" : content.field}
                    placeholderTextColor={muted}
                    returnKeyType="go"
                    secureTextEntry={isPassword}
                    selectionColor={muted}
                    style={styles.input}
                    value={inputValue}
                  />
                </View>
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
                {!!message && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={styles.description}
                  >
                    {message}
                  </Text>
                )}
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
                  <ActivityIndicator color={buttonInk} />
                ) : (
                  <Text style={styles.buttonLabel}>{content.button}</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.actions}>
              {step === "email" || step === "password" ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  disabled={busy}
                  onPress={() => changeStep("recoveryEmail")}
                >
                  <Text style={styles.action}>Recuperar acesso</Text>
                </Pressable>
              ) : null}
              {step === "email" ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  disabled={busy}
                  onPress={() => openProviderView("signUp")}
                >
                  <Text style={styles.action}>Criar conta / academia</Text>
                </Pressable>
              ) : (
                <>
                  {isCode && (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      disabled={busy}
                      onPress={() => void resendCode()}
                    >
                      <Text style={styles.action}>Reenviar código</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    disabled={busy}
                    onPress={() => changeStep("email")}
                  >
                    <Text style={styles.action}>
                      {step === "recoveryEmail" || step === "newPassword"
                        ? "Voltar ao login"
                        : "Trocar e-mail"}
                    </Text>
                  </Pressable>
                </>
              )}
              {step === "email" && <PrivacyPolicyLink />}
              {(!!error ||
                step === "password" ||
                step === "emailCode" ||
                step === "deviceCode") && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  disabled={busy}
                  onPress={() => openProviderView()}
                >
                  <Text style={styles.action}>Outras opções de acesso</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          Acesso unificado para alunos, responsáveis, professores e
          administradores.
        </Text>
      </ScrollView>
    </View>
  );
}

const ink = "#e5e2e1";
const muted = "#c8c5cb";
const border = "#47464b";
const buttonInk = "#1b1b1e";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#141313" },
  provider: { flex: 1, backgroundColor: colors.card },
  background: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  scroll: { flexGrow: 1, alignItems: "center" },
  main: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 352,
    justifyContent: "center",
    gap: 24,
  },
  brand: { alignItems: "center", gap: 12, paddingBottom: 12 },
  wordmark: { width: 286.19, maxWidth: "100%", height: 48 },
  tagline: {
    color: ink,
    fontFamily: "Instrument",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    includeFontPadding: false,
  },
  card: {
    padding: 24,
    gap: 16,
    borderWidth: 1,
    borderColor: border,
    borderRadius: 16,
    backgroundColor: "#1c1b1c",
  },
  headline: { gap: 4 },
  title: {
    color: ink,
    fontFamily: "RedHat-Bold",
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  description: {
    color: muted,
    fontFamily: "Instrument",
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
  },
  form: { gap: 16 },
  fieldGroup: { gap: 4 },
  fieldLabel: {
    color: ink,
    fontFamily: "Instrument-Semibold",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  field: {
    alignItems: "center",
    flexDirection: "row",
    gap: 11,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: border,
    borderRadius: 12,
    backgroundColor: "#0e0e0e",
  },
  mail: { width: 18, height: 18 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 0,
    paddingVertical: 8,
    color: ink,
    fontFamily: "Instrument",
    fontSize: 14,
    includeFontPadding: false,
  },
  continue: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#c8c5ca",
  },
  pressed: { backgroundColor: "#e5e2e1" },
  buttonLabel: {
    color: buttonInk,
    fontFamily: "Instrument-Semibold",
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    textAlign: "center",
    includeFontPadding: false,
  },
  error: {
    color: "#ffd4d4",
    fontFamily: "Instrument",
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: border,
    paddingTop: 8,
  },
  action: {
    color: muted,
    fontFamily: "Instrument-Semibold",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  footer: {
    maxWidth: 352,
    marginTop: 16,
    color: muted,
    fontFamily: "Instrument",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    textAlign: "center",
    includeFontPadding: false,
  },
});
