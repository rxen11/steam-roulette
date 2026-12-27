//! Minimal PE64 Import Address Table (IAT) patcher for the current host process (`steamwebhelper.exe`).
//! Uses pure IAT pointer replacement — zero inline machine code detours, zero RWX allocations.

use std::ffi::{c_void, CStr};
use std::ptr;
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Memory::{VirtualProtect, PAGE_READWRITE};

#[repr(C)]
struct ImageImportDescriptor {
    original_first_thunk: u32,
    time_date_stamp: u32,
    forwarder_chain: u32,
    name: u32,
    first_thunk: u32,
}

/// Replaces one imported function slot in the main executable's IAT (`target_dll` -> `target_fn`).
/// Returns the original function address on success.
pub unsafe fn patch_main_exe_iat(
    target_dll: &str,
    target_fn: &str,
    replacement: *const c_void,
) -> Option<*const c_void> {
    let base = GetModuleHandleW(ptr::null()) as *const u8;
    if base.is_null() {
        return None;
    }

    // Validate DOS ("MZ") and PE ("PE\0\0") headers
    if *(base as *const u16) != 0x5A4D {
        return None;
    }
    let e_lfanew = *(base.add(0x3C) as *const u32) as usize;
    let nt = base.add(e_lfanew);
    if *(nt as *const u32) != 0x0000_4550 {
        return None;
    }

    // Optional header magic must be PE32+ (0x20B)
    let opt = nt.add(24);
    if *(opt as *const u16) != 0x020B {
        return None;
    }

    // DataDirectory[1] = Import Directory at opt + 112 + 8 = opt + 120
    let import_rva = *(opt.add(120) as *const u32) as usize;
    if import_rva == 0 {
        return None;
    }

    let mut desc = base.add(import_rva) as *const ImageImportDescriptor;
    while (*desc).name != 0 {
        let dll_name_ptr = base.add((*desc).name as usize) as *const i8;
        let dll_name = CStr::from_ptr(dll_name_ptr).to_string_lossy();
        if dll_name.eq_ignore_ascii_case(target_dll) {
            let orig_thunk_rva = if (*desc).original_first_thunk != 0 {
                (*desc).original_first_thunk
            } else {
                (*desc).first_thunk
            } as usize;
            let iat_rva = (*desc).first_thunk as usize;

            let mut ilt = base.add(orig_thunk_rva) as *const u64;
            let mut iat = base.add(iat_rva) as *mut *const c_void;

            while *ilt != 0 {
                let entry = *ilt;
                // Only match imports by name (MSB clear)
                if (entry & (1u64 << 63)) == 0 {
                    // IMAGE_IMPORT_BY_NAME: u16 Hint + NUL-terminated ASCII name
                    let name_ptr = base.add((entry as usize) + 2) as *const i8;
                    if let Ok(fn_name) = CStr::from_ptr(name_ptr).to_str() {
                        if fn_name == target_fn {
                            let mut old_prot: u32 = 0;
                            if VirtualProtect(
                                iat as *const c_void,
                                std::mem::size_of::<*const c_void>(),
                                PAGE_READWRITE,
                                &mut old_prot,
                            ) == 0
                            {
                                return None;
                            }
                            let original = *iat;
                            *iat = replacement;
                            let mut dummy: u32 = 0;
                            let _ = VirtualProtect(
                                iat as *const c_void,
                                std::mem::size_of::<*const c_void>(),
                                old_prot,
                                &mut dummy,
                            );
                            return Some(original);
                        }
                    }
                }
                ilt = ilt.add(1);
                iat = iat.add(1);
            }
        }
        desc = desc.add(1);
    }
    None
}
