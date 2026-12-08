import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Choose, DateField } from "./ui";
import { Wordmark } from "./wordmark";

export const appColors = {
  paper: "#f7f3f2",
  card: "#ffffff",
  border: "#c8c5cb",
  ink: "#1c1b1c",
  muted: "#47464b",
  pill: "#f1eded",
  black: "#000000",
  red: "#ba1a1a",
  green: "#166534",
};

export const appVersionFonts = {
  Instrument: require("../../assets/app-version/fonts/InstrumentSans_400Regular.ttf"),
  "Instrument-Semibold": require("../../assets/app-version/fonts/InstrumentSans_600SemiBold.ttf"),
  "RedHat-Semibold": require("../../assets/app-version/fonts/RedHatText_600SemiBold.ttf"),
  "RedHat-Bold": require("../../assets/app-version/fonts/RedHatText_700Bold.ttf"),
  "RedHat-BoldItalic": require("../../assets/app-version/fonts/RedHatText_700Bold_Italic.ttf"),
  "RedHat-Mono": require("../../assets/app-version/fonts/RedHatMono_500Medium.ttf"),
  "RedHat-MonoSemibold": require("../../assets/app-version/fonts/RedHatMono_600SemiBold.ttf"),
  "Material-Outline": require("../../assets/app-version/fonts/MaterialSymbols-0.ttf"),
  "Material-Filled": require("../../assets/app-version/fonts/MaterialSymbols-1.ttf"),
};

const artwork = {
  add: [require("../../assets/app-version/icons/add.png"), 16],
  invite: [require("../../assets/app-version/icons/invite.png"), 16],
  search: [require("../../assets/app-version/icons/search.png"), 18],
  edit: [require("../../assets/app-version/icons/edit.png"), 18],
  info: [require("../../assets/app-version/icons/info.png"), 18],
  dropdown: [require("../../assets/app-version/icons/dropdown.png"), 21],
  filterDropdown: [
    require("../../assets/app-version/icons/filter-dropdown.png"),
    16.5,
  ],
  dueDropdown: [
    require("../../assets/app-version/icons/due-dropdown.png"),
    19.5,
  ],
  selected: [require("../../assets/app-version/icons/selected.png"), 16],
  schedule: [require("../../assets/app-version/icons/schedule.png"), 18],
  register: [require("../../assets/app-version/icons/register.png"), 18],
  nextMonth: [require("../../assets/app-version/icons/next-month.png"), 18],
  previousMonth: [
    require("../../assets/app-version/icons/previous-month.png"),
    18,
  ],
  next: [require("../../assets/app-version/icons/next.png"), 16],
  signOut: [require("../../assets/app-version/icons/sign-out.png"), 18],
  signOutSmall: [
    require("../../assets/app-version/icons/sign-out-small.png"),
    16,
  ],
  attendance: [require("../../assets/app-version/icons/attendance.png"), 18],
  attendanceConfirmed: [
    require("../../assets/app-version/icons/attendance-confirmed.png"),
    18,
  ],
  radioOn: [require("../../assets/app-version/icons/radio-on.png"), 16],
} as const;

export function Art({ name }: { name: keyof typeof artwork }) {
  const [source, size] = artwork[name];
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={false}
    />
  );
}

const glyphs = {
  time: 0xe8b5,
  back: 0xe5c4,
  month: 0xebcc,
  calendar: 0xe935,
  check: 0xe668,
  next: 0xe5cc,
  close: 0xe5cd,
  cancelled: 0xe615,
  students: 0xf233,
  home: 0xe9b2,
  unit: 0xf1db,
  menu: 0xe5d2,
  payments: 0xef63,
  person: 0xf0d3,
  radio: 0xe836,
  teacher: 0xe80c,
  academy: 0xe9e0,
  zoom: 0xe8ff,
};

export function Symbol({
  name,
  size = 20,
  color = appColors.muted,
  filled,
}: {
  name: keyof typeof glyphs;
  size?: number;
  color?: string;
  filled?: boolean;
}) {
  return (
    <Text
      accessible={false}
      allowFontScaling={false}
      style={{
        fontFamily: filled ? "Material-Filled" : "Material-Outline",
        fontSize: size,
        lineHeight: size,
        color,
        includeFontPadding: false,
      }}
    >
      {String.fromCodePoint(glyphs[name])}
    </Text>
  );
}

export function AppText({
  children,
  tone = "body",
  style,
}: {
  children: ReactNode;
  tone?: keyof typeof typography;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[styles.text, typography[tone], style]}>{children}</Text>;
}

const typography = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 12, lineHeight: 16, color: appColors.muted },
  label: { fontSize: 12, lineHeight: 16, fontFamily: "Instrument-Semibold" },
  caption: { fontSize: 11, lineHeight: 14, fontFamily: "Instrument-Semibold" },
  heading: { fontSize: 16, lineHeight: 21, fontFamily: "RedHat-Semibold" },
  section: { fontSize: 18, lineHeight: 24, fontFamily: "RedHat-Semibold" },
  title: { fontSize: 24, lineHeight: 30, fontFamily: "RedHat-Bold" },
  number: { fontSize: 32, lineHeight: 39, fontFamily: "RedHat-Bold" },
  mono: { fontSize: 13, lineHeight: 18, fontFamily: "RedHat-Mono" },
  monoStrong: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: "RedHat-MonoSemibold",
  },
  monoSmall: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: "RedHat-Mono",
    color: appColors.muted,
  },
});

export function AppCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function AppButton({
  label,
  onPress,
  secondary,
  danger,
  compact,
  disabled,
  icon,
  style,
  selected,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  compact?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.buttonOutline,
        compact && styles.compact,
        style,
        (disabled || pressed) && styles.dim,
      ]}
    >
      {icon}
      <AppText
        tone={compact ? "caption" : "body"}
        style={{
          fontFamily: "Instrument-Semibold",
          color: danger
            ? appColors.red
            : secondary
              ? appColors.ink
              : appColors.card,
          textAlign: "center",
          flexShrink: 1,
        }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function AppWordmark({ large }: { large?: boolean }) {
  return (
    <View
      style={[
        styles.brand,
        large && { alignSelf: "flex-start", paddingHorizontal: 12 },
      ]}
    >
      <Text
        style={[styles.brandText, large && { fontSize: 16, lineHeight: 22 }]}
      >
        MYBJJACADEMY
      </Text>
    </View>
  );
}

export function AppHeader({
  title,
  subtitle,
  trailing,
  back,
  brand,
}: {
  title?: string;
  subtitle?: string;
  trailing?: ReactNode;
  back?: boolean;
  brand?: boolean;
}) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <View style={styles.headerContent}>
        {back && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            style={styles.back}
          >
            <Symbol name="back" color={appColors.ink} />
          </Pressable>
        )}
        {brand ? (
          <Wordmark width={184} style={styles.wordmark} />
        ) : (
          <View style={styles.fill}>
            <AppText tone="section">{title}</AppText>
            {!!subtitle && <AppText tone="small">{subtitle}</AppText>}
          </View>
        )}
        {trailing != null && (
          <View style={styles.headerTrailing}>{trailing}</View>
        )}
      </View>
    </View>
  );
}

export function AppPage({
  header,
  footer,
  tabs,
  children,
}: {
  header: ReactNode;
  footer?: ReactNode;
  tabs?: ScreenTabs;
  children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  const { clearance } = useFloatingTabLayout();
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: tabs
              ? clearance
              : footer
                ? 16
                : Math.max(16, bottom),
          },
        ]}
        scrollIndicatorInsets={tabs ? { bottom: clearance } : undefined}
      >
        {children}
      </ScrollView>
      {footer}
      {tabs && tabs !== "navigator" && <AppTabs {...tabs} />}
    </KeyboardAvoidingView>
  );
}

export function ActionFooter({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={[styles.actionFooter, { paddingBottom: Math.max(16, bottom) }]}
    >
      {children}
    </View>
  );
}

export function AppBadge({
  children,
  tone = "neutral",
  icon,
  onPress,
  square,
  leadingIcon,
}: {
  children: ReactNode;
  tone?: "neutral" | "positive" | "warning" | "danger" | "dark" | "outline";
  icon?: ReactNode;
  square?: boolean;
  leadingIcon?: ReactNode;
  onPress?: () => void;
}) {
  const palette = {
    neutral: [appColors.pill, appColors.ink, appColors.border],
    positive: ["#dcfce7", "#14532d", "transparent"],
    warning: ["#fef3c7", "#78350f", "transparent"],
    danger: ["#ffdad6", "#93000a", "transparent"],
    dark: ["#18181b", appColors.card, "transparent"],
    outline: [appColors.card, appColors.ink, appColors.border],
  }[tone];
  const style = [
    styles.badge,
    square && { borderRadius: 4 },
    { backgroundColor: palette[0], borderColor: palette[2] },
  ];
  const body = (
    <>
      {leadingIcon}
      <AppText tone="caption" style={{ color: palette[1] }}>
        {children}
      </AppText>
      {icon}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={style}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

export function AppAvatar({
  name,
  uri,
  size = 48,
  onPress,
  light,
}: {
  name: string;
  uri?: string;
  size?: number;
  onPress?: () => void;
  light?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
  const face = (
    <View
      style={[
        styles.avatar,
        light && { backgroundColor: "#e9e5e5", borderColor: "transparent" },
        { height: size, width: size, borderRadius: size / 2 },
      ]}
    >
      {uri && !failed ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <AppText
          tone="label"
          style={[styles.avatarText, light && { color: appColors.ink }]}
        >
          {initials || "?"}
        </AppText>
      )}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ampliar foto"
      onPress={onPress}
    >
      {face}
      <View style={styles.zoom}>
        <Symbol name="zoom" size={13} color="white" />
      </View>
    </Pressable>
  ) : (
    face
  );
}

export function AppList<T>({
  header,
  footer,
  tabs,
  data,
  label,
  placeholder,
  itemKey,
  render,
  listHeader,
  beforeSearch,
}: {
  header: ReactNode;
  footer?: ReactNode;
  tabs?: ScreenTabs;
  data: readonly T[];
  label: (item: T) => string;
  placeholder: string;
  itemKey: (item: T) => string;
  render: (item: T) => ReactNode;
  listHeader?: (count: number) => ReactNode;
  beforeSearch?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const { clearance } = useFloatingTabLayout();
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const query = normalize(search.trim());
  const filtered = data.filter((item) =>
    normalize(label(item)).includes(query),
  );
  return (
    <View style={styles.page}>
      {header}
      <FlatList
        data={filtered}
        keyboardShouldPersistTaps="handled"
        keyExtractor={itemKey}
        contentContainerStyle={[
          styles.content,
          tabs && { paddingBottom: clearance },
        ]}
        scrollIndicatorInsets={tabs ? { bottom: clearance } : undefined}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 16 }}>
            {beforeSearch}
            <View style={styles.search}>
              <Art name="search" />
              <TextInput
                accessibilityLabel={placeholder}
                placeholder={placeholder}
                placeholderTextColor={appColors.muted}
                value={search}
                onChangeText={setSearch}
                style={styles.searchInput}
              />
            </View>
            {listHeader?.(filtered.length)}
          </View>
        }
        ListEmptyComponent={
          <AppText tone="small">
            {query
              ? "Nenhum resultado para esta busca."
              : "Nenhum registro disponível."}
          </AppText>
        }
        renderItem={({ item }) => <>{render(item)}</>}
      />
      {footer}
      {tabs && tabs !== "navigator" && <AppTabs {...tabs} />}
    </View>
  );
}

export function AppChoose<T extends string>({
  compact,
  mono,
  hideLabel,
  icon = "dropdown",
  ...props
}: {
  label: string;
  value?: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  clearLabel?: string;
  compact?: boolean;
  mono?: boolean;
  hideLabel?: boolean;
  icon?: "dropdown" | "filterDropdown" | "dueDropdown";
}) {
  return (
    <Choose
      {...props}
      renderLabel={(label) => <AppText tone="label">{label}</AppText>}
      renderTrigger={(label, onPress) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.label + ", " + label}
          onPress={onPress}
          style={[styles.select, compact && styles.smallSelect]}
        >
          <AppText
            tone={compact ? "caption" : mono ? "mono" : "body"}
            style={{ flexShrink: 1 }}
          >
            {label}
          </AppText>
          <Art name={icon} />
        </Pressable>
      )}
      hideLabel={compact || hideLabel}
    />
  );
}

export function AppDate({
  label,
  value,
  onChange,
  mode,
  hideLabel,
  maximum,
  quiet,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  mode?: "time";
  hideLabel?: boolean;
  maximum?: string;
  quiet?: boolean;
}) {
  return (
    <DateField
      mode={mode}
      hideLabel={hideLabel}
      maximum={maximum}
      label={label}
      value={value}
      onChange={onChange}
      renderLabel={(label) => <AppText tone="label">{label}</AppText>}
      renderTrigger={(text, onPress) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ", " + text}
          onPress={onPress}
          style={[styles.select, quiet && { backgroundColor: appColors.paper }]}
        >
          <AppText tone="mono">{text}</AppText>
          {!quiet && (
            <Symbol name={mode === "time" ? "time" : "calendar"} size={16} />
          )}
        </Pressable>
      )}
    />
  );
}

export function AppTime(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <AppDate {...props} mode="time" />;
}

export const appLayout = StyleSheet.create({
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  fill: { flex: 1, minWidth: 0 },
  group: { gap: 8 },
  divider: { borderBottomWidth: 1, borderColor: appColors.border },
});

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: appColors.paper },
  header: {
    backgroundColor: appColors.card,
    borderBottomWidth: 1,
    borderColor: appColors.border,
  },
  headerContent: {
    paddingHorizontal: 16,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  fill: { flex: 1 },
  back: {
    width: 38,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTrailing: { flexShrink: 1, alignItems: "flex-end" },
  wordmark: { marginLeft: -20, flexShrink: 0 },
  brand: {
    flexShrink: 0,
    backgroundColor: "#1b1b1e",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    transform: [{ skewX: "-9deg" }],
  },
  brandText: {
    color: "#f3f0f4",
    fontFamily: "RedHat-BoldItalic",
    fontSize: 14,
    lineHeight: 20,
    transform: [{ skewX: "9deg" }],
  },
  content: { padding: 16, gap: 16 },
  text: {
    color: appColors.ink,
    fontFamily: "Instrument",
    includeFontPadding: false,
  },
  card: {
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
    backgroundColor: appColors.card,
  },
  button: {
    minHeight: 44,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    backgroundColor: appColors.black,
  },
  buttonOutline: {
    backgroundColor: appColors.card,
    borderWidth: 1,
    borderColor: appColors.border,
  },
  compact: {
    minHeight: 36,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dim: { opacity: 0.55 },
  badge: {
    flexShrink: 1,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1b1b1e",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: appColors.border,
  },
  avatarText: { color: appColors.card, fontSize: 14 },
  zoom: {
    position: "absolute",
    bottom: 0,
    right: 0,
    padding: 6,
    borderRadius: 20,
    backgroundColor: appColors.black,
  },
  search: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.card,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: appColors.ink,
    fontFamily: "Instrument",
    fontSize: 14,
    minHeight: 42,
  },
  select: {
    backgroundColor: appColors.card,
    minHeight: 44,
    borderWidth: 1,
    borderColor: appColors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  smallSelect: { minHeight: 32, borderRadius: 8, paddingHorizontal: 8 },
  actionFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderColor: appColors.border,
    backgroundColor: appColors.card,
  },
  floatingTabBar: {
    position: "absolute",
    flexDirection: "row",
    padding: 4,
    borderWidth: 1,
    borderRadius: 999,
    borderColor: appColors.border,
    backgroundColor: appColors.card,
    shadowColor: appColors.black,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 10,
  },
  tabItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 4,
    borderRadius: 999,
  },
  selectedTabItem: { backgroundColor: "#e9e5e5" },
});

const appTabs = [
  { label: "Início", icon: "home", route: "/", screen: "index" },
  { label: "Aulas", icon: "calendar", route: "/aulas", screen: "aulas" },
  {
    label: "Profs",
    accessibilityLabel: "Professores",
    icon: "teacher",
    route: "/professores",
    screen: "professores",
    admin: true,
  },
  {
    label: "Pagam.",
    accessibilityLabel: "Mensalidades",
    icon: "payments",
    route: "/mensalidades",
    screen: "mensalidades",
    admin: true,
  },
  { label: "Mais", icon: "menu", route: "/conta", screen: "conta" },
] as const;

type AppTabRoute = (typeof appTabs)[number]["route"];
type ScreenTabs =
  | "navigator"
  | { active: AppTabRoute; admin?: boolean; student?: boolean };

export function appTabRoute(screen: string): AppTabRoute {
  return appTabs.find((tab) => tab.screen === screen)?.route ?? "/";
}

function useFloatingTabLayout() {
  const { bottom, left, right } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const bottomGap = Math.max(16, bottom);
  const height = Math.max(
    54,
    Math.ceil(40 + typography.caption.lineHeight * fontScale),
  );
  return {
    bar: {
      bottom: bottomGap,
      left: left + 16,
      right: right + 16,
      minHeight: height,
    },
    clearance: bottomGap + height + 12,
  };
}

export function AppTabs({
  active,
  admin,
  student,
  onNavigate,
}: {
  active: AppTabRoute;
  admin?: boolean;
  student?: boolean;
  onNavigate?: (route: AppTabRoute) => void;
}) {
  const router = useRouter();
  const { bar } = useFloatingTabLayout();
  const visibleTabs = appTabs.filter((tab) => admin || !("admin" in tab));
  return (
    <View style={[styles.floatingTabBar, bar]}>
      {visibleTabs.map((tab) => {
        const selected = active === tab.route;
        const profile = student && tab.route === "/conta";
        const label = profile ? "Perfil" : tab.label;
        return (
          <Pressable
            key={tab.route}
            accessibilityRole="tab"
            accessibilityLabel={
              "accessibilityLabel" in tab ? tab.accessibilityLabel : label
            }
            accessibilityState={{ selected }}
            onPress={() =>
              onNavigate ? onNavigate(tab.route) : router.dismissTo(tab.route)
            }
            style={[styles.tabItem, selected && styles.selectedTabItem]}
          >
            <Symbol
              name={profile ? "person" : tab.icon}
              filled={selected}
              color={selected ? appColors.black : appColors.muted}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.text,
                typography.caption,
                { color: selected ? appColors.black : appColors.muted },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AppField({
  label,
  mono,
  ...props
}: import("react-native").TextInputProps & { label: string; mono?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <AppText tone="label">{label}</AppText>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={appColors.muted}
        style={[
          styles.select,
          {
            color: appColors.ink,
            fontFamily: mono ? "RedHat-Mono" : "Instrument",
            fontSize: mono ? 13 : 14,
          },
          props.style,
        ]}
      />
    </View>
  );
}
