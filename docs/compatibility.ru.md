[English](./compatibility.md) · [Русский](./compatibility.ru.md)

# Совместимость и приёмка

Исходники публичны под MIT; публикация npm отключена (`private: true`), версия 0.0.0-development. Намерение поддержки отличается от
проверенных профилей: Sparkling — первый host, второго verified-профиля пока нет.
Изменение host/runtime требует закреплённого candidate fixture и регрессии на прежней
связке. CompileOnly SDK и TypeScript types не определяют поддержку runtime.

## Проверенная связка и минимальные ОС

| Уровень совместимости | Android | iOS |
|---|---|---|
| Объявленный минимум модуля | API 23 | iOS 12.0 |
| Минимум установки протестированного приложения | API 24 | iOS 15.6 |
| Release проверен на устройстве | Pixel 9 / Android 17 (R8) | iPhone 11 / iOS 18.4.1 |

1 декабря 2026 года пробник `6ac54fe` на Sparkling 2.1.0-rc.36 и Lynx 3.9.0
прошёл Secure Store 10/10 на обоих телефонах, включая ведущий U+FEFF, NUL,
параллельные операции и сохранность после перезапуска процесса. Проверены исходники
Secure Store `964478f`, SHA256 архива `6f9e2fa553e1f4858fcff030682707a94279327242d357b645645268b6c23645`.
На заявленных минимальных ОС проверки пока не проводились.

Приветствуются результаты с других устройств и версий ОС. В
[issue](https://github.com/PopLocker714/lynx-secure-store/issues) укажите модель,
версию ОС, версии пакета, хоста и runtime, тип сборки, шаги и результат.
Используйте тестовые значения.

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
`artifacts/package-evidence.json`. Зафиксированная consumer/device-приёмка приведена ниже.
Standalone Android: JDK 17 (целевая версия Java/Kotlin 11), Gradle 8.9, AGP 8.7.0, Kotlin 2.0.21, compile SDK 35,
min SDK 23, compileOnly Lynx 4.0.1. Standalone iOS: настоящий заголовок Lynx 3.9.0,
arm64 compile/static analysis, локальный Xcode 27.2, target 12.0. 18 ноября 2026 на `0ac0db7`
прошли все задачи CI, включая iOS (Xcode 27.2 на `xcode-27`). См. [результаты CI](https://github.com/PopLocker714/lynx-lab/blob/docs/package-standards/docs/evidence/local-ci-2026-11-18/results.json).
Для нового формата запроса обновляйте native и JavaScript вместе. Новый native принимает
прежний формат запроса, формат хранимых записей сохранён.
Успех standalone-компиляции не доказывает linking/autolink consumer и поведение устройства.
Результаты CI выше относятся к указанному коммиту.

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
restart и обновления поверх приложения. Для соответствующего профиля
проверяются переустановка, перезагрузка, доступ на заблокированном устройстве,
backup/restore и доставка callback после уничтожения LynxView.
Доступ к устройству и переустановка со сбросом данных согласуются с владельцем пробника.

Publish/release workflow не добавляется. Снятие private:true и изменение minimum support
требуют отдельного решения. При проверке обновлений host сохраняйте verified-профили;
фиксируйте candidate/blocked/unverified без необоснованного расширения ranges.

## Зафиксированная consumer-приёмка (2026-11-17)

Source `c350fce`, tarball `35c107ef060160b9559f5065734d790b9c46bdf0d292090c7b9014dc86877acd`: 65 package tests; direct Android instrumentation 7/7. Pixel 9 / Android 17 и iPhone 11 / iOS 18.4.1 Debug/Release прошли 10/10 JS/native сценариев, restart процесса и сохранность при Debug→Release, Android R8. Четыре сборки использовали архив `3f3aff3429d0aae225d2348e57f9d2743ea4f08a54ed2a4e16666977762fb7d2`; финальный архив меняет только CONTRIBUTING EN/RU, остальные 25 файлов идентичны. Профиль: Sparkling 2.1.0-rc.36 / Lynx 3.9.0 / ReactLynx 0.116.5. Evidence: probe `855fdde` / `8dffb04`, `docs/evidence/secure-store-2026-11-17/results.json`.

Release 10/10 и actual native source bindings также прошли на обоих устройствах с ReactLynx 0.125.0 / Rsbuild 2.1.10 и прежним native host (probe `616c66a`, evidence `51ae596`). Старый AGP UTP завершился до тестов; direct instrumentation прошла. Дополнительный Debug test APK на Release упал и не считается успешным.

## Зафиксированная consumer-приёмка (2026-12-03)

Архив `ed21e74acb6c14d694ccf4f04cd86fbb44672de68782f48bdcbee28cbceb690d`
из коммита `a79ae15` прошёл 10/10 в Release до и после переустановки
на Pixel 9 / Android 17 (R8) и iPhone 11 / iOS 18.4.1 (пробник `f18cbe8`).
На обоих устройствах прежняя запись читалась после перезапуска процесса.
После переустановки запись отсутствовала на Android и читалась на том же
iPhone с прежним идентификатором приложения. На iPhone запись читалась
после цикла блокировки и разблокирования, а также после перезагрузки и
первого разблокирования.

На Pixel 9 в Debug пробник `4b9e0d5` прошёл 8/8 инструментальных тестов.
В тесте уничтожения view готовый результат нативного чтения задержался до
возврата из `LynxView.destroy()`. Новый view получил контрольный ответ.
В течение секунды после контрольного ответа JavaScript уничтоженного view
не сообщил о доставке callback.

На симуляторе iPhone 18 Pro с iOS 27.0 пробник `2d52180` с тем же архивом
прошёл три повтора Debug XCTest. Готовый ответ передали после `clearForDestroy()`
и сигнала `LynxModule.destroy`. Новый view получил контрольный ответ. За секунду
наблюдения после этого уничтоженный view не сообщил о доставке callback.
Этот сценарий на физическом iPhone, чтение при блокировке, восстановление из
бэкапа и минимальные версии ОС ещё предстоит проверить.

Хеши выше относятся к историческим артефактам. Новым кандидатам нужна отдельная проверка исходников и архива. Публикация npm отключена; исходный репозиторий публичный под MIT.

Проверка привязки исходников рассчитана на зафиксированный профиль Sparkling 2.1.0-rc.36 / Lynx 3.9.0. Для проверки нового host сверяйте разрешённые версии в его отдельной фикстуре.
