[English](./compatibility.md) · [Русский](./compatibility.ru.md)

# Совместимость и приёмка

Пакет остаётся private с версией 0.0.0-development. Намерение поддержки отличается от
проверенных профилей: Sparkling — первый host, второго verified-профиля пока нет.
Изменение host/runtime требует закреплённого candidate fixture и регрессии на прежней
связке. CompileOnly SDK и TypeScript types не определяют поддержку runtime.

## Историческое evidence

Lynx Lab `b7afc39`, evidence `android-2026-11-16/results.json` и
`ios-2026-11-16/results.json`, фиксирует source `6ea2ae6` и probe `3d9bd65`:

| Профиль | Evidence |
|---|---|
| Pixel 9 / Android 17, Lynx 3.9.0, Sparkling 2.1.0-rc.36, ReactLynx 0.116.5 | Debug и Release R8; семь native storage tests; по 10/10 JS/native сценариев; сохранность после restart и Debug→Release |
| iPhone 11 / iOS 18.4.1, Lynx 3.9.0, Sparkling 2.1.0-rc.36, Xcode 27.2 | Debug и Release; по 10/10 JS/native сценариев; restart и обновление Debug→Release поверх приложения |

Исторический Android APK SHA256:
`1fd1b832c33ec99a0cfbda84a098c551b056b81e8cf9f3fdc8ed73507d2d5c2c`.
Исторический iOS Podfile.lock SHA256:
`debe7271bdda7d048c316f0bb46b0729bb620c411de9125bce4a20048d04929c`.
В этих записях нет hash tarball пакета. Это исторические результаты, не приёмка
точного артефакта данной миграции.

## Текущий кандидат

Стандарт v1 начинается с `996ce72` (runtime-код как у `6ea2ae6`, позже изменён README).
`check:package` записывает source commit, dirty flag, SHA256 и путь tarball в
`artifacts/package-evidence.json`. Новая consumer/device-приёмка ожидается.
Standalone Android: JDK 17, Gradle 8.9, AGP 8.7.0, Kotlin 2.0.21, compile SDK 35,
min SDK 23, compileOnly Lynx 4.0.1. Standalone iOS: настоящий заголовок Lynx 3.9.0,
arm64 compile/static analysis, локальный Xcode 27.2, target 12.0; CI выбирает Xcode 16.4.
Успех standalone-компиляции не доказывает linking/autolink consumer и поведение устройства.
Выполнение GitHub workflow отдельно от локальных checks и здесь не утверждается.

Историческому iOS host требовался deployment target 15.6 с Xcode 27.2 и старыми Pods.
Ни override, ни iOS 18.4.1 не проверяют заявленный минимум iOS 12. Устройства Android
API 23 также не проверены. Старый Android host предупреждал о 16-КиБ выравнивании native
libraries; эти проверки не подтверждают production-готовность всего host.

## Обязательная приёмка

Установите точный tarball, сохраните host lock/toolchain и запишите source commit,
package hash, host commit/lock hashes, native runtime/ReactLynx, ОС/устройство,
SDK/minimums, Gradle/AGP/Kotlin/JDK, Xcode/CocoaPods и датированные результаты. Нужны
Debug/Release обеих платформ и Android R8. `check:consumer` сверяет установленный пакет
и собирает host; receipt имеет статус compile-only. `check:android:device` запускает
существующие семь native-тестов probe без его редактирования и проверяет семь свежих
результатов. UI-сценарии JS/native выполняются отдельно.

Проверяются Unicode/NUL, лимиты, отсутствие записи, CRUD, failed overwrite, corruption,
потеря Keystore-ключа, порядок между экземплярами модуля, autolink/R8, сохранность после
restart и обновления поверх приложения. Locked-device/reboot, reinstall/backup/restore
и callback после уничтожения LynxView остаются открыты. Это пробелы приёмки, не stable-
гарантии. Доступ к устройству и разрушительные reinstall/reset согласуются с владельцем fixture.

Publish/release workflow не добавляется. Снятие private:true и изменение minimum support
требуют отдельного решения. При проверке обновлений host сохраняйте verified-профили;
фиксируйте candidate/blocked/unverified без необоснованного расширения ranges.
