import { View } from 'react-native';
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from 'expo-apple-authentication';

/** Apple's own button: its look is fixed by the App Store rules. */
export function AppleButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <View pointerEvents={disabled ? 'none' : 'auto'} style={disabled && { opacity: 0.5 }}>
      <AppleAuthenticationButton
        buttonType={AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={28}
        style={{ height: 56, width: '100%' }}
        onPress={onPress}
      />
    </View>
  );
}
