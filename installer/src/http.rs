use std::ffi::c_void;
use std::ptr;
use windows_sys::Win32::Networking::WinHttp::{
    WinHttpCloseHandle, WinHttpConnect, WinHttpCrackUrl, WinHttpOpen, WinHttpOpenRequest,
    WinHttpQueryDataAvailable, WinHttpQueryHeaders, WinHttpReadData, WinHttpReceiveResponse,
    WinHttpSendRequest, WinHttpSetOption, URL_COMPONENTS, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
    WINHTTP_FLAG_SECURE, WINHTTP_OPTION_SECURE_PROTOCOLS, WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2,
    WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3, WINHTTP_QUERY_CONTENT_LENGTH, WINHTTP_QUERY_FLAG_NUMBER,
    WINHTTP_QUERY_STATUS_CODE,
};

const MAX_DOWNLOAD_BYTES: usize = 64 * 1024 * 1024;
const USER_AGENT: &str = "SteamRoulette-Setup/1.0.0";

fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

struct WinHttpHandle(*mut c_void);

impl Drop for WinHttpHandle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                WinHttpCloseHandle(self.0);
            }
        }
    }
}

/// Downloads an HTTPS URL using Windows native WinHTTP (respects system proxy & CA store).
pub fn https_get_bytes<F>(url: &str, mut on_progress: F) -> Result<Vec<u8>, String>
where
    F: FnMut(u64, Option<u64>),
{
    if !url.starts_with("https://") {
        return Err(format!("Refusing non-HTTPS URL: {url}"));
    }

    let wide_url = to_wide(url);
    let mut host_buf = vec![0u16; 256];
    let mut path_buf = vec![0u16; 2048];
    let mut extra_buf = vec![0u16; 1024];

    let mut comps: URL_COMPONENTS = unsafe { std::mem::zeroed() };
    comps.dwStructSize = std::mem::size_of::<URL_COMPONENTS>() as u32;
    comps.lpszHostName = host_buf.as_mut_ptr();
    comps.dwHostNameLength = host_buf.len() as u32;
    comps.lpszUrlPath = path_buf.as_mut_ptr();
    comps.dwUrlPathLength = path_buf.len() as u32;
    comps.lpszExtraInfo = extra_buf.as_mut_ptr();
    comps.dwExtraInfoLength = extra_buf.len() as u32;

    let ok = unsafe {
        WinHttpCrackUrl(
            wide_url.as_ptr(),
            (wide_url.len() - 1) as u32,
            0,
            &mut comps,
        )
    };
    if ok == 0 {
        return Err(format!("Invalid URL: {url}"));
    }

    let host = String::from_utf16_lossy(&host_buf[..comps.dwHostNameLength as usize]);
    let mut path = String::from_utf16_lossy(&path_buf[..comps.dwUrlPathLength as usize]);
    if comps.dwExtraInfoLength > 0 {
        path.push_str(&String::from_utf16_lossy(
            &extra_buf[..comps.dwExtraInfoLength as usize],
        ));
    }
    if path.is_empty() {
        path.push('/');
    }

    let ua_w = to_wide(USER_AGENT);
    let session = WinHttpHandle(unsafe {
        WinHttpOpen(
            ua_w.as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            ptr::null(),
            ptr::null(),
            0,
        )
    });
    if session.0.is_null() {
        return Err("WinHttpOpen failed".to_string());
    }

    let protocols: u32 = WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2 | WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3;
    unsafe {
        let _ = WinHttpSetOption(
            session.0,
            WINHTTP_OPTION_SECURE_PROTOCOLS,
            &protocols as *const u32 as *const c_void,
            std::mem::size_of::<u32>() as u32,
        );
    }

    let host_w = to_wide(&host);
    let connect = WinHttpHandle(unsafe {
        WinHttpConnect(session.0, host_w.as_ptr(), comps.nPort, 0)
    });
    if connect.0.is_null() {
        return Err(format!("Failed to connect to {host}"));
    }

    let method_w = to_wide("GET");
    let path_w = to_wide(&path);
    let request = WinHttpHandle(unsafe {
        WinHttpOpenRequest(
            connect.0,
            method_w.as_ptr(),
            path_w.as_ptr(),
            ptr::null(),
            ptr::null(),
            ptr::null(),
            WINHTTP_FLAG_SECURE,
        )
    });
    if request.0.is_null() {
        return Err(format!("WinHttpOpenRequest failed for {url}"));
    }

    let headers_w = to_wide("Accept: application/vnd.github+json, application/octet-stream, */*\r\n");
    let sent = unsafe {
        WinHttpSendRequest(
            request.0,
            headers_w.as_ptr(),
            (headers_w.len() - 1) as u32,
            ptr::null(),
            0,
            0,
            0,
        )
    };
    if sent == 0 {
        return Err(format!("Network error while requesting {host}"));
    }

    let recvd = unsafe { WinHttpReceiveResponse(request.0, ptr::null_mut()) };
    if recvd == 0 {
        return Err(format!("No response from {host}"));
    }

    let mut status_code: u32 = 0;
    let mut status_len: u32 = std::mem::size_of::<u32>() as u32;
    let got_status = unsafe {
        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            ptr::null(),
            &mut status_code as *mut u32 as *mut c_void,
            &mut status_len,
            ptr::null_mut(),
        )
    };
    if got_status == 0 || status_code < 200 || status_code >= 300 {
        return Err(format!("HTTP error {status_code} from {host}"));
    }

    let mut content_len: u32 = 0;
    let mut cl_size: u32 = std::mem::size_of::<u32>() as u32;
    let total_len = unsafe {
        if WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_CONTENT_LENGTH | WINHTTP_QUERY_FLAG_NUMBER,
            ptr::null(),
            &mut content_len as *mut u32 as *mut c_void,
            &mut cl_size,
            ptr::null_mut(),
        ) != 0
            && content_len > 0
        {
            Some(content_len as u64)
        } else {
            None
        }
    };

    if let Some(t) = total_len {
        if t as usize > MAX_DOWNLOAD_BYTES {
            return Err(format!("Download too large ({t} bytes)"));
        }
    }

    let mut out = Vec::with_capacity(total_len.unwrap_or(65536).min(8 * 1024 * 1024) as usize);
    let mut buf = vec![0u8; 32768];

    loop {
        let mut avail: u32 = 0;
        if unsafe { WinHttpQueryDataAvailable(request.0, &mut avail) } == 0 {
            return Err("Interrupted while reading download stream".to_string());
        }
        if avail == 0 {
            break;
        }

        let to_read = (avail as usize).min(buf.len()) as u32;
        let mut read_now: u32 = 0;
        if unsafe {
            WinHttpReadData(
                request.0,
                buf.as_mut_ptr() as *mut c_void,
                to_read,
                &mut read_now,
            )
        } == 0
        {
            return Err("Failed while reading downloaded data".to_string());
        }
        if read_now == 0 {
            break;
        }
        if out.len() + (read_now as usize) > MAX_DOWNLOAD_BYTES {
            return Err("Download exceeded 64 MB safety limit".to_string());
        }
        out.extend_from_slice(&buf[..read_now as usize]);
        on_progress(out.len() as u64, total_len);
    }

    Ok(out)
}

pub fn https_get_text(url: &str) -> Result<String, String> {
    let bytes = https_get_bytes(url, |_, _| {})?;
    String::from_utf8(bytes).map_err(|e| format!("Invalid UTF-8 response: {e}"))
}
