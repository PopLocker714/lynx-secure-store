[English](./CONTRIBUTING.md) · [Русский](./CONTRIBUTING.ru.md)

# Участие в разработке

Стандарт пакетов v1 скопирован из Lynx Lab `b7afc39`. Сохраняйте небольшой layout API →
проверяемый callback bridge → Kotlin/ObjC и public exports. Форматирование и типы не
должны побочно менять политику native-хранилища. Пакет остаётся private.

## Локальные проверки

Bun 1.4.0, TypeScript 5.9.3, Biome 2.5.9 закреплены в package.json/bun.lock.
Native formatters: ktlint 1.7.1 и clang-format 21.1.8. Свой код: четыре пробела,
100 символов; YAML — два пробела. Существующий Bun test runner сохранён.

```sh
bun install --frozen-lockfile
bun run check
bun audit
bun dedupe --check
bun pm licenses
```

`check` запускает lint с errors-on-warnings, отдельные runtime/test typechecks,
Bun-тесты, JS/declaration build и реальную проверку Bun-архива. `check:package` проверяет
native source, все exports, autolink metadata, private:true, EN/RU docs/ссылки, packaged
API smoke и TypeScript-примеры README. Архивы именуются по hash; receipt —
`artifacts/package-evidence.json`. При изменении упаковки запускайте проверку дважды.
В build включён noEmitOnError; runtime остаётся ES2022/types:[], skipLibCheck выключен.
`bun run format` / `bun run format:native` изменяют файлы и не используются как CI checks.

## Локальное исключение разрешения test-типов

@types/bun 1.4.0 соответствует Bun 1.4.0. Зависимость bun-types 1.4.0 импортирует
undici-types в bun.d.ts, fetch.d.ts, globals.d.ts, но package.json объявляет только
@types/node: `*`. При isolated GlobalStore TypeScript разрешает физический путь пакета
и не находит необъявленный соседний пакет. Явные dev @types/node 26.6.6 / undici-types
8.9.0 и paths только в testconfig разрешают существующие declarations без пропуска
проверок. Bun/Node globals не попадают в runtime/declarations. Это локальный workaround,
не общий стандарт. Владелец — Lynx Lab; обнаружено 2026-11-16; пересмотр до 2026-12-16
или исправления metadata bun-types. Глобальный linker не менять.

## Native-проверки

Перед install/build проверяйте фактическое место: минимум 15 ГиБ для зависимостей,
25 ГиБ для native build, оставляя 10 ГиБ после ожидаемого пика. Тяжёлые работы выполнять
последовательно; общие устройства согласовывать. Host/SDK ради warnings не обновлять.

```sh
python3 -m venv .tools/clang-format
.tools/clang-format/bin/pip install clang-format==21.1.8
# JAVA_HOME указывает JDK 17; ANDROID_HOME содержит platform 35.
bun run check:android
LYNX_MODULE_HEADER=/actual/locked/LynxModule.h bun run check:ios
```

ktlint загружается локально и проверяется SHA256. KTLINT_JAR / CLANG_FORMAT могут
указывать на уже установленные точные версии. Android: Gradle wrapper 8.9, AGP 8.7.0,
KGP 2.0.21; standalone strict checks выбирают language 1.9 для kapt и роняют свои
Kotlin/Lint warnings без изменения host defaults. iOS компилирует arm64 с
-Wall -Wextra -Werror и Clang static analysis против настоящего Lynx header.
Это не linked consumer build. CI Xcode 16.4 и локальный Xcode 27.2 — отдельные профили.

Исключения native tooling (владелец Lynx Lab, обнаружено 2026-11-16, пересмотр до
2026-12-16 или изменения профиля):

- GradleDependency на единственном объявлении androidx.annotation:annotation:1.9.1 предлагает 1.11.0. Локальное подавление сохраняет host-профиль; обновление требует consumer QA.
- AGP 8.7.0 сообщает SDK XML v4 при поддержке парсера до v3. Предупреждение metadata остаётся видимым; SDK не заменяется.
- Lynx annotation processors через kapt сообщают supported source RELEASE_8 ниже Java source 11. Диагностика стороннего processor остаётся видимой; свои Kotlin/Lint ошибки продолжают ронять checks.

## Consumer build и device tests

Адаптер поддерживает fixture `probe-e2e-android-verification` на source commit
`59dc5e9`: Sparkling 2.1.0-rc.36, Lynx/plugin 3.9.0, Android app `:app` и iOS
`SparklingGo.xcworkspace`, SparklingGoInHouse/Debug и SparklingGo/Release.
Другие layout/schemes не поддерживаются: сначала расширьте адаптер с regression tests.
Deployment 15.6 — override сборки host, а не доказательство поддержки minimum iOS 12.

Подготовьте собственный checkout fixture на этом commit; общий QA checkout не изменяйте.
После проверки места установите точный архив через `bun add /absolute/archive.tgz`.
Сохраните Gemfile.lock fixture и выполните `bundle exec pod install` из `ios`.
Повторяйте pod install после каждой замены tarball: совпадение node_modules само по себе
не обновляет cached Pod source paths.

В закреплённом fixture уже есть SecureStoreDeviceTest.kt в
`android/app/src/androidTest/java/com/probe/e2e`, AndroidJUnitRunner и AndroidX test
зависимости. Сохраните app `kotlin.kapt`, `kapt(libs.lynx.processor)` (3.9.0), settings
`org.lynxsdk.library-settings` и app `org.lynxsdk.library-build`. Отдельный Sparkling
navigation autolink не заменяет регистрацию Lynx libraries. После установки создайте
оба registry compiler inputs из корня fixture:

```sh
./android/gradlew -p android :app:generateDebugLynxLibraryRegistry \
    :app:generateReleaseLynxLibraryRegistry --no-daemon
```

Используйте JDK 17 и существующий Android SDK fixture. Не переносите один тестовый файл
в стандартный Sparkling template без kapt, plugin и runner configuration выше.
iOS Podfile использует cocoapods-lynx-library 3.9.0 и multiple Pod projects: pod install
генерирует registry source и подключает его target к обоим app targets.

```sh
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz bun run check:consumer:bindings
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz bun run check:consumer
```

Первая команда записывает binding-only evidence. Она сравнивает каждый installed byte
с архивом, затем читает actual Gradle Kotlin compiler sources, app runtime project
dependencies и Java compiler registry inputs для Debug/Release. Также проверяются
Podfile.lock против Manifest.lock, actual PBX source/header phases, scheme target UUID,
связи Pods targets и inherited linker configurations. Canonical native roots должны
совпасть с установленным архивом; compiled registries обязаны регистрировать пакет.
Старые Pod paths, source sets и registries отклоняются до native compilation.
Отсутствующий registry требует явных preparation commands выше: gate не исправляет
fixture молча.

Вторая команда после этих проверок собирает JS host, Android Debug/Release и R8,
unsigned iOS Debug/Release; после сборки повторно сравнивает source hashes. Outputs
остаются в Android build fixture и ios/build-secure-store-consumer. Receipts:
artifacts/consumer-bindings.json (binding-only) и artifacts/consumer-build.json
(compile-only), с точными paths и SHA256 native/build inputs. IOS_DEPLOYMENT_TARGET
задавайте только для явно закреплённого host-профиля. Device QA выполняется отдельно.

В существующем probe есть com.probe.e2e.SecureStoreDeviceTest с семью тестами: Keystore,
non-backup ciphertext/fresh nonce, Unicode/NUL, corruption, missing key, failed overwrite,
malformed native input и порядок между экземплярами модуля. После резервирования Android
устройства команда запускает их без редактирования файлов probe:

```sh
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz ANDROID_SERIAL=<owned-device> \
    bun run check:android:device
```

Нужны совпадающий installed tarball, указанное устройство и семь свежих XML-результатов.
Записывается artifacts/android-device.json; покрытие iOS/lifecycle не утверждается.
Instrumentation устанавливает fixture/test APK и использует синтетические ключи; не
запускайте её во время чужой QA-сессии. Остальные сценарии и требования к evidence —
в [совместимости](./docs/compatibility.ru.md).

## Документация и публикация

EN/RU-пары обновляются вместе, связанные документы входят в tarball. Сохраняйте сравнение
public declarations и точные artifact hashes. Эти checks не публикуют npm, не push-ят
remote/GitHub и не меняют private:false. Source URL podspec — только будущий адрес релиза;
пока используйте локальные архивы.
