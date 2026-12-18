// Copies just the game into www/ (what Capacitor packs), and, once the android
// project exists, puts the Bolt Pop icon in it.   node tool/www.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
fs.mkdirSync(at('www'), { recursive: true });
for (const p of ['index.html', 'src', 'vendor', 'sounds', 'img', 'fonts']) fs.cpSync(at(p), at(`www/${p}`), { recursive: true, force: true });
console.log('www ready');

const res = at('android/app/src/main/res'), from = at('../bolt_pop/android/app/src/main/res');
if (fs.existsSync(res) && fs.existsSync(from)) {
  for (const d of fs.readdirSync(from)) {
    if (d.startsWith('mipmap')) for (const f of fs.readdirSync(`${from}/${d}`)) {
      fs.mkdirSync(`${res}/${d}`, { recursive: true });
      fs.copyFileSync(`${from}/${d}/${f}`, `${res}/${d}/${f}`);
      fs.copyFileSync(`${from}/${d}/${f}`, `${res}/${d}/${f.replace('ic_launcher.', 'ic_launcher_round.')}`);
    }
    const fg = `${from}/${d}/ic_launcher_foreground.png`;
    if (fs.existsSync(fg)) {
      fs.mkdirSync(`${res}/${d}`, { recursive: true });
      fs.copyFileSync(fg, `${res}/${d}/ic_launcher_foreground.png`);
    }
  }
  fs.writeFileSync(`${res}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1E37A8</color>\n</resources>\n');
  // Capacitor's own vector foreground would clash with the PNG one.
  fs.rmSync(`${res}/drawable-v24/ic_launcher_foreground.xml`, { force: true });
  console.log('icon set');
}

// Android details, set again on every run (each one is skipped if already there).
const droid = at('android');
if (fs.existsSync(droid)) {
  const sdk = process.env.ANDROID_HOME || `${process.env.LOCALAPPDATA}/Android/Sdk`;
  if (!fs.existsSync(`${droid}/local.properties`)) fs.writeFileSync(`${droid}/local.properties`, `sdk.dir=${sdk.replaceAll('\\', '/')}\n`);

  const edit = (file, fn) => {
    const p = `${droid}/app/src/main/${file}`;
    if (!fs.existsSync(p)) return console.log('! not found:', file);
    const a = fs.readFileSync(p, 'utf8'), b = fn(a);
    if (a !== b) fs.writeFileSync(p, b);
  };
  edit('AndroidManifest.xml', (x) => {
    if (!x.includes('screenOrientation')) x = x.replace('<activity', '<activity\n            android:screenOrientation="portrait"');
    if (!x.includes('permission.VIBRATE')) x = x.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
    return x;
  });
  // Plain white before the game's own splash.
  edit('res/values/styles.xml', (x) => {
    x = x.replace('<item name="android:background">@drawable/splash</item>', '<item name="android:background">@android:color/white</item>');
    // the game is light: dark status/navigation icons so the clock and battery stay readable
    if (!x.includes('windowLightStatusBar')) x = x.replace(/(<style name="AppTheme.NoActionBar" [^>]*>)/, '$1\n        <item name="android:windowLightStatusBar">true</item>');
    if (!x.includes('windowSplashScreenBackground')) x = x.replace(/(<style name="AppTheme.NoActionBarLaunch"[^>]*>)/, '$1\n        <item name="windowSplashScreenBackground">@android:color/white</item>\n        <item name="windowSplashScreenAnimatedIcon">@android:color/transparent</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>');
    return x;
  });
  // Release signing: the upload key shared by all games (%USERPROFILE%/upload-key/upload.properties,
  // made by make-upload-key.ps1); the debug key when that file is missing. SDK 36 for Play.
  edit('../../build.gradle', (x) => {
    if (x.includes('uploadProps')) return x;
    x = x.replace("apply plugin: 'com.android.application'\n", "apply plugin: 'com.android.application'\n\ndef uploadProps = new Properties()\ndef uploadFile = new File(System.getProperty('user.home'), 'upload-key/upload.properties')\nif (uploadFile.exists()) uploadFile.withInputStream { uploadProps.load(it) }\n");
    x = x.replace(/\n\s*signingConfig signingConfigs\.debug/, '');
    return x.replace('    buildTypes {\n        release {', "    signingConfigs {\n        release {\n            if (uploadFile.exists()) {\n                storeFile file(uploadProps['storeFile'])\n                storePassword uploadProps['storePassword']\n                keyAlias uploadProps['keyAlias']\n                keyPassword uploadProps['keyPassword']\n            }\n        }\n    }\n    buildTypes {\n        release {\n            signingConfig uploadFile.exists() ? signingConfigs.release : signingConfigs.debug");
  });
  edit('../../../variables.gradle', (x) => x.replace(/compileSdkVersion = \d+/, 'compileSdkVersion = 36').replace(/targetSdkVersion = \d+/, 'targetSdkVersion = 36'));
  edit('../../../gradle.properties', (x) => (x.includes('suppressUnsupportedCompileSdk') ? x : x.trimEnd() + '\nandroid.suppressUnsupportedCompileSdk=36\n'));
  console.log('android set up');
}
