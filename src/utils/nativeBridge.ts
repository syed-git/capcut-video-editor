import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): 'ios' | 'android' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export async function initNativeApp(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (getNativePlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#0e0e11' });
    }
  } catch {
    // ignore on unsupported devices
  }
  try {
    await SplashScreen.hide();
  } catch {
    // ignore
  }
}

export async function nativeHaptic(level: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const style =
      level === 'heavy'
        ? ImpactStyle.Heavy
        : level === 'medium'
          ? ImpactStyle.Medium
          : ImpactStyle.Light;
    await Haptics.impact({ style });
  } catch {
    // ignore
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read exported file'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Saves an exported video/audio/image blob natively to device storage and opens
 * the native iOS/Android Share Sheet (Save Video to Photos, AirDrop, Files, etc.).
 * Returns true if handled natively, false if caller should fall back to web download.
 */
export async function nativeSaveAndShareBlob(
  blob: Blob,
  fileName: string
): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const base64 = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: fileName,
      text: 'Exported with CutStudio',
      url: saved.uri,
      dialogTitle: 'Save or Share Video',
    });
    return true;
  } catch (err) {
    console.warn('Native share/save failed, falling back:', err);
    return false;
  }
}
