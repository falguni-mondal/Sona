export function detectDeviceCapabilities() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      isMobileOrTablet: false,
      isConstrainedNetwork: false,
      canUseLocalKokoro: true,
      reason: "",
    };
  }

  const ua = navigator.userAgent || "";
  const uaDataMobile = Boolean(navigator.userAgentData?.mobile);
  const mobileUaPattern =
    /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet|silk|kindle/i.test(
      ua
    );
  const isIPadDesktopMode =
    navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  const hasCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const minScreenDimension = Math.min(
    window.screen?.width || window.innerWidth || 1280,
    window.screen?.height || window.innerHeight || 800
  );
  const isCompactTouchDevice = hasCoarsePointer && minScreenDimension <= 1024;

  const isMobileOrTablet =
    uaDataMobile ||
    mobileUaPattern ||
    isIPadDesktopMode ||
    isCompactTouchDevice;

  const isConstrainedNetwork = Boolean(navigator.connection?.saveData);

  if (isMobileOrTablet) {
    return {
      isMobileOrTablet: true,
      isConstrainedNetwork,
      canUseLocalKokoro: false,
      reason: "Instant cloud is active on mobile and tablet for zero-download speed.",
    };
  }

  if (isConstrainedNetwork) {
    return {
      isMobileOrTablet: false,
      isConstrainedNetwork: true,
      canUseLocalKokoro: false,
      reason: "Data Saver is enabled, so Instant cloud is active to skip model downloads.",
    };
  }

  return {
    isMobileOrTablet: false,
    isConstrainedNetwork: false,
    canUseLocalKokoro: true,
    reason: "",
  };
}