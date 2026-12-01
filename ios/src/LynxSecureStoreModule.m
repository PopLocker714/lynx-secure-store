#import "LynxSecureStoreModule.h"
#import <Security/Security.h>

static dispatch_queue_t StoreQueue(void) {
    static dispatch_queue_t queue;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        queue = dispatch_queue_create("dev.lynxlab.securestore", DISPATCH_QUEUE_SERIAL);
    });
    return queue;
}

static NSString *Response(NSString *code, NSString *value) {
    // Escape response values before JSON serialization: the supported Lynx JS
    // runtime can truncate a JSON-decoded string containing NUL.
    NSString *encodedValue = [value
        stringByAddingPercentEncodingWithAllowedCharacters:
            [NSCharacterSet
                characterSetWithCharactersInString:
                    @"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()"]];
    if (value && !encodedValue)
        code = @"storage_error";
    NSDictionary *payload = code ? @{@"status" : @"error", @"code" : code}
                                 : @{@"status" : @"ok", @"value" : encodedValue ?: NSNull.null};
    NSData *data = [NSJSONSerialization dataWithJSONObject:payload options:0 error:nil];
    return data ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]
                : @"{\"status\":\"error\",\"code\":\"storage_error\"}";
}

static NSString *ErrorCode(OSStatus status) {
    if (status == errSecInteractionNotAllowed)
        return @"locked";
    if (status == errSecNotAvailable)
        return @"unavailable";
    if (status == errSecDecode)
        return @"corrupt_data";
    return @"storage_error";
}

static BOOL ValidKey(NSString *key) {
    if (![key isKindOfClass:NSString.class] || key.length == 0 || key.length > 256)
        return NO;
    NSCharacterSet *allowed =
        [NSCharacterSet characterSetWithCharactersInString:
                            @"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-"];
    return [key rangeOfCharacterFromSet:allowed.invertedSet].location == NSNotFound;
}

static NSString *DecodeStoredValue(NSData *data) {
    // UTF-8 decoding skips a leading BOM. Place it inside the string before decoding.
    NSMutableData *framed = [NSMutableData dataWithBytes:"!" length:1];
    [framed appendData:data];
    return [[[NSString alloc] initWithData:framed
                                  encoding:NSUTF8StringEncoding] substringFromIndex:1];
}

static NSString *DecodeWriteValue(id payload) {
    if (![payload isKindOfClass:NSDictionary.class])
        return nil;
    id framed = payload[@"framedValue"];
    if (framed)
        return [framed isKindOfClass:NSString.class] && [framed hasPrefix:@"!"]
                   ? [framed substringFromIndex:1]
                   : nil;
    // Older JavaScript bundles still send the original envelope.
    id value = payload[@"value"];
    return [value isKindOfClass:NSString.class] ? value : nil;
}

static NSMutableDictionary *Query(NSString *key) {
    NSString *bundle = NSBundle.mainBundle.bundleIdentifier;
    if (!bundle.length)
        return nil;
    return [@{
        (__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword,
        (__bridge id)
        kSecAttrService : [bundle stringByAppendingString:@".lynx-lab.secure-store.v1"],
        (__bridge id)kSecAttrAccount : key,
        (__bridge id)kSecAttrSynchronizable : @NO
    } mutableCopy];
}

@implementation LynxSecureStoreModule

+ (NSString *)name {
    return @"LynxSecureStoreModule";
}
+ (NSDictionary<NSString *, NSString *> *)methodLookup {
    return @{
        @"getItem" : NSStringFromSelector(@selector(getItem:callback:)),
        @"setItem" : NSStringFromSelector(@selector(setItem:value:callback:)),
        @"deleteItem" : NSStringFromSelector(@selector(deleteItem:callback:))
    };
}

- (instancetype)initWithParam:(id)param {
    return [self init];
}

- (void)getItem:(NSString *)key callback:(LynxCallbackBlock)callback {
    dispatch_async(StoreQueue(), ^{
        if (!ValidKey(key)) {
            callback(Response(@"invalid_argument", nil));
            return;
        }
        NSMutableDictionary *query = Query(key);
        if (!query) {
            callback(Response(@"unavailable", nil));
            return;
        }
        query[(__bridge id)kSecReturnData] = @YES;
        query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
        CFTypeRef result = NULL;
        OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
        id data = CFBridgingRelease(result);
        if (status == errSecItemNotFound) {
            callback(Response(nil, nil));
            return;
        }
        if (status != errSecSuccess) {
            callback(Response(ErrorCode(status), nil));
            return;
        }
        if (![data isKindOfClass:NSData.class]) {
            callback(Response(@"corrupt_data", nil));
            return;
        }
        NSString *value = DecodeStoredValue(data);
        callback(Response(value ? nil : @"corrupt_data", value));
    });
}

- (void)setItem:(NSString *)key value:(NSString *)valueJson callback:(LynxCallbackBlock)callback {
    dispatch_async(StoreQueue(), ^{
        if (!ValidKey(key) || ![valueJson isKindOfClass:NSString.class]) {
            callback(Response(@"invalid_argument", nil));
            return;
        }
        NSData *jsonData = [valueJson dataUsingEncoding:NSUTF8StringEncoding];
        id payload =
            jsonData ? [NSJSONSerialization JSONObjectWithData:jsonData options:0 error:nil] : nil;
        NSString *value = DecodeWriteValue(payload);
        if (!value) {
            callback(Response(@"invalid_argument", nil));
            return;
        }
        NSData *data = [value dataUsingEncoding:NSUTF8StringEncoding allowLossyConversion:NO];
        if (!data || data.length > 16 * 1024) {
            callback(Response(@"invalid_argument", nil));
            return;
        }
        NSMutableDictionary *query = Query(key);
        if (!query) {
            callback(Response(@"unavailable", nil));
            return;
        }
        NSDictionary *attributes = @{
            (__bridge id)kSecValueData : data,
            (__bridge id)
            kSecAttrAccessible : (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        };
        // Update in place: failure must not delete the previous credential.
        OSStatus status =
            SecItemUpdate((__bridge CFDictionaryRef)query, (__bridge CFDictionaryRef)attributes);
        if (status == errSecItemNotFound) {
            NSMutableDictionary *item = [query mutableCopy];
            [item addEntriesFromDictionary:attributes];
            status = SecItemAdd((__bridge CFDictionaryRef)item, NULL);
            if (status == errSecDuplicateItem) {
                status = SecItemUpdate((__bridge CFDictionaryRef)query,
                                       (__bridge CFDictionaryRef)attributes);
            }
        }
        callback(Response(status == errSecSuccess ? nil : ErrorCode(status), nil));
    });
}

- (void)deleteItem:(NSString *)key callback:(LynxCallbackBlock)callback {
    dispatch_async(StoreQueue(), ^{
        if (!ValidKey(key)) {
            callback(Response(@"invalid_argument", nil));
            return;
        }
        NSMutableDictionary *query = Query(key);
        if (!query) {
            callback(Response(@"unavailable", nil));
            return;
        }
        OSStatus status = SecItemDelete((__bridge CFDictionaryRef)query);
        callback(Response(
            status == errSecSuccess || status == errSecItemNotFound ? nil : ErrorCode(status),
            nil));
    });
}
@end
