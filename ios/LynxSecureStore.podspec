require "json"
package = JSON.parse(File.read(File.join(__dir__, "..", "package.json")))

Pod::Spec.new do |s|
  s.name = "LynxSecureStore"
  s.version = package["version"] == "0.0.0-development" ? "0.0.1" : package["version"]
  s.summary = package["description"]
  s.homepage = "https://github.com/PopLocker714/lynx-secure-store"
  s.license = { :type => "MIT", :file => "../LICENSE" }
  s.author = "PopLocker714"
  s.platforms = { :ios => "12.0" }
  # Local-development pod from the public repository; no release tag exists yet.
  s.source = { :git => "https://github.com/PopLocker714/lynx-secure-store.git", :tag => "v#{s.version}" }
  s.source_files = "src/**/*.{h,m}"
  s.frameworks = "Security"
  s.requires_arc = true
  # The host selects its Lynx version, as in the other @lynx-lab packages.
  s.dependency "Lynx"
end
