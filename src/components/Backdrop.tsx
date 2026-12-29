// Fundo do app: degradê roxo com uma barra de ouro girando devagar, e o "vidro fosco" dos painéis.
//
// Como o fosco funciona: desfocar de verdade o que está atrás de cada painel, o tempo todo, pesa no celular.
// Então cada painel carrega uma cópia já desfocada do fundo, alinhada com a tela. Quando você rola,
// a cópia anda no sentido contrário e parece que o painel é um vidro passando na frente da barra.
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, View } from 'react-native';
import { Image as MovingImage } from 'expo-image';
import { C } from '../theme';

const FUNDO = require('../../assets/fundo.jpg');
const BARRA = require('../../assets/barra.webp'); // animada
const BARRA_PARADA = require('../../assets/barra-parada.webp');
const BARRA_FOSCA = require('../../assets/barra-fosca.webp');

export type BackdropInfo = {
  scrollY: Animated.Value;
  width: number;
  height: number;
  top: number; // onde a área de rolagem começa na tela
  content: React.RefObject<View | null>;
  version: number; // muda quando o conteúdo muda de tamanho, para os painéis se medirem de novo
  glow: Animated.AnimatedInterpolation<number> | number;
};
export const BackdropContext = createContext<BackdropInfo | null>(null);

/** Tamanho e lugar da barra: canto de cima à direita, um pedaço para fora da tela. */
function barBox(width: number) {
  const size = Math.min(width, 460) * 0.88;
  return { position: 'absolute', width: size, height: size, top: -2, right: -size * 0.21 } as const;
}

/** Brilho da barra: inteira no topo do Início; mais apagada ao rolar e nas outras telas. */
export function barGlow(scrollY: Animated.Value, strong: boolean) {
  return strong ? scrollY.interpolate({ inputRange: [0, 260], outputRange: [1, 0.35], extrapolate: 'clamp' }) : 0.22;
}

export function Backdrop({ width, glow, moving }: { width: number; glow: BackdropInfo['glow']; moving: boolean }) {
  const [still, setStill] = useState(false);
  useEffect(() => {
    // Respeita quem desligou as animações no Android
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <Image source={FUNDO} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />
      {width ? (
        <Animated.View style={[barBox(width), { opacity: glow }]}>
          {/* Só gira na tela que está aberta, para não gastar bateria à toa */}
          <MovingImage source={moving && !still ? BARRA : BARRA_PARADA} style={{ flex: 1 }} contentFit="contain" />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Camada de vidro fosco. Fica por baixo do conteúdo de um painel. */
export function Frost({ radius }: { radius: number }) {
  const b = useContext(BackdropContext);
  const ref = useRef<View>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const measure = () => {
    if (!ref.current || !b?.content.current) return;
    ref.current.measureLayout(b.content.current, (x, y) => setPos((p) => (p && p.x === x && p.y === y ? p : { x, y })), () => {});
  };
  useEffect(measure, [b?.version]);

  return (
    <View
      ref={ref}
      onLayout={measure}
      collapsable={false}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius, overflow: 'hidden', backgroundColor: C.solid }}
    >
      {b && pos && b.width ? (
        <Animated.View style={{ position: 'absolute', left: -pos.x, top: 0, width: b.width, height: b.height, transform: [{ translateY: Animated.subtract(b.scrollY, pos.y + b.top) }] }}>
          <Image source={FUNDO} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} />
          <Animated.Image source={BARRA_FOSCA} resizeMode="contain" style={[barBox(b.width), { opacity: b.glow }]} />
        </Animated.View>
      ) : null}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.card }} />
    </View>
  );
}
