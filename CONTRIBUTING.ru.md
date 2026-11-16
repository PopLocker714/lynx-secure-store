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

Установите точный tarball в изолированный Sparkling fixture, затем его JS/CocoaPods
зависимости. После этого:

```sh
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz bun run check:consumer
```

Gate сравнивает каждый установленный байт пакета и собирает JS host, Android Debug/Release
и R8, unsigned iOS Debug/Release. Defaults: SparklingGo.xcworkspace, schemes
SparklingGoInHouse/SparklingGo, deployment 15.6. Для закреплённого профиля задайте
IOS_DEBUG_SCHEME, IOS_RELEASE_SCHEME, IOS_DEPLOYMENT_TARGET. Outputs остаются в Android
build fixture и ios/build-secure-store-consumer; receipt — artifacts/consumer-build.json,
статус compile-only. Device QA выполняется отдельно.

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
