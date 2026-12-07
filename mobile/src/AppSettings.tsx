import { Alert, Linking, Platform, Switch, Text, View } from 'react-native';
import { Button, useUi } from './ui';

const apkUrl = 'https://github.com/freddmagalhaes/ti-flow/releases/latest/download/TI-Flow.apk';
const showApkDownload = Platform.OS === 'android' && process.env.EXPO_PUBLIC_APK_DOWNLOAD === '1';

export default function AppSettings({ dark, onThemeChange, onBack }: {
  dark: boolean;
  onThemeChange: () => void;
  onBack: () => void;
}) {
  const { s } = useUi();
  return (
    <>
      <Button label="Voltar" icon="arrow-back-outline" secondary onPress={onBack} />
      <Text accessibilityRole="header" style={s.title}>Configurações</Text>
      <View style={s.card}>
        <View style={s.between}>
          <Text style={s.cardTitle}>Tema escuro</Text>
          <Switch accessibilityLabel="Tema escuro" value={dark} onValueChange={onThemeChange} />
        </View>
      </View>
      {showApkDownload && (
        <View style={s.card}>
          <Text accessibilityRole="header" style={s.cardTitle}>Aplicativo Android</Text>
          <Button
            label="Baixar APK"
            icon="download-outline"
            secondary
            onPress={() => void Linking.openURL(apkUrl).catch(() => {
              Alert.alert('TI Flow', 'Não foi possível abrir o download. Tente novamente.');
            })}
          />
        </View>
      )}
    </>
  );
}
