# NEON KOMBAT v0.1
Godot 4.3+ / Windows / Shield TV Pro / DualSense. Open project.godot in Godot and press F6 on Main.tscn or F5. No addons required. All five supplied images are bundled; two are used in the HUD and three are reserved for future menus/animation references. Procedural block fighters are placeholders, not reconstructed 3D models. Combat uses distance checks and simple pose changes, not skeletal animations or physics hitboxes. F2 toggles local PvP when two pads are connected. Options pauses or advances rounds. Keyboard controls appear on screen.

## Android export
1. Install Godot standard Windows build and matching export templates (Editor > Manage Export Templates).
2. Install OpenJDK 17 and Android Studio. Use SDK Manager to install the Android SDK platform and build tools required by your exact Godot version, platform-tools and command-line tools. See https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html for the version-specific SDK list.
3. In Godot Editor Settings > Export > Android, set Java SDK Path and Android SDK Path (typically %LOCALAPPDATA%/Android/Sdk).
4. Project > Export > Add > Android. Set package unique name to com.neonkombat.game, select arm64-v8a, landscape orientation (Project Settings > Display > Window > Handheld if needed), and export a debug APK named NeonKombat.apk. Disable internet permission if enabled; no network is used. Use a release signing key for distribution.
5. On Shield enable developer options by repeatedly selecting Build under Settings > Device Preferences > About. Enable network debugging if available. On Windows run `adb connect SHIELD_IP:5555` (use the port displayed by Shield if different), approve the prompt on TV, then `adb install -r NeonKombat.apk`. Alternatively transfer the APK and install with an Android TV file manager, allowing installation from that source. Disable debugging after use.
6. Pair DualSense in Shield Bluetooth accessories by holding PS + Create until the light flashes. Select the controller. Launch the game from Apps (sideloaded apps may need a sideload launcher).
7. Test all buttons and axes, two controllers, frame rate, pause and round transitions on hardware. 60 FPS is a target, not a measured result.

No Godot executable or Android SDK was available in the creation environment; source has not been run or compiled. Android export preset is created in the editor to match installed version and signing configuration. No APK is included.
