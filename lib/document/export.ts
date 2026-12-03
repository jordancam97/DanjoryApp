import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { HTML2CANVAS_SOURCE } from '@/lib/vendor/html2canvas-source';
import type { Answer, FormTemplate } from '@/lib/forms/types';
import { buildDocumentHtml, type DocumentInput } from './html';

export type ExportFormat = 'pdf' | 'image';

export const MIME: Record<ExportFormat, string> = { pdf: 'application/pdf', image: 'image/jpeg' };
const EXT: Record<ExportFormat, string> = { pdf: 'pdf', image: 'jpg' };

let logoCache: string | null = null;

async function loadLogo() {
  if (logoCache) return logoCache;
  const [asset] = await Asset.loadAsync(require('@/assets/images/logo-transparent.png'));
  const base64 = await new File(asset.localUri ?? asset.uri).base64();
  logoCache = `data:image/png;base64,${base64}`;
  return logoCache;
}

async function loadImages(answers: Record<string, Answer> | undefined, template: FormTemplate) {
  const images: Record<string, string> = {};
  if (!answers) return images;
  for (const section of template.sections) {
    for (const q of section.questions) {
      if (q.type !== 'file' || !Array.isArray(answers[q.id])) continue;
      for (const uri of answers[q.id] as string[]) {
        try {
          const file = new File(uri);
          if (!file.exists) continue;
          const mime = /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
          images[uri] = `data:${mime};base64,${await file.base64()}`;
        } catch {
          // Missing photo: skip it.
        }
      }
    }
  }
  return images;
}

// Runs inside the WebView: renders #doc pages to a JPEG and posts it back as a data URI.
const CAPTURE_SCRIPT = `${HTML2CANVAS_SOURCE}
window.__danjoriCapture = function () {
  var post = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(function () {
    return html2canvas(document.body, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: document.body.scrollWidth });
  }).then(function (canvas) {
    post({ type: 'image', data: canvas.toDataURL('image/jpeg', 0.92) });
  }).catch(function (e) { post({ type: 'error', message: String(e) }); });
};
true;`;

/** Full HTML with logo and photos embedded. `withCapture` adds the image-export script. */
export async function prepareDocumentHtml(
  input: Omit<DocumentInput, 'logo' | 'images' | 'script'>,
  withCapture = false
) {
  const [logo, images] = await Promise.all([loadLogo(), loadImages(input.answers, input.template)]);
  return buildDocumentHtml({ ...input, logo, images, script: withCapture ? CAPTURE_SCRIPT : undefined });
}

export function safeFileName(name: string) {
  const cleaned = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return cleaned || 'documento';
}

function targetFile(baseName: string, format: ExportFormat) {
  const file = new File(Paths.cache, `${safeFileName(baseName)}.${EXT[format]}`);
  if (file.exists) file.delete();
  return file;
}

export async function createPdf(html: string, baseName: string) {
  // A4 in points. expo-print writes its PDF outside the folders expo-file-system may touch
  // (e.g. in Expo Go on Android), so moving that file fails with "Missing 'READ' permission".
  // Take the PDF as base64 instead and write it into our own cache file.
  const { base64 } = await Print.printToFileAsync({ html, width: 595, height: 842, base64: true });
  if (!base64) throw new Error('No se pudo generar el PDF.');
  const file = targetFile(baseName, 'pdf');
  file.create();
  file.writeSync(base64, { encoding: 'base64' });
  return file;
}

export function createImageFromDataUri(dataUri: string, baseName: string) {
  const base64 = dataUri.slice(dataUri.indexOf(',') + 1);
  const file = targetFile(baseName, 'image');
  file.create();
  file.writeSync(base64, { encoding: 'base64' });
  return file;
}

export async function shareFile(file: File, format: ExportFormat) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo.');
  await Sharing.shareAsync(file.uri, {
    mimeType: MIME[format],
    UTI: format === 'pdf' ? 'com.adobe.pdf' : 'public.jpeg',
    dialogTitle: 'Compartir documento',
  });
}

const DOWNLOAD_DIR_KEY = 'download-directory-uri';

function writeToDirectory(dir: Directory, name: string, format: ExportFormat, bytes: Uint8Array) {
  const dest = dir.createFile(name, MIME[format]);
  dest.write(bytes);
}

/**
 * "Descargar": Android does not let apps write to Descargas directly, so the first time the user
 * picks a folder. Android keeps that access, so the folder is remembered and later downloads go
 * straight there. If the folder stops working (deleted, access revoked) the user is asked again.
 * On iOS the share sheet is opened, where "Guardar en Archivos" / "Guardar imagen" are available.
 * Returns true when the file was written to a folder.
 */
export async function downloadFile(file: File, format: ExportFormat): Promise<boolean> {
  if (Platform.OS !== 'android') {
    await shareFile(file, format);
    return false;
  }
  const name = file.name.replace(/\.[^.]+$/, '');
  const bytes = await file.bytes();

  const savedUri = await AsyncStorage.getItem(DOWNLOAD_DIR_KEY);
  if (savedUri) {
    try {
      writeToDirectory(new Directory(savedUri), name, format, bytes);
      return true;
    } catch {
      // The saved folder is no longer usable: forget it and ask again.
      await AsyncStorage.removeItem(DOWNLOAD_DIR_KEY);
    }
  }

  const dir = await Directory.pickDirectoryAsync();
  writeToDirectory(dir, name, format, bytes);
  await AsyncStorage.setItem(DOWNLOAD_DIR_KEY, dir.uri);
  return true;
}
