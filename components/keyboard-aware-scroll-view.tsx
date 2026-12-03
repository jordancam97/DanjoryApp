import * as React from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';

/** Space left between the focused field and the top of the keyboard. */
const MARGIN = 24;

type Props = ScrollViewProps & { contentContainerClassName?: string; children?: React.ReactNode };

/**
 * ScrollView for forms: while the keyboard is open the scroll area ends at the keyboard and the
 * focused field is scrolled above it.
 *
 * KeyboardAvoidingView did not do this on Android: the app is drawn edge-to-edge, so the window no
 * longer shrinks for the keyboard, and the old `behavior` was off on Android. This measures the real
 * overlap between the screen and the keyboard, so it works with or without edge-to-edge and with
 * any header height.
 */
export function KeyboardAwareScrollView({ children, onScroll, keyboardShouldPersistTaps, ...props }: Props) {
  const wrapperRef = React.useRef<React.ComponentRef<typeof View>>(null);
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = React.useRef(0);
  const keyboardTop = React.useRef<number | null>(null);
  const [inset, setInset] = React.useState(0);

  const revealFocused = React.useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const top = keyboardTop.current;
    if (!input || top == null) return;
    input.measureInWindow((_x, y, _w, h) => {
      const overlap = y + h + MARGIN - top;
      if (overlap > 0) scrollRef.current?.scrollTo({ y: offset.current + overlap, animated: true });
    });
  }, []);

  React.useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: KeyboardEvent) => {
      keyboardTop.current = e.endCoordinates.screenY;
      wrapperRef.current?.measureInWindow((_x, y, _w, h) => {
        // How much of this screen the keyboard covers (0 if the window already shrank for it).
        setInset(Math.max(0, y + h - e.endCoordinates.screenY));
        // Wait for the smaller scroll area to be laid out, then bring the field into view.
        setTimeout(revealFocused, Platform.OS === 'ios' ? 300 : 80);
      });
    };
    const onHide = () => {
      keyboardTop.current = null;
      setInset(0);
    };

    const subs = [Keyboard.addListener(showEvent, onShow), Keyboard.addListener(hideEvent, onHide)];
    return () => subs.forEach((s) => s.remove());
  }, [revealFocused]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
    onScroll?.(e);
  };

  return (
    <View ref={wrapperRef} style={{ flex: 1, paddingBottom: inset }}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps ?? 'handled'}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        // A field tapped while the keyboard is already open is brought into view too.
        onTouchEnd={() => keyboardTop.current != null && setTimeout(revealFocused, 120)}
        {...props}>
        {children}
      </ScrollView>
    </View>
  );
}
