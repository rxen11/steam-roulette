//! Verified Valve Steam CEF 126.0.6478.183 C API subset and ref-counted `cef_load_handler_t` proxy.
//! All struct sizes, offsets, and CEF major version (`cef_version_info(0) == 126`) are verified
//! at runtime before dereferencing so future Steam Chromium upgrades degrade safely instead of crashing.

use std::ffi::{c_int, c_void};
use std::ptr;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};
use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

use crate::log_line;

const EMBEDDED_JS: &str = include_str!("../../dist/steam-roulette-standalone.js");

pub const EXPECTED_CEF_MAJOR: i32 = 126;
pub const EXPECTED_CEF_CLIENT_SIZE: usize = 40 + 21 * 8; // 208 bytes (Valve Steam CEF 126: 19 upstream + 2 trailing Valve handlers)
pub const EXPECTED_CEF_LOAD_HANDLER_SIZE: usize = 40 + 4 * 8; // 72 bytes
pub const MIN_CEF_FRAME_SIZE: usize = 0xC8; // 200 bytes (covers up through get_url at 0xC0; Valve CEF 126 is 0x128 = 296 bytes)
pub const MAX_CEF_FRAME_SIZE: usize = 0x200; // sanity upper bound

#[repr(C)]
pub struct CefBaseRefCounted {
    pub size: usize,
    pub add_ref: Option<unsafe extern "system" fn(*mut c_void)>,
    pub release: Option<unsafe extern "system" fn(*mut c_void) -> c_int>,
    pub has_one_ref: Option<unsafe extern "system" fn(*mut c_void) -> c_int>,
    pub has_at_least_one_ref: Option<unsafe extern "system" fn(*mut c_void) -> c_int>,
}

#[repr(C)]
pub struct CefStringUtf8 {
    pub str_ptr: *mut u8,
    pub length: usize,
    pub dtor: Option<unsafe extern "system" fn(*mut u8)>,
}

#[repr(C)]
pub struct CefClient {
    pub base: CefBaseRefCounted,
    pub _pad_1_to_14: [usize; 14],
    pub get_load_handler:
        Option<unsafe extern "system" fn(*mut CefClient) -> *mut CefLoadHandler>,
    pub _pad_16_to_21: [usize; 6],
}

#[repr(C)]
pub struct CefLoadHandler {
    pub base: CefBaseRefCounted,
    pub on_loading_state_change: Option<
        unsafe extern "system" fn(*mut CefLoadHandler, *mut c_void, c_int, c_int, c_int),
    >,
    pub on_load_start: Option<
        unsafe extern "system" fn(*mut CefLoadHandler, *mut c_void, *mut CefFrame, c_int),
    >,
    pub on_load_end: Option<
        unsafe extern "system" fn(*mut CefLoadHandler, *mut c_void, *mut CefFrame, c_int),
    >,
    pub on_load_error: Option<
        unsafe extern "system" fn(
            *mut CefLoadHandler,
            *mut c_void,
            *mut CefFrame,
            c_int,
            *const CefStringUtf8,
            *const CefStringUtf8,
        ),
    >,
}

#[repr(C)]
pub struct CefFrame {
    pub base: CefBaseRefCounted,
    // 13 methods before execute_java_script: is_valid..load_url (0x28..0x88)
    pub _pad_0_to_12: [usize; 13],
    pub execute_java_script: Option<
        unsafe extern "system" fn(
            *mut CefFrame,
            *const CefStringUtf8,
            *const CefStringUtf8,
            c_int,
        ),
    >,
    pub is_main: Option<unsafe extern "system" fn(*mut CefFrame) -> c_int>,
    // 4 methods between is_main (0x98) and get_url (0xC0): is_focused, get_name, get_identifier, get_parent
    pub _pad_15_to_18: [usize; 4],
    pub get_url: Option<unsafe extern "system" fn(*mut CefFrame) -> *mut CefStringUtf8>,
}

pub type CreateBrowserFn = unsafe extern "system" fn(
    *const c_void,
    *mut CefClient,
    *const CefStringUtf8,
    *const c_void,
    *mut c_void,
    *mut c_void,
) -> c_int;

type UserfreeUtf8FreeFn = unsafe extern "system" fn(*mut CefStringUtf8);
type CefVersionInfoFn = unsafe extern "system" fn(c_int) -> c_int;

static ORIG_CREATE_BROWSER: AtomicUsize = AtomicUsize::new(0);
static FREE_USERFREE_UTF8: AtomicUsize = AtomicUsize::new(0);
static CEF_MAJOR_CACHE: AtomicI32 = AtomicI32::new(-1);
static ABI_MISMATCH_LOGGED: AtomicBool = AtomicBool::new(false);
static INJECTED_ONCE: AtomicBool = AtomicBool::new(false);
static CLIENT_HANDLERS: OnceLock<Mutex<Vec<(usize, usize)>>> = OnceLock::new();

unsafe fn check_cef_major_version() -> bool {
    let cached = CEF_MAJOR_CACHE.load(Ordering::Acquire);
    if cached >= 0 {
        return cached == EXPECTED_CEF_MAJOR;
    }
    let hmod = GetModuleHandleA(b"libcef.dll\0".as_ptr());
    if hmod.is_null() {
        return false;
    }
    let Some(proc_ptr) = GetProcAddress(hmod, b"cef_version_info\0".as_ptr()) else {
        return false;
    };
    let version_fn: CefVersionInfoFn = std::mem::transmute(proc_ptr);
    let major = version_fn(0);
    CEF_MAJOR_CACHE.store(major, Ordering::Release);
    if major != EXPECTED_CEF_MAJOR {
        if !ABI_MISMATCH_LOGGED.swap(true, Ordering::AcqRel) {
            log_line(&format!(
                "Unsupported CEF major version (got {major}, expected {EXPECTED_CEF_MAJOR}); standing by safely."
            ));
        }
        return false;
    }
    log_line(&format!("Verified Steam libcef.dll major version: {major}"));
    true
}

fn client_handlers() -> &'static Mutex<Vec<(usize, usize)>> {
    CLIENT_HANDLERS.get_or_init(|| Mutex::new(Vec::new()))
}

fn record_client_handler(client_ptr: usize, orig_fn: usize) {
    if let Ok(mut list) = client_handlers().lock() {
        if let Some(entry) = list.iter_mut().find(|(ptr, _)| *ptr == client_ptr) {
            entry.1 = orig_fn;
        } else {
            if list.len() >= 256 {
                list.remove(0);
            }
            list.push((client_ptr, orig_fn));
        }
    }
}

fn lookup_client_handler(client_ptr: usize) -> usize {
    if let Ok(list) = client_handlers().lock() {
        if let Some((_, orig_fn)) = list.iter().rev().find(|(ptr, _)| *ptr == client_ptr) {
            return *orig_fn;
        }
    }
    0
}

pub fn set_original_create_browser(addr: *const c_void) {
    ORIG_CREATE_BROWSER.store(addr as usize, Ordering::Release);
}

unsafe fn cef_add_ref(obj: *mut c_void) {
    if obj.is_null() {
        return;
    }
    let base = &*(obj as *const CefBaseRefCounted);
    if let Some(f) = base.add_ref {
        f(obj);
    }
}

unsafe fn cef_release(obj: *mut c_void) {
    if obj.is_null() {
        return;
    }
    let base = &*(obj as *const CefBaseRefCounted);
    if let Some(f) = base.release {
        let _ = f(obj);
    }
}

unsafe fn free_cef_userfree_utf8(ptr_str: *mut CefStringUtf8) {
    if ptr_str.is_null() {
        return;
    }
    let mut fn_addr = FREE_USERFREE_UTF8.load(Ordering::Acquire);
    if fn_addr == 0 {
        let hmod = GetModuleHandleA(b"libcef.dll\0".as_ptr());
        if !hmod.is_null() {
            if let Some(p) = GetProcAddress(hmod, b"cef_string_userfree_utf8_free\0".as_ptr()) {
                fn_addr = p as usize;
                FREE_USERFREE_UTF8.store(fn_addr, Ordering::Release);
            }
        }
    }
    if fn_addr != 0 {
        let f: UserfreeUtf8FreeFn = std::mem::transmute(fn_addr);
        f(ptr_str);
    }
}

unsafe fn read_cef_string_utf8(s: *const CefStringUtf8) -> Option<String> {
    if s.is_null() {
        return None;
    }
    let ptr_u8 = (*s).str_ptr;
    let len = (*s).length;
    if ptr_u8.is_null() || len == 0 || len > 16384 {
        return Some(String::new());
    }
    let slice = std::slice::from_raw_parts(ptr_u8, len);
    Some(String::from_utf8_lossy(slice).into_owned())
}

#[repr(C)]
struct ProxyLoadHandler {
    vtable: CefLoadHandler,
    inner: *mut CefLoadHandler,
    ref_count: AtomicI32,
}

unsafe extern "system" fn proxy_add_ref(self_ptr: *mut c_void) {
    if self_ptr.is_null() {
        return;
    }
    let this = &*(self_ptr as *const ProxyLoadHandler);
    this.ref_count.fetch_add(1, Ordering::Relaxed);
}

unsafe extern "system" fn proxy_release(self_ptr: *mut c_void) -> c_int {
    if self_ptr.is_null() {
        return 0;
    }
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if this.ref_count.fetch_sub(1, Ordering::AcqRel) == 1 {
        let boxed = Box::from_raw(self_ptr as *mut ProxyLoadHandler);
        if !boxed.inner.is_null() {
            cef_release(boxed.inner as *mut c_void);
        }
        drop(boxed);
        return 1;
    }
    0
}

unsafe extern "system" fn proxy_has_one_ref(self_ptr: *mut c_void) -> c_int {
    if self_ptr.is_null() {
        return 0;
    }
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if this.ref_count.load(Ordering::Acquire) == 1 { 1 } else { 0 }
}

unsafe extern "system" fn proxy_has_at_least_one_ref(self_ptr: *mut c_void) -> c_int {
    if self_ptr.is_null() {
        return 0;
    }
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if this.ref_count.load(Ordering::Acquire) >= 1 { 1 } else { 0 }
}

unsafe extern "system" fn proxy_on_loading_state_change(
    self_ptr: *mut CefLoadHandler,
    browser: *mut c_void,
    is_loading: c_int,
    can_go_back: c_int,
    can_go_forward: c_int,
) {
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if !this.inner.is_null() {
        if let Some(f) = (*this.inner).on_loading_state_change {
            f(this.inner, browser, is_loading, can_go_back, can_go_forward);
            return;
        }
    }
    cef_release(browser);
}

unsafe extern "system" fn proxy_on_load_start(
    self_ptr: *mut CefLoadHandler,
    browser: *mut c_void,
    frame: *mut CefFrame,
    transition_type: c_int,
) {
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if !this.inner.is_null() {
        if let Some(f) = (*this.inner).on_load_start {
            f(this.inner, browser, frame, transition_type);
            return;
        }
    }
    cef_release(browser);
    cef_release(frame as *mut c_void);
}

unsafe extern "system" fn proxy_on_load_error(
    self_ptr: *mut CefLoadHandler,
    browser: *mut c_void,
    frame: *mut CefFrame,
    error_code: c_int,
    error_text: *const CefStringUtf8,
    failed_url: *const CefStringUtf8,
) {
    let this = &*(self_ptr as *const ProxyLoadHandler);
    if !this.inner.is_null() {
        if let Some(f) = (*this.inner).on_load_error {
            f(this.inner, browser, frame, error_code, error_text, failed_url);
            return;
        }
    }
    cef_release(browser);
    cef_release(frame as *mut c_void);
}

unsafe extern "system" fn proxy_on_load_end(
    self_ptr: *mut CefLoadHandler,
    browser: *mut c_void,
    frame: *mut CefFrame,
    http_status_code: c_int,
) {
    let this = &*(self_ptr as *const ProxyLoadHandler);

    // Keep our own reference to `frame` across Steam's `on_load_end` (CEF C API callee-releases rule)
    if !frame.is_null() {
        cef_add_ref(frame as *mut c_void);
    }

    if !this.inner.is_null() {
        if let Some(f) = (*this.inner).on_load_end {
            f(this.inner, browser, frame, http_status_code);
        } else {
            cef_release(browser);
            cef_release(frame as *mut c_void);
        }
    } else {
        cef_release(browser);
        cef_release(frame as *mut c_void);
    }

    if frame.is_null() {
        return;
    }

    // Strict ABI check on CefFrame before calling virtual methods
    let frame_size = (*frame).base.size;
    if frame_size < MIN_CEF_FRAME_SIZE || frame_size > MAX_CEF_FRAME_SIZE {
        if !ABI_MISMATCH_LOGGED.swap(true, Ordering::AcqRel) {
            log_line(&format!(
                "CEF frame ABI size out of expected range (got {frame_size}, expected {MIN_CEF_FRAME_SIZE}..={MAX_CEF_FRAME_SIZE}); skipping injection safely."
            ));
        }
        cef_release(frame as *mut c_void);
        return;
    }

    let is_main = (*frame).is_main.map(|f| f(frame) != 0).unwrap_or(false);
    if is_main {
        if let Some(get_url) = (*frame).get_url {
            let url_uf = get_url(frame);
            if let Some(url) = read_cef_string_utf8(url_uf) {
                if url.contains("steamloopback.host") {
                    let clean_url = url.split('?').next().unwrap_or(&url);
                    log_line(&format!("Main frame loaded: {clean_url}"));
                }
                if url.starts_with("https://steamloopback.host/index.html")
                    || url == "https://steamloopback.host/"
                    || url == "https://steamloopback.host"
                {
                    if let Some(exec_js) = (*frame).execute_java_script {
                        let src_str = "steam-roulette://standalone.js";
                        let code_cef = CefStringUtf8 {
                            str_ptr: EMBEDDED_JS.as_ptr() as *mut u8,
                            length: EMBEDDED_JS.len(),
                            dtor: None,
                        };
                        let src_cef = CefStringUtf8 {
                            str_ptr: src_str.as_ptr() as *mut u8,
                            length: src_str.len(),
                            dtor: None,
                        };
                        exec_js(frame, &code_cef, &src_cef, 1);
                        if !INJECTED_ONCE.swap(true, Ordering::AcqRel) {
                            let clean_url = url.split('?').next().unwrap_or(&url);
                            log_line(&format!(
                                "Injected Steam Roulette standalone bundle ({} bytes) into {clean_url}",
                                EMBEDDED_JS.len()
                            ));
                        }
                    }
                }
            }
            free_cef_userfree_utf8(url_uf);
        }
    }

    cef_release(frame as *mut c_void);
}

unsafe extern "system" fn hooked_get_load_handler(client: *mut CefClient) -> *mut CefLoadHandler {
    let orig_addr = lookup_client_handler(client as usize);
    let inner = if orig_addr != 0 {
        let orig_fn: unsafe extern "system" fn(*mut CefClient) -> *mut CefLoadHandler =
            std::mem::transmute(orig_addr);
        orig_fn(client)
    } else {
        ptr::null_mut()
    };

    if !inner.is_null() && (*inner).base.size != EXPECTED_CEF_LOAD_HANDLER_SIZE {
        if !ABI_MISMATCH_LOGGED.swap(true, Ordering::AcqRel) {
            log_line(&format!(
                "CEF load_handler ABI size changed (got {}, expected {}); passing through safely.",
                (*inner).base.size,
                EXPECTED_CEF_LOAD_HANDLER_SIZE
            ));
        }
        return inner;
    }

    let proxy = Box::new(ProxyLoadHandler {
        vtable: CefLoadHandler {
            base: CefBaseRefCounted {
                size: EXPECTED_CEF_LOAD_HANDLER_SIZE,
                add_ref: Some(proxy_add_ref),
                release: Some(proxy_release),
                has_one_ref: Some(proxy_has_one_ref),
                has_at_least_one_ref: Some(proxy_has_at_least_one_ref),
            },
            on_loading_state_change: Some(proxy_on_loading_state_change),
            on_load_start: Some(proxy_on_load_start),
            on_load_end: Some(proxy_on_load_end),
            on_load_error: Some(proxy_on_load_error),
        },
        inner,
        ref_count: AtomicI32::new(1),
    });
    Box::into_raw(proxy) as *mut CefLoadHandler
}

pub unsafe extern "system" fn hooked_cef_browser_host_create_browser(
    window_info: *const c_void,
    client: *mut CefClient,
    url: *const CefStringUtf8,
    settings: *const c_void,
    extra_info: *mut c_void,
    request_context: *mut c_void,
) -> c_int {
    if !client.is_null() && !crate::should_yield_to_millennium() && check_cef_major_version() {
        if (*client).base.size == EXPECTED_CEF_CLIENT_SIZE {
            let current = (*client).get_load_handler;
            let hook_ptr = hooked_get_load_handler as *const () as usize;
            let cur_addr = current.map(|f| f as *const () as usize).unwrap_or(0);
            if cur_addr != hook_ptr {
                record_client_handler(client as usize, cur_addr);
                (*client).get_load_handler = Some(hooked_get_load_handler);
            }
        } else if !ABI_MISMATCH_LOGGED.swap(true, Ordering::AcqRel) {
            log_line(&format!(
                "CEF client ABI size changed (got {}, expected {}); standing by safely.",
                (*client).base.size,
                EXPECTED_CEF_CLIENT_SIZE
            ));
        }
    }

    let orig_addr = ORIG_CREATE_BROWSER.load(Ordering::Acquire);
    if orig_addr != 0 {
        let orig: CreateBrowserFn = std::mem::transmute(orig_addr);
        orig(window_info, client, url, settings, extra_info, request_context)
    } else {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cef_126_struct_sizes_match_verified_capi_headers() {
        assert_eq!(std::mem::size_of::<CefBaseRefCounted>(), 40);
        assert_eq!(std::mem::size_of::<CefClient>(), EXPECTED_CEF_CLIENT_SIZE);
        assert_eq!(std::mem::size_of::<CefLoadHandler>(), EXPECTED_CEF_LOAD_HANDLER_SIZE);
        assert_eq!(std::mem::size_of::<CefFrame>(), MIN_CEF_FRAME_SIZE);
        assert_eq!(std::mem::offset_of!(CefClient, get_load_handler), 0x98);
        assert_eq!(std::mem::offset_of!(CefLoadHandler, on_load_end), 0x38);
        assert_eq!(std::mem::offset_of!(CefFrame, execute_java_script), 0x90);
        assert_eq!(std::mem::offset_of!(CefFrame, is_main), 0x98);
        assert_eq!(std::mem::offset_of!(CefFrame, get_url), 0xC0);
    }
}
