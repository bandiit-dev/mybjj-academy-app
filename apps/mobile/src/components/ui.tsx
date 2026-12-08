import type { ReactNode } from "react";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dateLabel, errorMessage, today } from "@/lib/data";

export const colors = {
  paper: "#faf9f6",
  ink: "#09090b",
  muted: "#62626c",
  border: "#e4e4e7",
  card: "#ffffff",
  green: "#14532d",
  red: "#991b1b",
};

export function Page({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(24, bottom) },
        ]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export function Copy({ children }: { children: ReactNode }) {
  return <Text style={styles.copy}>{children}</Text>;
}

export function Card({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      {title ? (
        <Text accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  secondary,
  disabled,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        (pressed || disabled) && styles.dim,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Row({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail?: string;
  onPress?: () => void;
}) {
  const body = (
    <>
      <View style={styles.rowText}>
        <Text style={styles.heading}>{title}</Text>
        {!!detail && <Copy>{detail}</Copy>}
      </View>
      {onPress && (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      )}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      {body}
    </Pressable>
  ) : (
    <View style={styles.row}>{body}</View>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && styles.multiline]}
      />
    </View>
  );
}

export function Choose<T extends string>({
  label,
  value,
  options,
  onChange,
  clearLabel,
  renderTrigger,
  renderLabel,
  hideLabel,
}: {
  label: string;
  value?: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  clearLabel?: string;
  renderTrigger?: (label: string, open: () => void) => ReactNode;
  renderLabel?: (label: string) => ReactNode;
  hideLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { bottom, top } = useSafeAreaInsets();
  const selected = options.find((item) => item.value === value);
  const triggerLabel = selected?.label ?? clearLabel ?? "Selecionar";
  function openOptions() {
    setSearch("");
    setOpen(true);
  }
  return (
    <View style={styles.field}>
      {!hideLabel &&
        (renderLabel?.(label) ?? <Text style={styles.label}>{label}</Text>)}
      {renderTrigger?.(triggerLabel, openOptions) ?? (
        <Button label={triggerLabel} secondary onPress={openOptions} />
      )}
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={[
            styles.content,
            styles.screen,
            {
              paddingTop: Math.max(top, 20),
              paddingBottom: Math.max(20, bottom),
            },
          ]}
        >
          <Title>{label}</Title>
          {options.length > 9 && (
            <Field label="Buscar" value={search} onChangeText={setSearch} />
          )}
          <FlatList
            data={options.filter((item) =>
              item.label
                .toLocaleLowerCase("pt-BR")
                .includes(search.toLocaleLowerCase("pt-BR")),
            )}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.value}
            renderItem={({ item }) => (
              <Row
                title={item.label}
                detail={item.value === value ? "Selecionado" : undefined}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              />
            )}
            ListEmptyComponent={<Copy>Nenhuma opção encontrada.</Copy>}
          />
          <Button label="Fechar" secondary onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  optional,
  mode = "date",
  maximum,
  renderTrigger,
  renderLabel,
  hideLabel,
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  optional?: boolean;
  mode?: "date" | "time";
  maximum?: string;
  renderTrigger?: (label: string, open: () => void) => ReactNode;
  hideLabel?: boolean;
  renderLabel?: (label: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const timeMode = mode === "time";
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "19:00";
  const triggerLabel = timeMode
    ? value || "Escolher horário"
    : value
      ? dateLabel(value)
      : "Escolher data";
  const picker = (
    <DateTimePicker
      mode={mode}
      is24Hour={timeMode || undefined}
      display={Platform.OS === "ios" ? "spinner" : "default"}
      value={
        new Date(
          timeMode
            ? today() + "T" + time + ":00"
            : (value || today()) + "T12:00:00",
        )
      }
      maximumDate={maximum ? new Date(maximum + "T23:59:59") : undefined}
      onChange={(event, date) => {
        if (Platform.OS !== "ios") setOpen(false);
        if (event.type === "set" && date) {
          if (timeMode) {
            onChange(
              [date.getHours(), date.getMinutes()]
                .map((part) => String(part).padStart(2, "0"))
                .join(":"),
            );
            return;
          }
          const parts = [
            date.getFullYear(),
            date.getMonth() + 1,
            date.getDate(),
          ].map((part) => String(part).padStart(2, "0"));
          onChange(parts.join("-"));
        }
      }}
    />
  );
  return (
    <View style={styles.field}>
      {!hideLabel &&
        (renderLabel?.(label) ?? <Text style={styles.label}>{label}</Text>)}
      {renderTrigger?.(triggerLabel, () => setOpen(true)) ?? (
        <Button label={triggerLabel} secondary onPress={() => setOpen(true)} />
      )}
      {optional && !!value && (
        <Button label="Limpar data" secondary onPress={() => onChange("")} />
      )}
      {open &&
        (Platform.OS === "ios" ? (
          <Modal
            transparent
            animationType="slide"
            onRequestClose={() => setOpen(false)}
          >
            <View style={styles.scrim}>
              <View
                style={[
                  styles.content,
                  styles.sheet,
                  { paddingBottom: Math.max(bottom, 20) },
                ]}
              >
                <Title>{label}</Title>
                {picker}
                <Button label="Concluir" onPress={() => setOpen(false)} />
              </View>
            </View>
          </Modal>
        ) : (
          picker
        ))}
    </View>
  );
}

export function Pending() {
  return (
    <View style={styles.center}>
      <ActivityIndicator accessibilityLabel="Carregando" color={colors.ink} />
    </View>
  );
}

export function useTask() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(task: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function Notice({ error }: { error: string }) {
  return error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {error}
    </Text>
  ) : null;
}

export function confirm(title: string, text: string, action: () => void) {
  Alert.alert(title, text, [
    { text: "Cancelar", style: "cancel" },
    { text: "Confirmar", onPress: action },
  ]);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 16 },
  title: { color: colors.ink, fontSize: 26, fontFamily: "Geist-Bold" },
  heading: { color: colors.ink, fontSize: 16, fontFamily: "Geist-SemiBold" },
  copy: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: "Geist-Regular",
  },
  card: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
  },
  field: { gap: 6 },
  label: { color: colors.ink, fontSize: 14, fontFamily: "Geist-SemiBold" },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.ink,
    backgroundColor: colors.card,
    fontSize: 16,
    fontFamily: "Geist-Regular",
  },
  multiline: { minHeight: 88, textAlignVertical: "top" },
  button: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.ink,
    padding: 10,
    borderRadius: 10,
  },
  secondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  buttonText: {
    color: colors.card,
    fontFamily: "Geist-SemiBold",
    fontSize: 15,
  },
  secondaryText: { color: colors.ink },
  dim: { opacity: 0.55 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowText: { flex: 1, gap: 3 },
  center: {
    backgroundColor: colors.paper,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: colors.red, fontSize: 14 },
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0006" },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
});

export function SearchList<T>({
  title,
  data,
  label,
  itemKey,
  render,
  action,
}: {
  title: string;
  data: readonly T[];
  label: (item: T) => string;
  itemKey: (item: T) => string;
  render: (item: T) => ReactNode;
  action?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const { bottom } = useSafeAreaInsets();
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const query = normalize(search.trim());
  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <Title>{title}</Title>
        <Field label="Buscar" value={search} onChangeText={setSearch} />
        {action}
      </View>
      <FlatList
        data={data.filter((item) => normalize(label(item)).includes(query))}
        keyboardShouldPersistTaps="handled"
        keyExtractor={itemKey}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: Math.max(bottom, 20),
        }}
        renderItem={({ item }) => <>{render(item)}</>}
        ListEmptyComponent={
          <Copy>
            {search
              ? "Nenhum resultado para esta busca."
              : "Nenhum registro disponível."}
          </Copy>
        }
      />
    </View>
  );
}
