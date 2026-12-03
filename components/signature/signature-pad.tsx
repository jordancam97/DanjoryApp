import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Signature } from '@/lib/forms/types';
import { EraserIcon, PenLineIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { Modal, PanResponder, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const INK = '#1d1d1d';
const STROKE = 3;

type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

/** Full-screen pad to draw a signature with the finger. */
export function SignatureModal({
  visible,
  title,
  subtitle,
  onCancel,
  onSave,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onCancel: () => void;
  onSave: (signature: Signature) => void;
}) {
  const insets = useSafeAreaInsets();
  const [paths, setPaths] = React.useState<string[]>([]);
  const [current, setCurrent] = React.useState('');
  const currentRef = React.useRef('');
  const bounds = React.useRef<Bounds | null>(null);

  React.useEffect(() => {
    if (visible) {
      setPaths([]);
      setCurrent('');
      currentRef.current = '';
      bounds.current = null;
    }
  }, [visible]);

  const point = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX;
    const y = e.nativeEvent.locationY;
    const b = bounds.current;
    bounds.current = b
      ? { minX: Math.min(b.minX, x), minY: Math.min(b.minY, y), maxX: Math.max(b.maxX, x), maxY: Math.max(b.maxY, y) }
      : { minX: x, minY: y, maxX: x, maxY: y };
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };

  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          currentRef.current = `M${point(e)}`;
          setCurrent(currentRef.current);
        },
        onPanResponderMove: (e) => {
          currentRef.current += ` L${point(e)}`;
          setCurrent(currentRef.current);
        },
        onPanResponderRelease: () => {
          let d = currentRef.current;
          if (!d) return;
          // A single tap: draw a dot.
          if (!d.includes('L')) {
            const [x, y] = d.slice(1).split(' ').map(Number);
            d += ` L${(x + 0.5).toFixed(1)} ${y.toFixed(1)}`;
          }
          setPaths((prev) => [...prev, d]);
          currentRef.current = '';
          setCurrent('');
        },
      }),
    []
  );

  const save = () => {
    const b = bounds.current;
    if (!paths.length || !b) return;
    // Crop to the drawn area so the signature fills the line on the document.
    const pad = STROKE * 2;
    const viewBox = [b.minX - pad, b.minY - pad, b.maxX - b.minX + pad * 2, b.maxY - b.minY + pad * 2]
      .map((n) => n.toFixed(1))
      .join(' ');
    onSave({ viewBox, paths });
  };

  const clear = () => {
    setPaths([]);
    bounds.current = null;
  };

  const empty = !paths.length && !current;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel} supportedOrientations={['portrait', 'landscape']}>
      <View className="bg-background flex-1 gap-4 px-4" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
        <View className="gap-1">
          <Text className="text-xl font-semibold">{title}</Text>
          {subtitle ? <Text className="text-muted-foreground">{subtitle}</Text> : null}
        </View>

        <View className="border-border flex-1 overflow-hidden rounded-xl border bg-white" {...responder.panHandlers}>
          {/* pointerEvents none: touches always land on the container, so locationX/Y are relative to it. */}
          <Svg style={{ flex: 1 }} pointerEvents="none">
            {[...paths, current].filter(Boolean).map((d, i) => (
              <Path key={i} d={d} stroke={INK} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
          </Svg>
          <View pointerEvents="none" className="absolute bottom-16 left-6 right-6 border-b border-neutral-300" />
          {empty ? (
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center gap-2">
              <Icon as={PenLineIcon} className="size-8 text-neutral-400" />
              <Text className="text-neutral-400">Firme aquí con el dedo</Text>
            </View>
          ) : null}
        </View>

        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={clear} disabled={empty}>
            <Icon as={EraserIcon} />
            <Text>Borrar</Text>
          </Button>
          <Button variant="outline" className="flex-1" onPress={onCancel}>
            <Text>Cancelar</Text>
          </Button>
          <Button className="flex-1" onPress={save} disabled={!paths.length}>
            <Text>Guardar</Text>
          </Button>
        </View>
      </View>
    </Modal>
  );
}

/** Read-only drawing of a saved signature. */
export function SignaturePreview({ signature, height = 72 }: { signature: Signature; height?: number }) {
  return (
    <View className="border-border items-center justify-center rounded-md border bg-white p-2" style={{ height }}>
      <Svg width="100%" height="100%" viewBox={signature.viewBox} preserveAspectRatio="xMidYMid meet">
        {signature.paths.map((d, i) => (
          <Path key={i} d={d} stroke={INK} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    </View>
  );
}

/** Signature preview with "Firmar" / "Volver a firmar" and "Quitar" buttons. */
export function SignatureField({
  value,
  onChange,
  title,
  subtitle,
  signLabel = 'Firmar en pantalla',
}: {
  value: Signature | undefined;
  onChange: (signature: Signature | undefined) => void;
  title: string;
  subtitle?: string;
  signLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <View className="gap-2">
      {value ? <SignaturePreview signature={value} /> : null}
      <View className="flex-row gap-2">
        <Button variant={value ? 'outline' : 'default'} className="flex-1" onPress={() => setOpen(true)}>
          <Icon as={PenLineIcon} className={value ? undefined : 'text-primary-foreground'} />
          <Text>{value ? 'Volver a firmar' : signLabel}</Text>
        </Button>
        {value ? (
          <Button variant="outline" size="icon" onPress={() => onChange(undefined)} accessibilityLabel="Quitar firma">
            <Icon as={Trash2Icon} className="text-destructive" />
          </Button>
        ) : null}
      </View>
      <SignatureModal
        visible={open}
        title={title}
        subtitle={subtitle}
        onCancel={() => setOpen(false)}
        onSave={(s) => {
          onChange(s);
          setOpen(false);
        }}
      />
    </View>
  );
}
