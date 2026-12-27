//! Transparent x86_64 export forwarding for all 59 Windows `System32\userenv.dll` exports.
//! Uses 6-byte RIP-relative tail jumps (`jmp qword ptr [rip + ptr]`) resolved dynamically
//! via `GetSystemDirectoryW()`, preserving every register and stack argument cleanly on
//! both GNU and MSVC Rust toolchains and any Windows drive letter.

use std::arch::global_asm;
use std::sync::atomic::{AtomicUsize, Ordering};
use windows_sys::Win32::Foundation::HMODULE;
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows_sys::Win32::System::SystemInformation::GetSystemDirectoryW;

static REAL_USERENV: AtomicUsize = AtomicUsize::new(0);

macro_rules! forward_exports {
    ($($export:ident => $slot:ident),+ $(,)?) => {
        $(
            #[no_mangle]
            static $slot: AtomicUsize = AtomicUsize::new(0);

            global_asm!(
                concat!(
                    ".section .text\n",
                    ".globl ", stringify!($export), "\n",
                    stringify!($export), ":\n",
                    "jmp qword ptr [rip + ", stringify!($slot), "]\n",
                )
            );
        )+

        /// Loads the real `%SystemRoot%\System32\userenv.dll` and populates all jump slots.
        pub unsafe fn init_real_userenv() -> bool {
            if REAL_USERENV.load(Ordering::Acquire) != 0 {
                return true;
            }
            let mut sys_dir = [0u16; 260];
            let len = GetSystemDirectoryW(sys_dir.as_mut_ptr(), sys_dir.len() as u32) as usize;
            if len == 0 || len + 16 >= sys_dir.len() {
                return false;
            }
            let suffix: Vec<u16> = "\\userenv.dll\0".encode_utf16().collect();
            let mut full_path = Vec::with_capacity(len + suffix.len());
            full_path.extend_from_slice(&sys_dir[..len]);
            full_path.extend_from_slice(&suffix);

            let hmod: HMODULE = LoadLibraryW(full_path.as_ptr());
            if hmod.is_null() {
                return false;
            }
            REAL_USERENV.store(hmod as usize, Ordering::Release);

            $(
                let cname = concat!(stringify!($export), "\0");
                if let Some(addr) = GetProcAddress(hmod, cname.as_ptr()) {
                    $slot.store(addr as usize, Ordering::Release);
                }
            )+

            true
        }
    };
}

forward_exports!(
    AreThereVisibleLogoffScripts => __real_AreThereVisibleLogoffScripts,
    AreThereVisibleShutdownScripts => __real_AreThereVisibleShutdownScripts,
    CreateAppContainerProfile => __real_CreateAppContainerProfile,
    CreateEnvironmentBlock => __real_CreateEnvironmentBlock,
    CreateProfile => __real_CreateProfile,
    DeleteAppContainerProfile => __real_DeleteAppContainerProfile,
    DeleteProfileA => __real_DeleteProfileA,
    DeleteProfileW => __real_DeleteProfileW,
    DeriveAppContainerSidFromAppContainerName => __real_DeriveAppContainerSidFromAppContainerName,
    DeriveRestrictedAppContainerSidFromAppContainerSidAndRestrictedName => __real_DeriveRestrictedAppContainerSidFromAppContainerSidAndRestrictedName,
    DestroyEnvironmentBlock => __real_DestroyEnvironmentBlock,
    DllCanUnloadNow => __real_DllCanUnloadNow,
    DllGetClassObject => __real_DllGetClassObject,
    DllRegisterServer => __real_DllRegisterServer,
    DllUnregisterServer => __real_DllUnregisterServer,
    EnterCriticalPolicySection => __real_EnterCriticalPolicySection,
    ExpandEnvironmentStringsForUserA => __real_ExpandEnvironmentStringsForUserA,
    ExpandEnvironmentStringsForUserW => __real_ExpandEnvironmentStringsForUserW,
    ForceSyncFgPolicy => __real_ForceSyncFgPolicy,
    FreeGPOListA => __real_FreeGPOListA,
    FreeGPOListW => __real_FreeGPOListW,
    GenerateGPNotification => __real_GenerateGPNotification,
    GetAllUsersProfileDirectoryA => __real_GetAllUsersProfileDirectoryA,
    GetAllUsersProfileDirectoryW => __real_GetAllUsersProfileDirectoryW,
    GetAppContainerFolderPath => __real_GetAppContainerFolderPath,
    GetAppContainerRegistryLocation => __real_GetAppContainerRegistryLocation,
    GetAppliedGPOListA => __real_GetAppliedGPOListA,
    GetAppliedGPOListW => __real_GetAppliedGPOListW,
    GetDefaultUserProfileDirectoryA => __real_GetDefaultUserProfileDirectoryA,
    GetDefaultUserProfileDirectoryW => __real_GetDefaultUserProfileDirectoryW,
    GetGPOListA => __real_GetGPOListA,
    GetGPOListW => __real_GetGPOListW,
    GetNextFgPolicyRefreshInfo => __real_GetNextFgPolicyRefreshInfo,
    GetPreviousFgPolicyRefreshInfo => __real_GetPreviousFgPolicyRefreshInfo,
    GetProfileType => __real_GetProfileType,
    GetProfilesDirectoryA => __real_GetProfilesDirectoryA,
    GetProfilesDirectoryW => __real_GetProfilesDirectoryW,
    GetUserProfileDirectoryA => __real_GetUserProfileDirectoryA,
    GetUserProfileDirectoryW => __real_GetUserProfileDirectoryW,
    HasPolicyForegroundProcessingCompleted => __real_HasPolicyForegroundProcessingCompleted,
    LeaveCriticalPolicySection => __real_LeaveCriticalPolicySection,
    LoadProfileExtender => __real_LoadProfileExtender,
    LoadUserProfileA => __real_LoadUserProfileA,
    LoadUserProfileW => __real_LoadUserProfileW,
    ProcessGroupPolicyCompleted => __real_ProcessGroupPolicyCompleted,
    ProcessGroupPolicyCompletedEx => __real_ProcessGroupPolicyCompletedEx,
    RefreshPolicy => __real_RefreshPolicy,
    RefreshPolicyEx => __real_RefreshPolicyEx,
    RegisterGPNotification => __real_RegisterGPNotification,
    RsopAccessCheckByType => __real_RsopAccessCheckByType,
    RsopFileAccessCheck => __real_RsopFileAccessCheck,
    RsopLoggingEnabled => __real_RsopLoggingEnabled,
    RsopResetPolicySettingStatus => __real_RsopResetPolicySettingStatus,
    RsopSetPolicySettingStatus => __real_RsopSetPolicySettingStatus,
    UnloadProfileExtender => __real_UnloadProfileExtender,
    UnloadUserProfile => __real_UnloadUserProfile,
    UnregisterGPNotification => __real_UnregisterGPNotification,
    WaitForMachinePolicyForegroundProcessing => __real_WaitForMachinePolicyForegroundProcessing,
    WaitForUserPolicyForegroundProcessing => __real_WaitForUserPolicyForegroundProcessing,
);
