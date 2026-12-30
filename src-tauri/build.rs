fn main() {
    // Android 15+ / Google Play 要求 64 位原生库按 16 KB 页对齐。
    // NDK r28 之前默认 4 KB；显式指定后任意 NDK 版本都满足。
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        println!("cargo:rustc-link-arg=-Wl,-z,max-page-size=16384");
    }
    tauri_build::build()
}
