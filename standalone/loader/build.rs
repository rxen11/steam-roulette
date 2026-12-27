use std::env;
use std::path::PathBuf;
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=resources/loader.rc");
    println!("cargo:rerun-if-changed=resources/userenv.def");
    println!("cargo:rerun-if-changed=../dist/steam-roulette-standalone.js");

    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let def_path = manifest_dir.join("resources").join("userenv.def");
    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR missing"));
    let target_env = env::var("CARGO_CFG_TARGET_ENV").unwrap_or_default();

    if target_env == "gnu" {
        println!("cargo:rustc-cdylib-link-arg={}", def_path.display());
        let obj_path = out_dir.join("loader_res.o");
        let status = Command::new("windres")
            .args(["-I", "resources", "resources/loader.rc", "-O", "coff", "-o"])
            .arg(&obj_path)
            .status();

        match status {
            Ok(s) if s.success() => println!("cargo:rustc-cdylib-link-arg={}", obj_path.display()),
            Ok(s) => panic!("windres failed with status {s}"),
            Err(e) => panic!("failed to invoke windres: {e}"),
        }
    } else if target_env == "msvc" {
        println!("cargo:rustc-cdylib-link-arg=/DEF:{}", def_path.display());
        let res_path = out_dir.join("loader_res.res");
        let status = Command::new("rc.exe")
            .args(["/nologo", "/fo"])
            .arg(&res_path)
            .arg("resources/loader.rc")
            .status();

        match status {
            Ok(s) if s.success() => println!("cargo:rustc-cdylib-link-arg={}", res_path.display()),
            Ok(s) => panic!("rc.exe failed with status {s}"),
            Err(e) => {
                println!("cargo:warning=rc.exe not found ({e}); building without embedded resource");
            }
        }
    }
}
