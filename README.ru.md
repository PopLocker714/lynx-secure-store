[English](./README.md) · [Русский](./README.ru.md)

# @lynx-lab/secure-store

Open-source пакет под MIT, ещё не опубликован в npm: асинхронное хранилище токенов Lynx через iOS Keychain
и Android Keystore / AES-256-GCM. Без React Native, Expo и стороннего JS runtime.

## Поддержка платформ и возможностей

| Возможность | Android | iOS |
|---|---|---|
| Async чтение / запись / удаление | Реализовано | Реализовано |
| Пустые строки, Unicode и NUL; до 16 КиБ UTF-8 | Реализовано | Реализовано |
| Последовательные операции между Lynx views одного процесса | Реализовано | Реализовано |
| Политика хранения | Отдельный Keystore-ключ записи; ciphertext в noBackupFilesDir | Keychain AfterFirstUnlockThisDeviceOnly; без синхронизации |
| Биометрия, глобальная очистка, web fallback, multi-process | Не предоставляется | Не предоставляется |

Runtime стандарта v1 прошёл consumer Debug/Release на физических Android и iOS,
включая Android R8. В Release проверены перезапуск процесса и переустановка на
обеих платформах. На iOS запись читалась после перезагрузки и первого
разблокирования. В Android Debug проверен поздний ответ после `LynxView.destroy()`.
Открыты чтение на заблокированном iPhone, backup/restore и поздний callback
после уничтожения view на iOS. Публикация npm пока отключена через `private: true`.
Точные архивы и границы — в [совместимости](./docs/compatibility.ru.md).

## Требования

Native-операции вызываются из фонового потока Lynx (BTS), например effect или handler.
Код уровня модуля ReactLynx выполняется также на главном потоке. Импорт не вызывает native.
Sparkling — первый host; другим host нужны собственные проверки интеграции.

Объявленные минимумы пакета — Android API 23 и iOS 12.0. Хост может требовать более
новые версии. На минимальных версиях ОС пакет пока не проверен.
См. [проверенные связки](./docs/compatibility.ru.md#проверенная-связка-и-минимальные-ос).

## Локальная установка

[Исходный репозиторий](https://github.com/PopLocker714/lynx-secure-store) публичный.
Релиза в npm пока нет. Соберите и проверьте локальный tarball:

```sh
bun install --frozen-lockfile
bun run check
# В consumer используйте точный путь архива из check:package:
bun add /absolute/path/to/secure-store-<sha256>.tgz
```

В каталоге iOS consumer выполните `bundle exec pod install`. Android использует Lynx
Autolink. JS и native должны происходить из одного архива. Permission, описание Face ID
и замена backup-manifest не нужны. Ручная регистрация и bridge описаны в
[реализации](./docs/implementation.ru.md).

## Использование

```ts
import { getItemAsync, setItemAsync, deleteItemAsync } from '@lynx-lab/secure-store'

// Вызывайте из BTS handler/effect, не на уровне модуля ReactLynx.
export async function saveToken(token: string) {
    await setItemAsync('refresh_token', token)
    return getItemAsync('refresh_token')
}

export async function clearLocalToken() {
    await deleteItemAsync('refresh_token')
}
```

## API и ошибки

| Экспорт | Контракт |
|---|---|
| `getItemAsync(key): Promise<string \| null>` | `null` только при отсутствии; storage failures отклоняют promise |
| `setItemAsync(key, value): Promise<void>` | Завершается после native acknowledgement; неудачная перезапись не удаляет прежнюю запись намеренно |
| `deleteItemAsync(key): Promise<void>` | Идемпотентное локальное удаление; не отзывает серверную сессию |
| `MAX_VALUE_BYTES` | 16 384 байта UTF-8 до транспортного кодирования |
| `SecureStoreError` / `SecureStoreErrorCode` | Стабильные очищенные ошибки без ключа/значения/raw native cause |

Ключи: 1–256 ASCII букв, цифр, `.`, `_`, `-`. Значения — корректные строки, включая
пустые. Объекты сериализуйте самостоятельно. Lone surrogates и слишком большие значения
отклоняются до native. Первый callback определяет результат promise; timeout и cancellation
API нет. Mutations требуют native acknowledgement со значением null.

Коды: `invalid_argument`, `unavailable`, `locked`, `key_unavailable`, `corrupt_data`,
`storage_error`, `protocol_error`. Не считайте любой отказ logout или отсутствием токена.
Повреждённые записи автоматически не стираются. Явное удаление повреждённой Android-записи
удаляет и её Keystore-ключ; обработайте ошибку удаления до повторного входа.

## Ограничения хранения

iOS-записи могут пережить переустановку. AfterFirstUnlock разрешает доступ после первой
разблокировки после reboot, включая последующие блокировки; это не биометрический гейт.
ThisDeviceOnly запрещает миграцию на другое устройство, не все возможные backup-копии.
Приложение определяет sign-out/reinstall и отзыв серверной сессии. Hardware-backed ключи
и обнуление JS/Java-строк не гарантируются. Вредоносный JS в приложении и скомпрометированный
процесс/устройство находятся вне этой защиты данных на диске. См. [реализацию](./docs/implementation.ru.md).

[Участие и проверки](./CONTRIBUTING.ru.md) · [Совместимость](./docs/compatibility.ru.md) · [MIT](./LICENSE)
