use std::env;
use std::path::PathBuf;
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=resources/app.manifest");
    println!("cargo:rerun-if-changed=resources/app.ico");
    println!("cargo:rerun-if-changed=resources/installer.rc");
    println!("cargo:rerun-if-changed=../standalone/loader/target/release/userenv.dll");

    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR missing"));
    let target_env = env::var("CARGO_CFG_TARGET_ENV").unwrap_or_default();

    if target_env == "gnu" {
        let obj_path = out_dir.join("installer_res.o");
        let status = Command::new("windres")
            .args([
                "-I",
                "resources",
                "resources/installer.rc",
                "-O",
                "coff",
                "-o",
            ])
            .arg(&obj_path)
            .status();

        match status {
            Ok(s) if s.success() => {
                println!("cargo:rustc-link-arg={}", obj_path.display());
            }
            Ok(s) => panic!("windres failed with status {s}"),
            Err(e) => panic!("failed to invoke windres: {e}"),
        }
    } else if target_env == "msvc" {
        let res_path = out_dir.join("installer_res.res");
        let status = Command::new("rc.exe")
            .args(["/nologo", "/fo"])
            .arg(&res_path)
            .arg("resources/installer.rc")
            .status();

        match status {
            Ok(s) if s.success() => {
                println!("cargo:rustc-link-arg={}", res_path.display());
            }
            Ok(s) => panic!("rc.exe failed with status {s}"),
            Err(e) => {
                println!("cargo:warning=rc.exe not found ({e}); building without embedded resource");
            }
        }
    }
}
