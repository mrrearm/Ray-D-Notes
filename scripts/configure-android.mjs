import fs from 'fs';
import path from 'path';

// 1. Configure AndroidManifest.xml (RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, Speech Recognition <queries>)
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
if (fs.existsSync(manifestPath)) {
  let xml = fs.readFileSync(manifestPath, 'utf8');

  const requiredPermissions = [
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS',
  ];

  for (const perm of requiredPermissions) {
    if (!xml.includes(perm)) {
      xml = xml.replace(
        /<uses-permission android:name="android\.permission\.INTERNET"\s*\/>/,
        `$&\n    <uses-permission android:name="${perm}" />`
      );
    }
  }

  if (!xml.includes('android.speech.RecognitionService')) {
    const queriesBlock = `
    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
    </queries>
</manifest>`;
    xml = xml.replace(/<\/manifest>/, queriesBlock);
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('Configured AndroidManifest.xml');
}

// 2. Configure styles.xml (pure black status & navigation bars, light system icons)
const stylesPath = 'android/app/src/main/res/values/styles.xml';
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('android:statusBarColor')) {
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBar"[^>]*>)/,
      `$1
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLightNavigationBar">false</item>
        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>`
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('Configured styles.xml');
  }
}

// 3. Configure file_paths.xml (FileProvider cache + external paths for APK exports)
const filePathsPath = 'android/app/src/main/res/xml/file_paths.xml';
if (fs.existsSync(filePathsPath)) {
  let fp = fs.readFileSync(filePathsPath, 'utf8');
  if (!fp.includes('<cache-path')) {
    fp = fp.replace(
      /<\/paths>/,
      '    <cache-path name="my_cache_files" path="." />\n    <external-path name="my_external_files" path="." />\n</paths>'
    );
    fs.writeFileSync(filePathsPath, fp, 'utf8');
    console.log('Configured file_paths.xml');
  }
}

// 4. Add NativeSpeechPlugin.java (Capacitor 8 native Android Speech Recognizer + runtime RECORD_AUDIO permission)
const javaPkgDir = 'android/app/src/main/java/com/raydnotes/app';
if (fs.existsSync(javaPkgDir)) {
  const nativeSpeechJava = `package com.raydnotes.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(
    name = "NativeSpeech",
    permissions = {
        @Permission(
            alias = "microphone",
            strings = { Manifest.permission.RECORD_AUDIO }
        )
    }
)
public class NativeSpeechPlugin extends Plugin {

    @PluginMethod
    public void listen(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermsCallback");
            return;
        }
        launchSpeechIntent(call);
    }

    @PermissionCallback
    private void micPermsCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            launchSpeechIntent(call);
        } else {
            call.reject("Permesso microfono negato");
        }
    }

    private void launchSpeechIntent(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(
            RecognizerIntent.EXTRA_LANGUAGE_MODEL,
            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
        );
        String lang = call.getString("lang", "it-IT");
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Parla ora per dettare la nota...");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);

        try {
            startActivityForResult(call, intent, "speechResult");
        } catch (Exception e) {
            call.reject("Servizio di dettatura vocale non disponibile su questo dispositivo");
        }
    }

    @ActivityCallback
    private void speechResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> matches = result
                .getData()
                .getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
            JSObject ret = new JSObject();
            ret.put("text", text);
            ret.put("cancelled", false);
            call.resolve(ret);
        } else if (result.getResultCode() == Activity.RESULT_CANCELED) {
            JSObject ret = new JSObject();
            ret.put("text", "");
            ret.put("cancelled", true);
            call.resolve(ret);
        } else {
            call.reject("Nessun audio riconosciuto");
        }
    }
}
`;

  fs.writeFileSync(path.join(javaPkgDir, 'NativeSpeechPlugin.java'), nativeSpeechJava, 'utf8');

  const mainActivityJava = `package com.raydnotes.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeSpeechPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;

  fs.writeFileSync(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
  console.log('Configured NativeSpeechPlugin.java and MainActivity.java');
}
