// Peças visuais reaproveitadas em todas as telas (como "blocos de Lego").
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, RefreshControl, StyleProp, StyleSheet, Switch, TextInputProps, View, ViewStyle } from 'react-native';
import { Text, TextInput } from './Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { Backdrop, BackdropContext, barGlow, Frost } from './Backdrop';
import { C, R } from '../theme';
import { addMonths, monthLabel, YM } from '../lib/dates';

export function Screen(props: {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom')[];
  /** Barra de ouro em destaque no topo (só no Início) */
  showcase?: boolean;
}) {
  const focused = useIsFocused();
  const scrollY = useRef(new Animated.Value(0)).current;
  const content = useRef<View>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [top, setTop] = useState(0);
  const [version, setVersion] = useState(0);
  const glow = useMemo(() => barGlow(scrollY, !!props.showcase), [scrollY, props.showcase]);
  const backdrop = useMemo(() => ({ ...size, scrollY, top, content, version, glow }), [size, scrollY, top, version, glow]);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: C.bg }}
      edges={props.edges ?? ['top']}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <Backdrop width={size.width} glow={glow} moving={focused} />
      <BackdropContext.Provider value={backdrop}>
        <Animated.ScrollView
          onLayout={(e) => setTop(e.nativeEvent.layout.y)}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
          scrollEventThrottle={16}
          onContentSizeChange={() => setVersion((v) => v + 1)}
          keyboardShouldPersistTaps="handled"
          refreshControl={props.onRefresh ? (
            <RefreshControl refreshing={!!props.refreshing} onRefresh={props.onRefresh} colors={[C.primary]} />
          ) : undefined}
        >
          <View ref={content} collapsable={false} style={{ padding: 20, gap: 18, paddingBottom: props.edges ? 40 : 120 }}>
            {props.children}
          </View>
        </Animated.ScrollView>
      </BackdropContext.Provider>
    </SafeAreaView>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      <ActivityIndicator color={C.link} size="large" />
    </View>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.title}>{children}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
    </View>
  );
}

export function H2({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
      <Text style={s.h2}>{children}</Text>
      {right}
    </View>
  );
}

export function LinkText({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link">
      <Text style={{ color: C.link, fontWeight: '700', fontSize: 13 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style, pad = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: boolean }) {
  return <View style={[s.card, pad && { padding: 16 }, style]}><Frost radius={R.panel - 1} />{children}</View>;
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.seg} accessibilityRole="tablist">
      <Frost radius={R.control + 3} />
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[s.segBtn, on && s.segOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[s.segTxt, on && { color: C.ink, fontWeight: '800' }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, active, onPress, dashed, color }: {
  label: string; active?: boolean; onPress?: () => void; dashed?: boolean; color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        s.chip,
        dashed && { borderStyle: 'dashed', borderColor: C.warn, backgroundColor: C.warnSoft },
        active && { backgroundColor: C.primary, borderColor: C.primary },
      ]}
    >
      {color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} /> : null}
      <Text style={[s.chipTxt, active && { color: '#fff', fontWeight: '800' }, dashed && !active && { color: C.warnDark }]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string; hint?: string; optional?: boolean }) {
  const { label, hint, optional, style, ...rest } = props;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>
        {label}
        {optional ? <Text style={{ fontWeight: '500', color: C.muted }}> (opcional)</Text> : null}
      </Text>
      <TextInput placeholderTextColor={C.faint} style={[s.input, style]} accessibilityLabel={label} {...rest} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Label({ children, right }: { children: React.ReactNode; right?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text style={s.label}>{children}</Text>
      {right ? <Text style={s.hint}>{right}</Text> : null}
    </View>
  );
}

export function PrimaryButton({ title, onPress, disabled, loading }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [s.primary, (disabled || loading) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryTxt}>{title}</Text>}
    </Pressable>
  );
}

export function DashedButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={s.dashed}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>{title}</Text>
    </Pressable>
  );
}

export function TextButton({ title, onPress, color = C.ink2 }: { title: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 14, fontWeight: '700', color }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, filled }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; filled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[s.iconBtn, filled && { backgroundColor: C.primary, borderColor: C.primary }]}
    >
      <Ionicons name={name} size={20} color={filled ? '#fff' : C.ink} />
    </Pressable>
  );
}

export function MonthNav({ ym, onChange }: { ym: YM; onChange: (ym: YM) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton name="chevron-back" label="Mês anterior" onPress={() => onChange(addMonths(ym, -1))} />
      <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, letterSpacing: -0.4 }}>{monthLabel(ym)}</Text>
      <IconButton name="chevron-forward" label="Próximo mês" onPress={() => onChange(addMonths(ym, 1))} />
    </View>
  );
}

/** Converte número em largura percentual aceita pelo React Native */
export function pw(n: number): `${number}%` {
  const v = Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  return `${v}%` as `${number}%`;
}

export function Bar({ pct, color, height = 6 }: { pct: number; color: string; height?: number }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: C.track, overflow: 'hidden' }}>
      <View style={{ height, width: pw(pct), backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Pill({ text, tone }: { text: string; tone: 'ok' | 'warn' | 'neutral' | 'danger' }) {
  const map = {
    ok: [C.greenSoft, C.greenDark, C.greenLine],
    warn: [C.warnSoft, C.warnDark, C.warnLine],
    neutral: [C.primarySoft, C.primaryInk, C.primaryLine],
    danger: [C.dangerSoft, C.danger, C.dangerLine],
  } as const;
  const [bg, fg, line] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderColor: line, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 11, fontFamily: 'GeistMono-Medium', letterSpacing: 0.3, textTransform: 'uppercase' }}>{text}</Text>
    </View>
  );
}

export function SwitchRow({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink }}>{label}</Text>
        {sub ? <Text style={s.hint}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: C.dashed }} thumbColor="#fff" />
    </Pressable>
  );
}

export function Notice({ title, text, tone = 'warn', onPress }: { title: string; text?: string; tone?: 'warn' | 'ok' | 'info'; onPress?: () => void }) {
  const bg = tone === 'warn' ? C.warnSoft : tone === 'ok' ? C.greenSoft : C.track;
  const fg = tone === 'warn' ? C.warnDark : tone === 'ok' ? C.greenDark : C.ink2;
  const icon = tone === 'warn' ? 'alert-circle-outline' : tone === 'ok' ? 'checkmark-circle-outline' : 'information-circle-outline';
  const color = tone === 'warn' ? C.warn : tone === 'ok' ? C.green : C.muted;
  const body = (
    <View style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, backgroundColor: bg }}>
      <Ionicons name={icon} size={22} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>{title}</Text>
        {text ? <Text style={{ fontSize: 12, color: fg, lineHeight: 17 }}>{text}</Text> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={fg} /> : null}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button">{body}</Pressable> : body;
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 16, padding: 18 }}>
      <Text style={{ textAlign: 'center', color: C.muted, fontSize: 13, lineHeight: 19 }}>{text}</Text>
    </View>
  );
}

/** Quadradinho de + (abrir) e × (fechar). */
export function PlusBox({ open }: { open: boolean }) {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.control, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={open ? 'close' : 'add'} size={15} color={C.muted} />
    </View>
  );
}

/** Bloco que abre e fecha: mostra só o título até você tocar. */
export function Collapse({ title, sub, open: initial = false, children }: { title: string; sub?: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <View style={{ gap: 12 }}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, minHeight: 56 }]}
      >
        <Frost radius={R.panel - 1} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{title}</Text>
          {sub ? <Text style={s.hint}>{sub}</Text> : null}
        </View>
        <PlusBox open={open} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}

export function RowDivider() {
  return <View style={{ height: 1, backgroundColor: C.lineSoft }} />;
}

export const s = StyleSheet.create({
  title: { fontSize: 32, fontWeight: '800', color: C.ink, letterSpacing: -1.2 },
  sub: { fontSize: 14, color: C.muted, lineHeight: 20 },
  h2: { fontSize: 18, fontWeight: '800', color: C.ink, letterSpacing: -0.4 },
  card: { borderRadius: R.panel, borderWidth: 1, borderColor: C.line },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: R.control + 4, borderWidth: 1, borderColor: C.line },
  segBtn: { flex: 1, minHeight: 40, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: C.segOn },
  segTxt: { fontSize: 13, fontWeight: '600', color: C.muted },
  chip: {
    minHeight: 36, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.control,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.ink },
  label: { fontSize: 14, fontWeight: '800', color: C.ink },
  hint: { fontSize: 13, color: C.muted, lineHeight: 18 },
  input: {
    minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: C.line, borderRadius: R.control,
    backgroundColor: C.control, fontSize: 15, color: C.ink,
  },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  primaryTxt: { color: '#fff', fontSize: 16, fontWeight: '800' },
  dashed: {
    minHeight: 52, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: C.dashed, backgroundColor: C.control,
    alignItems: 'center', justifyContent: 'center',
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: R.control, borderWidth: 1, borderColor: C.line, backgroundColor: C.control,
    alignItems: 'center', justifyContent: 'center',
  },
});
