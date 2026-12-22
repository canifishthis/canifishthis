# (T749, T1003) R8 keep rules for Can I Fish This?, appended to android/app/proguard-rules.pro by plugins/with-r8.js for
# every release build (R8 is always on since T1003). Each rule names what reaches the kept code by name (reflection, JNI, a class
# name compared as a string) and what breaks without it. The libraries' own consumer rules (expo-modules-core, expo,
# expo-location, react-native-svg, react-android, the Mapbox SDK AARs, WorkManager, Room, Gson, OkHttp) still apply; these
# cover what they miss. (T1027) expo-notifications, expo-task-manager, expo-background-task and pdfiumandroid are the
# exception: R8 skips their own rules (whole-package keeps) and rules 8-10 below restate what they need.
# (T1330) `reloadAppAsync` (the data update's restart, apps/mobile envStore.native.ts) needs no rule here: expo's own
# consumer rule keeps the reflection path it reaches; one reload is walked on an R8 release build (34b).
# AGP 8+ runs R8 in FULL mode: a `-keep class X` keeps X's name but NOT its no-argument constructor, which is the T250 crash.
#
# Resource shrinking (android.enableShrinkResourcesInReleaseBuilds) stays OFF: React Native resolves the JS bundle's images,
# the notification icon and the splash by resource NAME (getIdentifier), which the shrinker cannot see from the dex.

# 1. THE T250 CRASH. WorkManager (expo-background-task) opens its Room database at start (androidx.startup's
#    InitializationProvider -> WorkManagerInitializer -> WorkDatabase). Room makes `WorkDatabase_Impl` by reflection
#    (Class.forName(...).newInstance()). Room 2.5's own rule `-keep class * extends androidx.room.RoomDatabase` keeps the
#    class but, in R8 full mode, not its constructor: newInstance() throws InstantiationException, which Room reports as
#    "Failed to create an instance of class androidx.work.impl.WorkDatabase" and the app dies before the first frame.
-keep class * extends androidx.room.RoomDatabase { <init>(); }

# 1b. THE SAME PATTERN IN WORKMANAGER ITSELF (found 2026-11-24 by T1027's notify-fire walk; in every R8 build since
#     T1003). Every WorkSpec stores its input merger by CLASS NAME (`androidx.work.OverwritingInputMerger`), and
#     WorkerWrapper makes it by reflection (getDeclaredConstructor().newInstance()) before each run. WorkManager's own
#     rule `-keep class * extends androidx.work.InputMerger` keeps the name but, in full mode, not the constructor:
#     "WM-InputMerger: NoSuchMethodException: androidx.work.OverwritingInputMerger.<init> []", "Could not create Input
#     Merger", and the worker never runs: expo-background-task's check (gauge alerts, the update and new-version
#     notices) never ran with the app closed.
-keep class * extends androidx.work.InputMerger { <init>(); }

# 2. (removed, T1433) kept MapLibre's MapView.onLowMemory for MemoryTrim's by-name lookup: the phone map is Mapbox, no
#    MapLibre class is linked. (The number stays, so rules 8-10 keep theirs.)

# 3. MemoryTrim's `purge()` is a JNI method: the C++ symbol is Java_ca_canifishthis_memorytrim_MemoryTrimModule_purge, so
#    the class and method names are part of the link. The default proguard-android-optimize.txt already keeps native
#    method names with their classes; pinned here so a template change cannot drop it (UnsatisfiedLinkError on a trim).
-keepclasseswithmembernames class ca.canifishthis.memorytrim.MemoryTrimModule { native <methods>; }

# 4. (removed, T1433) kept MapLibreSurfaceView's two fields for the MapLibre binding's detach guard: the binding and its
#    patch are gone with the phone's MapLibre.

# 5. react-native-gesture-handler looks up com.facebook.react.uimanager.HasChildPressedStateDelay and its setter by name
#    (Class.forName + getMethod) to keep a scroll view's press-state delay. Renamed: caught, and a pressed row inside a
#    scroll view highlights at once on a scroll start (silent behaviour change).
-keep interface com.facebook.react.uimanager.HasChildPressedStateDelay { *; }

# 6. React Native (CoreReactPackage) and gesture-handler look up `<Package>$$ReactModuleInfoProvider` by name and, when it
#    is absent, read @ReactModule from the module class at run time (getAnnotation(...)!!: a stripped annotation is a
#    NullPointerException at start). These two rules are in React Native's own reactnative.pro, which the react-android
#    AAR does not ship as a consumer rule.
-keep class **$$ReactModuleInfoProvider
-keep @interface com.facebook.react.module.annotations.ReactModule { *; }

# 7. Readable native stack traces: keep line numbers (R8's mapping.txt, kept beside the build, maps names back).
-keepattributes SourceFile,LineNumberTable

# ---- (T1027) LIBRARIES WHOSE OWN KEEP RULES R8 DOES NOT READ, restated narrowly ----
# plugins/with-r8.js lists them (IGNORED_RULES) and writes AGP's `optimization { keepRules { ignoreFrom(...) } }` into
# the release build type, so R8 skips that library's consumer rules (each was one `-keep class <its package>.** { *; }`,
# which froze every class and member: no shrinking, optimization or renaming of the whole library). What the library
# reaches by name (reflection, JNI, a class name stored on the phone or in an Intent the system keeps) is restated here,
# each with its reason; everything else in it is shrunk, optimized and renamed like our own code. Only an EXTERNAL
# dependency (an AAR) can be dropped this way; a library built from node_modules (expo-modules-core,
# react-native-svg) keeps its rules (AGP's ignoreFrom does not filter project dependencies, measured 2026-11-24).
# A library update can need a new name: its walk is in the T1027 ticket. `r8-report.mjs check` fails, naming the
# library, when R8's merged configuration holds any of these libraries' package-wide rules again (its coordinates
# moved, so ignoreFrom no longer matches): the floors alone would miss task-manager + background-task (~0.6 points).

# 8. expo-notifications (was `-keep class expo.modules.notifications.** {*;}`, 279 classes, 2,028 members).
#    a. Its Parcelable classes (Notification, NotificationRequest, NotificationResponse, triggers, ...) go into the
#       PendingIntent of every notification it raises; a Parcel holds the class NAME (writeParcelable), and Android keeps
#       that PendingIntent across an app update: renamed differently by the next build, a tap on a notification raised
#       before the update could not be read back. Names only: Parcel reads its fields by position (CREATOR is AGP's
#       default rule).
-keepnames class expo.modules.notifications.** implements android.os.Parcelable
#    b. Its Serializable classes (NotificationRequest, NotificationContent, the triggers, categories, actions) are
#       stored in SharedPreferences as Java serialization (Base64Serialization: scheduled requests, categories), which
#       reads class names, field NAMES and serialVersionUID back, also after an update. Kept: the names, every
#       instance field (not removed, not renamed, and the classes of their types named) and the serialization hooks.
#       LATENT (T1027 review): ChannelAwareTrigger (the base of every trigger) and TimeIntervalTrigger declare no
#       serialVersionUID, so Java computes one from the class's interfaces, modifiers and member signatures, which R8
#       now changes build to build: a notification SCHEDULED for later before an app update would not load after it.
#       The app schedules none today (it raises each notice at once); scheduling one needs a rule for this first
#       (AGENTS rule 34b).
-keepnames class expo.modules.notifications.** implements java.io.Serializable
-keepclassmembers,includedescriptorclasses class expo.modules.notifications.** implements java.io.Serializable {
  static final long serialVersionUID;
  !static !transient <fields>;
  private void writeObject(java.io.ObjectOutputStream);
  private void readObject(java.io.ObjectInputStream);
  java.lang.Object writeReplace();
  java.lang.Object readResolve();
}
#    Not restated (expo-modules-core's own rules hold them for every module): its Expo modules, Records (@Field, read by
#    reflection) and Enumerable enums; its manifest components (NotificationsService, NotificationForwarderActivity,
#    ExpoFirebaseMessagingService) are kept by AGP's aapt rules, whose names its request codes hash.

# 9. expo-task-manager + expo-background-task (were `-keep class expo.modules.taskmanager.** {*;}` and
#    `-keep class expo.modules.backgroundtask.** { *; }`, 75 classes, 490 members). TaskService stores each task's
#    consumer CLASS NAME in SharedPreferences and, at every start, boot and app update (restoreTasks), loads it with
#    Class.forName, reads its static `VERSION` by getDeclaredField and makes it with the (Context,
#    TaskManagerUtilsInterface) constructor by reflection. Renamed: the background check would not come back after the
#    next update. (expo-location's consumers keep their own rule, `expo.modules.location.taskConsumers.**`.)
#    WorkManager's BackgroundTaskWork is held by WorkManager's own rule (a ListenableWorker's constructor and name).
-keep class * implements expo.modules.interfaces.taskManager.TaskConsumerInterface {
  <init>(android.content.Context, expo.modules.interfaces.taskManager.TaskManagerUtilsInterface);
  static int VERSION;
}

# 10. pdfiumandroid (react-native-pdf's renderer; was `-keep class io.legere.pdfiumandroid.** { *; }` and two more,
#     110 classes, 1,320 members). libpdfiumandroid.so reaches Java through JNI. Its native methods bind by class and
#     method name, which AGP's default `-keepclasseswithmembernames class * { native <methods>; }` already keeps (the
#     classes it looks up with FindClass, PdfiumCore, PdfDocument, PdfPage, PdfTextPage, PdfPageLink and FindResult, all
#     hold native methods). What the C++ calls or reads by name, from the strings in the .so:
#     - ThrowNew(PdfPasswordException): the class name and its (String) constructor (a password-protected PDF);
#     - PdfiumNativeSourceBridge: `read(long, long)` and the field `buffer` (a document opened from a custom source);
#     - PdfWriteCallback.WriteBlock(byte[]) on whatever implements it (saveAsCopy).
-keep class io.legere.pdfiumandroid.PdfPasswordException { <init>(java.lang.String); }
-keep class io.legere.pdfiumandroid.util.PdfiumNativeSourceBridge { byte[] buffer; int read(long, long); }
-keep interface io.legere.pdfiumandroid.PdfWriteCallback { int WriteBlock(byte[]); }
-keepclassmembers class * implements io.legere.pdfiumandroid.PdfWriteCallback { int WriteBlock(byte[]); }

# 11. (T1155, rule 34b review; NO RULE) @rnmapbox/maps 10.3.19 and the Mapbox Maps SDK 11.33.0, the phone's only map
#     since T1433. Read 2026-12-03: the binding ships no consumer rules and reaches nothing
#     by name: no Class.forName, getMethod or getDeclaredField (resources by getIdentifier, and resource shrinking is
#     off); its one JNI class (RNMBXMarkerViewContentTranslations, `external fun`) keeps its names under AGP's default
#     `-keepclasseswithmembernames class * { native <methods>; }`, and the app draws no MarkerView. The SDK's AARs carry
#     their own rules (maps android-ndk27: com.google.gson.**, com.mapbox.geojson.**, com.mapbox.bindgen.**,
#     com.mapbox.maps.** but its extension and plugin packages, com.mapbox.common.**, com.mapbox.mapboxsdk.log/text.**;
#     common-ndk27: bindgen, common, gson and a few gms classes), which cover its JNI bridge (bindgen). Those are
#     whole-package keeps (34b): not skipped (T1027's ignoreFrom), so the Mapbox AAB's scores sit lower (r8-report.mjs
#     FLOORS 60, owner 2026-12-03). MemoryTrim tells no Mapbox map to drop its tiles on a low-memory trim (it looked for
#     MapLibre's MapView by name, rule 2). An R8 release walk of a Mapbox build must cover: the map drawn from the
#     tile server, setAccessToken, telemetry off, the tile events (colours), a cluster's zoom, a style swap, and
#     `tools/r8-report.mjs` on the AAB.

# 12. (T1445, rule 34b review; NO RULE) com.github.luben:zstd-jni 1.6.0-2 (the tile server's zstd decoder: ZstdDictDecompress,
#     ZstdDecompressCtx, Zstd.getFrameContentSize / getDictIdFromDict). Read 2026-12-18: libzstd-jni.so reaches Java only by
#     the names its own consumer rules (the AAR's proguard.txt) already keep, narrowly and not as a whole-package keep:
#     the native methods of com.github.luben.zstd.** (with their descriptor classes), the fields nativePtr / consumed /
#     produced / srcPos / dstPos, and ZstdFrameProgression's constructor (a class the app never calls). The strings of the
#     arm64 .so name nothing else (java/lang/OutOfMemoryError, java/lang/RuntimeException). So the library is NOT in
#     with-r8.js IGNORED_RULES (its rules stay; they freeze only those names) and our code needs none. An R8 release walk
#     of a zstd archive (open, first draw, a pan, a refused archive) is the device step in T1445-files/zstd-device.md.
