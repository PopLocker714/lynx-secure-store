[English](./implementation.md) · [Русский](./implementation.ru.md)

# Реализация и интеграция

Сохранён плоский layout: TypeScript API → callback bridge → платформенное хранилище.
JS владеет проверкой аргументов/ответа и Promise errors; native — ключами, crypto и
диском/Keychain. Login/refresh/logout orchestration остаётся в приложении.

Android владеет одной последовательной ThreadPoolExecutor на процесс, общей для Lynx views.
Простаивающие потоки завершаются через 30 секунд. Lambdas в очереди удерживают module/store
и callback до завершения; SecureStore хранит applicationContext, не Activity. Доставка
callback вынесена из catch операции, чтобы отказ callback не вызвал повторный callback.
iOS использует последовательную dispatch queue; блоки удерживают аргументы/callbacks до
завершения. UI-операций нет. Уничтоженный bridge может отбросить результат.
Пробник Android Debug подтвердил, что задержанный ответ нативного чтения
не доставился уничтоженному view, а новый view получил ответ. Сценарий iOS
ещё предстоит проверить. API не добавляет таймаут или отмену.

Android использует отдельный неэкспортируемый AES-256-GCM Keystore-ключ для записи и новый
12-байтный nonce для каждой записи. AAD связывает ciphertext с именем ключа и namespace
формата. Хешированные имена файлов находятся в noBackupFilesDir. Хеш не скрывает угадываемые
имена ключей. Запись синхронизирует временный ciphertext, затем атомарно переименовывает
в том же каталоге. Чтение, неудачная запись и потеря ключа не запускают автоматический reset.
Удаление убирает ciphertext, затем ключ; только ENOENT означает отсутствие. Расшифрованные
byte arrays обнуляются, строки — без гарантии. Multi-process доступ не поддерживается.

iOS использует generic-password items в service/bundle ID и account. Синхронизация выключена;
accessibility — AfterFirstUnlockThisDeviceOnly. Существующие записи изменяются через
SecItemUpdate, без delete-before-write. Keychain может пережить reinstall; first-run/sign-out
политику определяет приложение. Удаление Android-приложения удаляет его данные. Нет биометрии,
настройки access-group/accessibility и миграции чужих зашифрованных форматов.

Запись проходит Lynx/JNI в JSON-конверте `{ value }`, защищающем raw NUL от усечения.
Native-ответ — JSON-строка `{ status: 'ok', value: null|string }` либо
`{ status: 'error', code }`; строковые значения percent-encoded. JS отклоняет повреждённые
JSON/status/code/encoding и non-null mutation acknowledgements. Кодирование меняет только
транспорт; хранятся исходные строки. Текст ошибки не содержит native causes.

Autolink использует lynx.lib.json. Android объявляет kapt и Java 11; версии Gradle/Lynx
остаются ответственностью host. iOS требует ARC и маркер LynxNativeModule непосредственно
перед @interface. Если autolink недоступен, зарегистрируйте модуль вручную:

```kotlin
LynxEnv.inst().registerModule("LynxSecureStoreModule", LynxSecureStoreModule::class.java)
```

```objc
[config registerModule:LynxSecureStoreModule.class];
```

Исходное исследование сравнивало Expo SecureStore / react-native-keychain и опубликованные
Lynx-пакеты. Сохранены небольшой async API и платформенные примитивы, без Expo/RN bridges,
разрушительного автоматического recovery и delete-before-write. Снимки референсов проверены
в Lynx Lab 2026-11-09; миграция не копирует upstream-код и сохраняет решения хранения.
Платформенные источники:
[Android Keystore](https://developer.android.com/privacy-and-security/keystore),
[Keychain Services](https://developer.apple.com/documentation/security/keychain-services).
