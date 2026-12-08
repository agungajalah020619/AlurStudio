#[cfg(windows)]
fn main() {
    use std::path::{Path, PathBuf};

    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=assets/app.ico");

    if std::env::var("CARGO_CFG_WINDOWS").is_err() {
        return;
    }

    let ico = Path::new("assets/app.ico");
    if !ico.exists() {
        println!("cargo:warning=assets/app.ico tidak ditemukan — exe dibangun tanpa ikon tertanam");
        return;
    }

    let mut toolkit_dir: Option<PathBuf> = None;
    if let Ok(home) = std::env::var("USERPROFILE") {
        let mingw_bin = Path::new(&home).join(".zr-tools").join("mingw64").join("bin");
        if mingw_bin.join("windres.exe").exists() {
            toolkit_dir = Some(mingw_bin);
        }
    }

    if let Some(ref bin_dir) = toolkit_dir {
        let cur_path = std::env::var("PATH").unwrap_or_default();
        // SAFETY: build script runs single-threaded before spawning compiler tools.
        unsafe {
            std::env::set_var("PATH", format!("{};{}", bin_dir.display(), cur_path));
            std::env::set_var("WINDRES", bin_dir.join("windres.exe"));
        }
    }

    let ico_str = ico.to_string_lossy().replace('\\', "/");
    let mut res = winresource::WindowsResource::new();
    res.set_icon(&ico_str);
    res.set("FileDescription", "CapCut Desktop");
    res.set("ProductName", "CapCut Desktop");
    res.set("OriginalFilename", "capcut-desktop.exe");
    if let Some(ref bin_dir) = toolkit_dir {
        res.set_toolkit_path(&bin_dir.to_string_lossy());
    }

    if let Err(err) = res.compile() {
        println!("cargo:warning=winresource gagal ({err}) — mencoba windres manual");
        embed_with_windres(&ico_str, toolkit_dir.as_deref());
    }
}

#[cfg(windows)]
fn embed_with_windres(ico_path: &str, toolkit: Option<&std::path::Path>) {
    use std::path::PathBuf;

    let windres = toolkit
        .map(|p| p.join("windres.exe"))
        .filter(|p| p.exists())
        .or_else(|| std::env::var_os("WINDRES").map(PathBuf::from))
        .unwrap_or_else(|| PathBuf::from("windres.exe"));

    let Ok(out_dir) = std::env::var("OUT_DIR") else {
        return;
    };
    let out = PathBuf::from(out_dir);
    let rc_path = out.join("capcut-icon.rc");
    let obj_path = out.join("capcut-icon.o");

    let rc_content = format!(
        concat!(
            "1 ICON \"{icon}\"\n",
            "1 VERSIONINFO\n",
            "FILEVERSION 0,2,0,0\n",
            "PRODUCTVERSION 0,2,0,0\n",
            "BEGIN\n",
            "  BLOCK \"StringFileInfo\"\n",
            "  BEGIN\n",
            "    BLOCK \"040904B0\"\n",
            "    BEGIN\n",
            "      VALUE \"FileDescription\", \"CapCut Desktop\"\n",
            "      VALUE \"ProductName\", \"CapCut Desktop\"\n",
            "      VALUE \"OriginalFilename\", \"capcut-desktop.exe\"\n",
            "      VALUE \"FileVersion\", \"0.2.0\"\n",
            "      VALUE \"ProductVersion\", \"0.2.0\"\n",
            "    END\n",
            "  END\n",
            "  BLOCK \"VarFileInfo\"\n",
            "  BEGIN\n",
            "    VALUE \"Translation\", 0x409, 1200\n",
            "  END\n",
            "END\n",
        ),
        icon = ico_path
    );

    if std::fs::write(&rc_path, rc_content).is_err() {
        return;
    }

    let status = std::process::Command::new(&windres)
        .args(["-O", "coff", "-o"])
        .arg(&obj_path)
        .arg(&rc_path)
        .status();

    if matches!(status, Ok(s) if s.success()) {
        println!("cargo:rustc-link-arg-bins={}", obj_path.display());
    }
}

#[cfg(not(windows))]
fn main() {}
