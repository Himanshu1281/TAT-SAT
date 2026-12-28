import { memo, ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

const Bead = memo(function Bead({ x, y, size, lit, lead }: { x: number; y: number; size: number; lit: boolean; lead: boolean }) {
  return (
    <View
      style={[
        styles.bead,
        { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2 },
        lead && styles.lead,
        lit && styles.lit,
      ]}
    />
  );
});

/** A ring of mala beads that lights up clockwise from the top. */
export function BeadRing({ diameter, count, lit, children }: { diameter: number; count: number; lit: number; children?: ReactNode }) {
  const size = Math.min(12, (Math.PI * diameter) / count * 1.15);
  const beads = useMemo(() => {
    const r = diameter / 2 - size;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return { x: diameter / 2 + r * Math.cos(angle), y: diameter / 2 + r * Math.sin(angle) };
    });
  }, [diameter, count, size]);

  return (
    <View style={{ width: diameter, height: diameter }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {beads.map((b, i) => <Bead key={i} x={b.x} y={b.y} size={i === 0 ? size * 1.4 : size} lit={i < lit} lead={i === 0} />)}
      </View>
      <View style={[StyleSheet.absoluteFill, { padding: size * 2.5 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bead: { position: 'absolute', backgroundColor: '#5A3D28', borderWidth: 1, borderColor: '#7A5A3E' },
  lead: { backgroundColor: '#D08F3F', borderColor: '#FFC46B' },
  lit: { backgroundColor: '#FFBA3D', borderColor: '#FFD98A' },
});
