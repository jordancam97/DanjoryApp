import { Segmented } from '@/components/forms/editor-parts';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  createImageFromDataUri,
  createPdf,
  downloadFile,
  prepareDocumentHtml,
  shareFile,
  type ExportFormat,
} from '@/lib/document/export';
import { useFormsStore, useRecord, useTemplate } from '@/lib/forms/store';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { DownloadIcon, PencilIcon, Share2Icon } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, Alert, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

type Action = 'download' | 'share';

export default function DocumentScreen() {
  const { templateId, recordId } = useLocalSearchParams<{ templateId?: string; recordId?: string }>();
  const record = useRecord(recordId);
  const storedTemplate = useTemplate(templateId);
  const template = record?.template ?? storedTemplate;
  const negocio = useFormsStore((s) => s.negocio);
  const insets = useSafeAreaInsets();

  const [html, setHtml] = React.useState<string | null>(null);
  const [format, setFormat] = React.useState<ExportFormat>('image');
  const [busy, setBusy] = React.useState<Action | null>(null);
  const webRef = React.useRef<React.ComponentRef<typeof WebView>>(null);
  const imageRequest = React.useRef<{ resolve: (data: string) => void; reject: (e: Error) => void } | null>(null);

  const baseName = template
    ? [template.name, record?.personal?.nombre].filter(Boolean).join(' - ')
    : 'documento';

  React.useEffect(() => {
    if (!template) return;
    let cancelled = false;
    prepareDocumentHtml(
      {
        template,
        personal: record?.personal,
        answers: record?.answers,
        representante: record?.representante,
        signatures: record?.signatures,
        createdAt: record?.createdAt,
        negocio,
      },
      true
    )
      .then((h) => !cancelled && setHtml(h))
      .catch((e) => Alert.alert('No se pudo generar el documento', String(e)));
    return () => {
      cancelled = true;
    };
  }, [template, record, negocio]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'image') imageRequest.current?.resolve(msg.data);
      if (msg.type === 'error') imageRequest.current?.reject(new Error(msg.message));
    } catch {
      // Ignore unrelated messages.
    }
    imageRequest.current = null;
  };

  const captureImage = () =>
    new Promise<string>((resolve, reject) => {
      imageRequest.current = { resolve, reject };
      webRef.current?.injectJavaScript('window.__danjoriCapture && window.__danjoriCapture(); true;');
      setTimeout(() => {
        if (imageRequest.current) {
          imageRequest.current = null;
          reject(new Error('Tiempo de espera agotado al crear la imagen.'));
        }
      }, 30000);
    });

  const run = async (action: Action) => {
    if (!html || busy) return;
    setBusy(action);
    try {
      const file =
        format === 'pdf' ? await createPdf(html, baseName) : createImageFromDataUri(await captureImage(), baseName);
      if (action === 'share') {
        await shareFile(file, format);
      } else {
        const saved = await downloadFile(file, format);
        if (saved) Alert.alert('Descargado', `Se guardó "${file.name}".`);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // Closing the folder picker is not an error worth showing.
      if (!/cancel/i.test(message)) Alert.alert('No se pudo completar', message);
    } finally {
      setBusy(null);
    }
  };

  if (!template) {
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text>Documento no encontrado.</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: record ? record.personal?.nombre || template.name : `${template.name} (en blanco)`,
          headerRight: record
            ? () => (
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() =>
                    router.push({ pathname: '/fill-form', params: { id: record.templateId, recordId: record.id } })
                  }>
                  <Icon as={PencilIcon} />
                  <Text>Editar</Text>
                </Button>
              )
            : undefined,
        }}
      />
      <View className="bg-muted flex-1">
        {Platform.OS === 'web' ? (
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-center">La vista previa y la descarga están disponibles en la app del teléfono.</Text>
          </View>
        ) : html ? (
          <WebView
            ref={webRef}
            originWhitelist={['*']}
            source={{ html }}
            onMessage={onMessage}
            style={{ flex: 1, backgroundColor: 'transparent' }}
            scalesPageToFit
            // Pinch to zoom (Android): zoom on, but without the +/- buttons.
            setBuiltInZoomControls
            setDisplayZoomControls={false}
            bounces={false}
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator />
          </View>
        )}
      </View>
      <View className="border-border bg-background gap-3 border-t px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <Segmented<ExportFormat>
          value={format}
          onChange={setFormat}
          options={[
            { value: 'pdf', label: 'PDF' },
            { value: 'image', label: 'Imagen' },
          ]}
        />
        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" disabled={!html || !!busy} onPress={() => run('download')}>
            {busy === 'download' ? <ActivityIndicator /> : <Icon as={DownloadIcon} />}
            <Text>Descargar</Text>
          </Button>
          <Button className="flex-1" disabled={!html || !!busy} onPress={() => run('share')}>
            {busy === 'share' ? <ActivityIndicator color="white" /> : <Icon as={Share2Icon} className="text-primary-foreground" />}
            <Text>Compartir</Text>
          </Button>
        </View>
      </View>
    </>
  );
}
