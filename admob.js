/* ============================================================
   admob.js — Integrasi Google AdMob (Capacitor / Cordova / Web)
   Mendukung Banner Ad & Rewarded Video Ad
   ============================================================ */

const AdMobManager = (() => {
  // --- Konfigurasi ID AdMob ---
  const CONFIG_ADMOB = {
    appId: "ca-app-pub-4900952192236282~4269287146",
    bannerId: "ca-app-pub-4900952192236282/9058579390",
    rewardedId: "ca-app-pub-4900952192236282/2137570524",
    testing: false // Ganti ke true saat development jika perlu
  };

  let isReady = false;
  let bannerVisible = false;
  let rewardedLoaded = false;
  let rewardedPreparing = false;

  // Deteksi environment
  function isCapacitor() {
    return !!(window.Capacitor && window.Capacitor.Plugins);
  }

  function getAdMobPlugin() {
    if (!isCapacitor()) return null;
    // Coba beberapa nama plugin yang umum
    return window.Capacitor.Plugins.AdMob ||
           window.Capacitor.Plugins.GoogleMobileAds ||
           (window.AdMob && window.AdMob.original);
  }

  // --- Inisialisasi ---
  async function init() {
    const AdMob = getAdMobPlugin();
    if (!AdMob) {
      console.log("[AdMob] Capacitor AdMob plugin tidak tersedia. Mode web/browser.");
      isReady = false;
      return false;
    }

    try {
      await AdMob.initialize({
        requestTrackingAuthorization: true,
        testingDevices: CONFIG_ADMOB.testing ? ["EMULATOR"] : [],
        initializeForTesting: CONFIG_ADMOB.testing
      });
      console.log("[AdMob] Inisialisasi berhasil.");
      isReady = true;

      // Setup listener rewarded ad
      AdMob.addListener("onRewardedVideoAdClosed", () => {
        rewardedLoaded = false;
        rewardedPreparing = false;
      });

      AdMob.addListener("onRewardedVideoAdFailedToLoad", (info) => {
        console.warn("[AdMob] Rewarded gagal load:", info);
        rewardedLoaded = false;
        rewardedPreparing = false;
      });

      AdMob.addListener("onRewardedVideoAdLoaded", () => {
        console.log("[AdMob] Rewarded siap.");
        rewardedLoaded = true;
        rewardedPreparing = false;
      });

      return true;
    } catch (e) {
      console.error("[AdMob] Gagal inisialisasi:", e);
      isReady = false;
      return false;
    }
  }

  // --- Banner Ad ---
  async function showBanner() {
    if (!isReady) {
      console.log("[AdMob] Banner tidak ditampilkan (plugin tidak tersedia).");
      _showWebBannerPlaceholder();
      return;
    }
    if (bannerVisible) return;

    const AdMob = getAdMobPlugin();
    try {
      await AdMob.showBanner({
        adId: CONFIG_ADMOB.bannerId,
        position: "BOTTOM_CENTER",
        margin: 0,
        size: "ADAPTIVE_BANNER"
      });
      bannerVisible = true;
      console.log("[AdMob] Banner ditampilkan.");
    } catch (e) {
      console.error("[AdMob] Gagal tampilkan banner:", e);
    }
  }

  async function hideBanner() {
    if (!isReady) {
      _hideWebBannerPlaceholder();
      return;
    }
    if (!bannerVisible) return;

    const AdMob = getAdMobPlugin();
    try {
      await AdMob.hideBanner();
      bannerVisible = false;
      console.log("[AdMob] Banner disembunyikan.");
    } catch (e) {
      console.error("[AdMob] Gagal sembunyikan banner:", e);
    }
  }

  // Placeholder banner untuk mode web (development)
  function _showWebBannerPlaceholder() {
    let el = document.getElementById("admob-banner-placeholder");
    if (!el) {
      el = document.createElement("div");
      el.id = "admob-banner-placeholder";
      el.style.cssText = "position:fixed;bottom:0;left:0;right:0;height:70px;background:linear-gradient(90deg,#4FC3F7,#29B6F6);color:#fff;display:flex;align-items:center;justify-content:center;font-family:'Baloo 2',sans-serif;font-weight:700;font-size:14px;z-index:999;border-top:3px solid #FFC93C;";
      el.textContent = "📢 Banner Ad (Placeholder — aktif di APK)";
      document.body.appendChild(el);
    }
    el.style.display = "flex";
  }

  function _hideWebBannerPlaceholder() {
    const el = document.getElementById("admob-banner-placeholder");
    if (el) el.style.display = "none";
  }

  // --- Rewarded Video Ad ---
  async function prepareRewarded() {
    if (!isReady) {
      console.log("[AdMob] Rewarded tidak tersedia (plugin tidak ada).");
      return false;
    }
    if (rewardedLoaded || rewardedPreparing) return rewardedLoaded;

    const AdMob = getAdMobPlugin();
    rewardedPreparing = true;
    try {
      await AdMob.prepareRewardVideoAd({
        adId: CONFIG_ADMOB.rewardedId,
        autoShow: false
      });
      // Listener onRewardedVideoAdLoaded akan set rewardedLoaded = true
      return true;
    } catch (e) {
      console.error("[AdMob] Gagal prepare rewarded:", e);
      rewardedPreparing = false;
      return false;
    }
  }

  async function showRewardedAd({ onReward, onCancel, onError }) {
    if (!isReady) {
      console.log("[AdMob] Mode web — langsung beri reward (simulasi).");
      if (onReward) onReward();
      return;
    }

    const AdMob = getAdMobPlugin();

    // Jika belum load, coba prepare dulu
    if (!rewardedLoaded) {
      const ok = await prepareRewarded();
      if (!ok) {
        console.warn("[AdMob] Rewarded tidak bisa dimuat.");
        if (onError) onError("Iklan tidak tersedia saat ini.");
        return;
      }
      // Tunggu sedikit agar ad load
      await new Promise(r => setTimeout(r, 800));
    }

    let rewardGranted = false;

    // Listener reward
    const rewardHandler = (info) => {
      rewardGranted = true;
      console.log("[AdMob] Reward diterima:", info);
      if (onReward) onReward(info);
    };

    const closeHandler = () => {
      AdMob.removeListener("onRewarded", rewardHandler);
      AdMob.removeListener("onRewardedVideoAdClosed", closeHandler);
      if (!rewardGranted) {
        console.log("[AdMob] Iklan ditutup tanpa reward.");
        if (onCancel) onCancel();
      }
      rewardedLoaded = false;
    };

    AdMob.addListener("onRewarded", rewardHandler);
    AdMob.addListener("onRewardedVideoAdClosed", closeHandler);

    try {
      await AdMob.showRewardVideoAd();
    } catch (e) {
      console.error("[AdMob] Gagal tampilkan rewarded:", e);
      AdMob.removeListener("onRewarded", rewardHandler);
      AdMob.removeListener("onRewardedVideoAdClosed", closeHandler);
      if (onError) onError(e.message || "Gagal memutar iklan.");
    }
  }

  // --- Helper: tampilkan banner di layar tertentu ---
  function showBannerOnScreens(screenIds) {
    const current = document.querySelector(".screen.active");
    if (current && screenIds.includes(current.id)) {
      showBanner();
    } else {
      hideBanner();
    }
  }

  return {
    init,
    showBanner,
    hideBanner,
    prepareRewarded,
    showRewardedAd,
    showBannerOnScreens,
    isCapacitor: () => isCapacitor(),
    isReady: () => isReady
  };
})();
