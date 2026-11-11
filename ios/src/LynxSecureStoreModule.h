#import <Foundation/Foundation.h>
#import <Lynx/LynxModule.h>

// Sparkling's 3.x SDK lacks the marker; the autolink scanner still needs it.
#ifndef LynxNativeModule
#define LynxNativeModule(module_name) class LynxNativeModuleMarker;
#endif

NS_ASSUME_NONNULL_BEGIN
@LynxNativeModule("LynxSecureStoreModule")
@interface LynxSecureStoreModule : NSObject <LynxModule>
@end
NS_ASSUME_NONNULL_END
