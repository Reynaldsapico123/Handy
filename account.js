(async function initializeAccountModule() {
  const button = document.querySelector("#accountButton");
  const url = "https://llpdsgvnhggzydbhvjjm.supabase.co";
  const key = "sb_publishable_MmpJJ0M037LeB_Sz0frm2Q_GBdeSDsS";
  const minimumPasswordLength = 12;
  let client = null;
  let user = null;
  let premium = false;
  let premiumTier = "free";
  let premiumUserId = null;
  let autoSyncUserId = null;
  let pendingTravelKitAutoSync = false;
  let travelKitSyncTimer = null;
  let travelKitSyncInProgress = false;
  let pendingSettingsAutoSync = false;
  let settingsSyncTimer = null;
  let cloudChangeChannel = null;
  let cloudChangePollTimer = null;
  let observedCloudRevision = null;
  let remoteChangeNotice = null;
  let deviceSessionTimer = null;
  let signOutAllConfirmed = false;
  let syncEncryptionKey = null;
  let syncEncryptionEnabled = false;
  let syncEncryptionStatusRow = null;
  let syncEncryptionRecoveryConfirmed = false;
  let pendingSyncRecoveryPhrase = null;
  let pendingSyncRecoveryRotation = null;
  let verifiedTotpFactors = [];
  let pendingMfaEnrollmentFactorId = null;
  let pendingMfaContinuation = null;
  let pendingMfaPreviousViewWasSignedIn = false;
  const handyCloudSyncPendingKey = "handy-cloud-sync-pending";
  let accountMode = "sign-up";
  let isBusy = false;
  let turnstileLoadPromise = null;
  let turnstileWidgetId = null;
  let turnstileToken = "";
  let turnstileUnavailable = false;
  let manualSyncInProgress = false;
  let passwordRecoveryPending =
    new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
  const accountModal = document.querySelector("#accountModal");
  const accountLoadingView = document.querySelector("#accountLoadingView");
  const accountTitle = document.querySelector("#accountTitle");
  const accountAuthView = document.querySelector("#accountAuthView");
  const accountRecoveryView = document.querySelector("#accountRecoveryView");
  const accountSignedInView = document.querySelector("#accountSignedInView");
  const accountTabList = document.querySelector("#accountTabs");
  const accountTabButtons = [...document.querySelectorAll(".account-tab[data-account-tab]")];
  const accountAuthForm = document.querySelector("#accountAuthForm");
  const accountRecoveryForm = document.querySelector("#accountRecoveryForm");
  const accountCaptcha = document.querySelector("#accountCaptcha");
  const accountEmail = document.querySelector("#accountEmail");
  const accountPassword = document.querySelector("#accountPassword");
  const accountConfirmPassword = document.querySelector("#accountConfirmPassword");
  const accountPasswordField = document.querySelector("#accountPasswordField");
  const accountConfirmPasswordField = document.querySelector("#accountConfirmPasswordField");
  const accountSubmit = document.querySelector("#accountSubmit");
  const accountModeSwitch = document.querySelector("#accountModeSwitch");
  const accountForgotPassword = document.querySelector("#accountForgotPassword");
  const accountMagicLink = document.querySelector("#accountMagicLink");
  const accountBackToSignIn = document.querySelector("#accountBackToSignIn");
  const accountAuthStatus = document.querySelector("#accountAuthStatus");
  const accountCaptchaStatus = document.querySelector("#accountCaptchaStatus");
  const accountPasswordHint = document.querySelector("#accountPasswordHint");
  const accountMfaChallengeView = document.querySelector("#accountMfaChallengeView");
  const accountMfaChallengeForm = document.querySelector("#accountMfaChallengeForm");
  const accountMfaChallengeFactor = document.querySelector("#accountMfaChallengeFactor");
  const accountMfaChallengeCode = document.querySelector("#accountMfaChallengeCode");
  const accountMfaChallengeStatus = document.querySelector("#accountMfaChallengeStatus");
  const accountMfaCancelChallenge = document.querySelector("#accountMfaCancelChallenge");
  const accountMfaStatus = document.querySelector("#accountMfaStatus");
  const accountMfaFactors = document.querySelector("#accountMfaFactors");
  const accountMfaEnroll = document.querySelector("#accountMfaEnroll");
  const accountMfaEnrollment = document.querySelector("#accountMfaEnrollment");
  const accountMfaQrCode = document.querySelector("#accountMfaQrCode");
  const accountMfaSecret = document.querySelector("#accountMfaSecret");
  const accountMfaEnrollmentForm = document.querySelector("#accountMfaEnrollmentForm");
  const accountMfaEnrollmentCode = document.querySelector("#accountMfaEnrollmentCode");
  const accountMfaCancelEnrollment = document.querySelector("#accountMfaCancelEnrollment");
  const accountRecoveryStatus = document.querySelector("#accountRecoveryStatus");
  const accountSignedInEmail = document.querySelector("#accountSignedInEmail");
  const accountSignedInStatus = document.querySelector("#accountSignedInStatus");
  const accountLastSynced = document.querySelector("#accountLastSynced");
  const accountDeviceIdentity = document.querySelector("#accountDeviceIdentity");
  const accountSyncAuditList = document.querySelector("#accountSyncAuditList");
  const accountClearSyncAudit = document.querySelector("#accountClearSyncAudit");
  const accountDeviceSessionList = document.querySelector("#accountDeviceSessionList");
  const accountDeviceSessionStatus = document.querySelector("#accountDeviceSessionStatus");
  const accountSignOutAllButton = document.querySelector("#accountSignOutAll");
  const accountSyncEncryptionStatus = document.querySelector("#accountSyncEncryptionStatus");
  const accountEncryptionPassword = document.querySelector("#accountEncryptionPassword");
  const accountEncryptionRecovery = document.querySelector("#accountEncryptionRecovery");
  const accountEnableEncryption = document.querySelector("#accountEnableEncryption");
  const accountUnlockEncryption = document.querySelector("#accountUnlockEncryption");
  const accountUnlockRecovery = document.querySelector("#accountUnlockRecovery");
  const accountShowRecovery = document.querySelector("#accountShowRecovery");
  const accountEncryptionRecoveryOutput = document.querySelector("#accountEncryptionRecoveryOutput");
  const accountEncryptionRecoveryConfirm = document.querySelector("#accountEncryptionRecoveryConfirm");
  const accountEncryptionRecoveryConfirmField = document.querySelector("#accountEncryptionRecoveryConfirmField");
  const accountTravelKitCloudStatus = document.querySelector("#travelKitCloudStatus");
  const accountHistoryLoadButton = document.querySelector("#accountLoadHistory");
  const accountEncryptHistoryButton = document.querySelector("#accountEncryptHistory");
  const accountHistoryList = document.querySelector("#accountHistoryList");
  const accountHistoryPreview = document.querySelector("#accountHistoryPreview");
  const accountHistoryPreviewTitle = document.querySelector("#accountHistoryPreviewTitle");
  const accountHistoryPreviewDate = document.querySelector("#accountHistoryPreviewDate");
  const accountHistoryPreviewTrips = document.querySelector("#accountHistoryPreviewTrips");
  const accountHistoryPreviewSettings = document.querySelector("#accountHistoryPreviewSettings");
  const accountConfirmHistoryRestore = document.querySelector("#accountConfirmHistoryRestore");
  const accountCancelHistoryRestore = document.querySelector("#accountCancelHistoryRestore");
  const accountProStatusText = document.querySelector("#accountProStatusText");
  const accountRefreshSubscription = document.querySelector("#accountRefreshSubscription");
  const accountProLastVerified = document.querySelector("#accountProLastVerified");
  const accountProUpgradeSection = document.querySelector("#accountProUpgradeSection");
  const accountPlanBadge = document.querySelector("#accountPlanBadge");
  const accountProCheckout = document.querySelector("#accountProCheckout");
  const accountProCheckoutStatus = document.querySelector("#accountProCheckoutStatus");
  const accountCheckoutHandoff = document.querySelector("#accountCheckoutHandoff");
  const accountCheckoutProvider = document.querySelector("#accountCheckoutProvider");
  const accountCheckoutHandoffMessage = document.querySelector("#accountCheckoutHandoffMessage");
  const accountPaymongoDetails = document.querySelector("#accountPaymongoDetails");
  const accountPremiumPaymentOption = document.querySelector("#accountPremiumPaymentOption");
  const accountBillingFirstName = document.querySelector("#accountBillingFirstName");
  const accountBillingLastName = document.querySelector("#accountBillingLastName");
  const accountBillingPhone = document.querySelector("#accountBillingPhone");
  const accountCardDetails = document.querySelector("#accountCardDetails");
  const accountCardNumber = document.querySelector("#accountCardNumber");
  const accountCardExpiryMonth = document.querySelector("#accountCardExpiryMonth");
  const accountCardExpiryYear = document.querySelector("#accountCardExpiryYear");
  const accountCardCvc = document.querySelector("#accountCardCvc");
  const accountSignOutButton = document.querySelector("#accountSignOut");
  const accountSyncButton = document.querySelector("#accountSyncSettings");
  const accountRemoteChangeNotice = document.querySelector("#accountRemoteChangeNotice");
  const accountReviewRemoteChange = document.querySelector("#accountReviewRemoteChange");
  const accountSyncReceipt = document.querySelector("#accountSyncReceipt");
  const accountSyncReceiptSummary = document.querySelector("#accountSyncReceiptSummary");
  const accountSyncDeviceChanges = document.querySelector("#accountSyncDeviceChanges");
  const accountSyncCloudChanges = document.querySelector("#accountSyncCloudChanges");
  const accountSyncUndoStatus = document.querySelector("#accountSyncUndoStatus");
  const accountUndoLastSyncButton = document.querySelector("#accountUndoLastSync");
  const accountPartialUndoReview = document.querySelector("#accountPartialUndoReview");
  const accountPartialUndoSummary = document.querySelector("#accountPartialUndoSummary");
  const accountPartialDeviceRestore = document.querySelector("#accountPartialDeviceRestore");
  const accountPartialDeviceKeep = document.querySelector("#accountPartialDeviceKeep");
  const accountPartialCloudRestore = document.querySelector("#accountPartialCloudRestore");
  const accountPartialCloudKeep = document.querySelector("#accountPartialCloudKeep");
  const accountConfirmPartialUndoButton = document.querySelector("#accountConfirmPartialUndo");
  const accountCancelPartialUndoButton = document.querySelector("#accountCancelPartialUndo");
  const accountSyncConflict = document.querySelector("#accountSyncConflict");
  const accountRestoreCloudButton = document.querySelector("#accountRestoreCloud");
  const accountUploadLocalButton = document.querySelector("#accountUploadLocal");
  const accountCancelSyncButton = document.querySelector("#accountCancelSync");
  const accountMergeTripsButton = document.querySelector("#accountMergeTrips");
  const accountMergeSettingsButton = document.querySelector("#accountMergeSettings");
  const accountSyncConflictActions = document.querySelector("#accountSyncConflictActions");
  const accountTripMergeReview = document.querySelector("#accountTripMergeReview");
  const accountTripMergeSummary = document.querySelector("#accountTripMergeSummary");
  const accountTripMergeConflicts = document.querySelector("#accountTripMergeConflicts");
  const accountConfirmTripMergeButton = document.querySelector("#accountConfirmTripMerge");
  const accountCancelTripMergeButton = document.querySelector("#accountCancelTripMerge");
  const accountSettingsMergeReview = document.querySelector("#accountSettingsMergeReview");
  const accountSettingsMergeSummary = document.querySelector("#accountSettingsMergeSummary");
  const accountSettingsMergeGroups = document.querySelector("#accountSettingsMergeGroups");
  const accountConfirmSettingsMergeButton = document.querySelector("#accountConfirmSettingsMerge");
  const accountCancelSettingsMergeButton = document.querySelector("#accountCancelSettingsMerge");
  const syncUndoRetentionMs = 7 * 24 * 60 * 60 * 1000;
  const accountRecoveryPassword = document.querySelector("#accountNewPassword");
  const accountRecoveryPasswordConfirm = document.querySelector("#accountNewPasswordConfirm");
  const accountRecoverySubmit = document.querySelector("#accountRecoverySubmit");
  const cloudHistorySnapshots = new Map();
  let cloudHistoryUserId = null;
  let pendingCloudHistoryPreviewId = null;
  let pendingSyncChoice = null;
  let pendingTripMerge = null;
  let pendingSettingsMerge = null;
  let pendingPartialSyncUndo = null;
  let pendingRestoreConfirmed = false;
  let pendingConflictChoice = null;
  let syncUndoAvailable = false;
  let billingAvailable = false;
  let billingProvider = null;
  let paymongoPublicKey = null;
  const checkoutReturnPending = new URLSearchParams(window.location.search).get("billing") === "return";
  const settingGroupNames = {
    "handy-favorite-tools": "Favorite tools",
    "handy-recent-tools": "Recent tools",
    "handy-tool-layout": "Tool layout",
    "handy-tool-usage": "Tool usage",
    "handy-personalization-preset": "Personalization",
    "handy-mobile-quick-actions": "Mobile shortcuts",
    "handy-theme": "Theme",
    "handy-currency-pair": "Currency converter",
    "handy-currency-live-rates": "Saved currency rates",
    "handy-currency-favorites": "Favorite currencies",
    "handy-currency-recent": "Recent conversions",
    "handy-world-clock": "World clock",
    "handy-world-clock-meeting": "Meeting planner",
    "handy-unit-converter": "Unit converter",
    "handy-unit-converter-favorites": "Favorite unit conversions",
    "handy-unit-converter-recent": "Recent unit conversions",
    "handy-timer-duration": "Timer",
    "handy-packing-templates": "Personal packing templates"
  };

  function setStatus(element, message, isError = false) {
    if (!element) return;
    element.textContent = message;
    if (isError) element.dataset.state = "error";
    else delete element.dataset.state;
  }

  function setCaptchaStatus(message, isError = false) {
    if (!accountCaptchaStatus) return;
    accountCaptchaStatus.hidden = !message;
    setStatus(accountCaptchaStatus, message, isError);
  }

  function setTravelKitCloudStatus(message, isError = false) {
    setStatus(accountTravelKitCloudStatus, message, isError);
    const text = String(message || "").toLowerCase();
    const state = /conflict|changed elsewhere|choose which copy|review the copies/.test(text)
      ? "conflict"
      : isError || /could not finish|failed after retries/.test(text)
        ? "error"
        : /pending|retrying|backing up|syncing/.test(text)
          ? "pending"
          : /synced|up to date/.test(text)
            ? "synced"
            : /device|sign in/.test(text)
              ? "device"
              : "unknown";
    if (accountTravelKitCloudStatus) accountTravelKitCloudStatus.dataset.syncState = state;
    window.dispatchEvent(new CustomEvent("handy:cloud-sync-status-changed", { detail: { state } }));
  }

  function markCloudSyncPending(reason = "Local changes are waiting for cloud backup.") {
    pendingSettingsAutoSync = true;
    try {
      localStorage.setItem(handyCloudSyncPendingKey, new Date().toISOString());
    } catch (error) {
      console.error("Could not save the Handy pending-sync marker.", error);
    }
    recordSyncAudit("sync", "Pending", reason);
    setTravelKitCloudStatus(reason);
  }

  function clearCloudSyncPending() {
    pendingSettingsAutoSync = false;
    try {
      localStorage.removeItem(handyCloudSyncPendingKey);
    } catch (error) {
      console.error("Could not clear the Handy pending-sync marker.", error);
    }
  }

  function hasCloudSyncPending() {
    if (pendingSettingsAutoSync || pendingTravelKitAutoSync) return true;
    return localStorage.getItem(handyCloudSyncPendingKey) !== null;
  }

  function applySyncedLocalState(state) {
    window.__handyApplyingSyncState = true;
    try {
      window.restoreSettingsBackupData(state);
    } finally {
      window.__handyApplyingSyncState = false;
    }
  }

  function scheduleSettingsCloudBackup(delay = 1200) {
    if (!premium || !user || !client) return;
    if (settingsSyncTimer) window.clearTimeout(settingsSyncTimer);
    settingsSyncTimer = window.setTimeout(() => {
      settingsSyncTimer = null;
      void backupPendingSettingsChanges();
    }, delay);
  }

  function getEmailDeliveryErrorMessage(error) {
    const message = error?.message || "Email could not be sent.";
    return /rate limit/i.test(message)
      ? "Supabase is temporarily limiting email delivery. Wait before requesting another email."
      : message;
  }

  function setBusy(busy) {
    isBusy = busy;
    [
      accountSubmit,
      accountModeSwitch,
      accountForgotPassword,
      accountMagicLink,
      accountBackToSignIn,
      accountSyncButton,
      accountUndoLastSyncButton,
      accountConfirmPartialUndoButton,
      accountCancelPartialUndoButton,
      accountSignOutButton,
      accountRestoreCloudButton,
      accountUploadLocalButton,
      accountCancelSyncButton,
      accountMergeTripsButton,
      accountMergeSettingsButton,
      accountConfirmTripMergeButton,
      accountCancelTripMergeButton,
      accountConfirmSettingsMergeButton,
      accountCancelSettingsMergeButton,
      accountRecoverySubmit,
      accountMfaEnroll,
      accountMfaChallengeFactor,
      accountMfaChallengeCode,
      accountMfaChallengeForm?.querySelector("button[type='submit']"),
      accountMfaCancelChallenge,
      accountMfaEnrollmentCode,
      accountMfaEnrollmentForm?.querySelector("button[type='submit']"),
      accountMfaCancelEnrollment,
      accountHistoryLoadButton,
      accountConfirmHistoryRestore,
      accountCancelHistoryRestore,
      accountProCheckout,
      accountRefreshSubscription
    ].forEach((control) => {
      if (control) control.disabled = busy;
    });
    if (accountUndoLastSyncButton) {
      accountUndoLastSyncButton.disabled = busy || !syncUndoAvailable;
    }
    if (accountConfirmPartialUndoButton) {
      accountConfirmPartialUndoButton.disabled = busy || !pendingPartialSyncUndo?.hasChanges;
    }
    if (accountConfirmTripMergeButton) {
      accountConfirmTripMergeButton.disabled = busy || !pendingTripMerge?.canConfirm;
    }
    if (accountMergeTripsButton) {
      const localTrips = pendingSyncChoice?.local?.["handy-travel-kit"]?.trips;
      const cloudTrips = pendingSyncChoice?.cloud?.["handy-travel-kit"]?.trips;
      accountMergeTripsButton.disabled = busy || settingsMatch(
        Array.isArray(localTrips) ? localTrips : [],
        Array.isArray(cloudTrips) ? cloudTrips : []
      );
    }
    if (accountConfirmSettingsMergeButton) {
      accountConfirmSettingsMergeButton.disabled = busy || !pendingSettingsMerge?.canConfirm;
    }
    accountMfaFactors?.querySelectorAll("button").forEach((button) => {
      button.disabled = busy;
    });
    if (accountMergeSettingsButton) {
      const plan = getSettingsMergePlan(
        pendingSyncChoice?.local || {},
        pendingSyncChoice?.cloud || {}
      );
      accountMergeSettingsButton.disabled = busy
        || (!plan.conflicts.length && !plan.autoPreserved.length);
    }
    accountTripMergeConflicts?.querySelectorAll("input").forEach((input) => {
      input.disabled = busy;
    });
    accountSettingsMergeGroups?.querySelectorAll("input").forEach((input) => {
      input.disabled = busy;
    });
    if (accountProCheckout) accountProCheckout.disabled = busy || !billingAvailable;
    updatePaymongoPaymentFields();
    if (accountEncryptHistoryButton) {
      accountEncryptHistoryButton.disabled = busy || !syncEncryptionEnabled || !syncEncryptionKey;
    }
    accountHistoryList?.querySelectorAll("button").forEach((control) => {
      control.disabled = busy || control.dataset.requiresUnlock === "true";
    });
    accountModal?.setAttribute("aria-busy", String(busy));
  }

  function setAccountMode(mode) {
    accountMode = mode;
    accountTitle.textContent = mode === "sign-up"
      ? "Create your account"
      : mode === "reset"
        ? "Reset your password"
        : "Sign in";
    document.querySelector("#accountIntro").textContent = mode === "sign-up"
      ? "Create an account to sync settings and manage revocable trip links."
      : mode === "reset"
        ? "Enter your email and we’ll send a password-reset link if an account is registered."
        : "Sign in to sync settings and manage revocable trip links. Core tools work without an account.";
    const signingUp = mode === "sign-up";
    const resetting = mode === "reset";
    accountPasswordField.hidden = resetting;
    accountConfirmPasswordField.hidden = !signingUp;
    accountPassword.required = !resetting;
    accountConfirmPassword.required = signingUp;
    accountPassword.autocomplete = signingUp ? "new-password" : "current-password";
    if (signingUp) accountPassword.minLength = minimumPasswordLength;
    else accountPassword.removeAttribute("minlength");
    if (accountPasswordHint) accountPasswordHint.hidden = !signingUp;
    if (signingUp) accountPassword.setAttribute("aria-describedby", "accountPasswordHint");
    else accountPassword.removeAttribute("aria-describedby");
    accountSubmit.textContent = signingUp
      ? "Create account"
      : resetting
        ? "Send reset link"
        : "Sign in";
    accountModeSwitch.hidden = resetting;
    accountModeSwitch.textContent = signingUp ? "Already have an account? Sign in" : "Create an account";
    accountForgotPassword.hidden = mode !== "sign-in";
    accountMagicLink.hidden = mode !== "sign-in";
    accountBackToSignIn.hidden = !resetting;
    accountPassword.value = "";
    accountConfirmPassword.value = "";
    setStatus(accountAuthStatus, "");
    setCaptchaStatus("");
    resetTurnstile();
    if (!accountModal.hidden && !accountAuthView.hidden) void setupTurnstile();
  }

  function getTurnstileSiteKey() {
    return document.querySelector('meta[name="handy-turnstile-site-key"]')?.content.trim() || "";
  }

  async function loadTurnstile() {
    if (window.turnstile?.render && window.turnstile?.reset) return window.turnstile;
    if (!turnstileLoadPromise) {
      turnstileLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = () => {
          if (window.turnstile?.render && window.turnstile?.reset) {
            resolve(window.turnstile);
          } else {
            reject(new Error("Cloudflare Turnstile did not initialize."));
          }
        };
        script.onerror = () => reject(new Error("Could not load Cloudflare Turnstile."));
        document.head.append(script);
      }).catch((error) => {
        turnstileLoadPromise = null;
        throw error;
      });
    }
    return turnstileLoadPromise;
  }

  async function setupTurnstile() {
    const siteKey = getTurnstileSiteKey();
    if (!siteKey) {
      if (accountCaptcha) accountCaptcha.hidden = true;
      return;
    }
    if (!accountCaptcha) throw new Error("The account security-check container is missing.");
    accountCaptcha.hidden = false;
    if (turnstileWidgetId !== null) return;

    try {
      const turnstile = await loadTurnstile();
      if (accountModal.hidden || accountAuthView.hidden || !getTurnstileSiteKey()) return;
      turnstileWidgetId = turnstile.render(accountCaptcha, {
        sitekey: siteKey,
        theme: "auto",
        callback(token) {
          turnstileToken = token;
          turnstileUnavailable = false;
          setCaptchaStatus("");
        },
        "expired-callback"() {
          turnstileToken = "";
          setCaptchaStatus("The security check expired. Complete it again to continue.", true);
        },
        "error-callback"() {
          turnstileToken = "";
          turnstileUnavailable = true;
          setCaptchaStatus("The security check is unavailable. Check your connection and try again.", true);
        }
      });
      if (turnstileWidgetId === undefined || turnstileWidgetId === null) {
        throw new Error("Cloudflare Turnstile could not render the security check.");
      }
      turnstileUnavailable = false;
    } catch (error) {
      turnstileUnavailable = true;
      console.error("Could not set up Cloudflare Turnstile.", error);
      setCaptchaStatus("The security check could not load. Check your connection and try again.", true);
    }
  }

  function resetTurnstile() {
    turnstileToken = "";
    if (turnstileWidgetId !== null) window.turnstile?.reset(turnstileWidgetId);
  }

  function getAuthCaptchaOptions() {
    if (!getTurnstileSiteKey()) return {};
    if (!turnstileToken) {
      setCaptchaStatus(
        turnstileUnavailable
          ? "The security check is unavailable. Reload the page and try again."
          : "Complete the security check before continuing.",
        true
      );
      void setupTurnstile();
      return null;
    }
    return { captchaToken: turnstileToken };
  }

  function showAccountView(view) {
    if (accountLoadingView) accountLoadingView.hidden = view !== "loading";
    if (accountMfaChallengeView) accountMfaChallengeView.hidden = view !== "mfa-challenge";
    accountAuthView.hidden = view !== "auth";
    accountRecoveryView.hidden = view !== "recovery";
    accountSignedInView.hidden = view !== "signed-in";
    if (accountSyncButton) accountSyncButton.hidden = view !== "signed-in";
    if (accountSignOutButton) accountSignOutButton.hidden = view !== "signed-in";
  }

  function renderMfaFactors() {
    if (!accountMfaFactors) return;
    accountMfaFactors.replaceChildren();
    verifiedTotpFactors.forEach((factor) => {
      const item = document.createElement("li");
      item.append(document.createTextNode(factor.friendly_name || "Authenticator app"));
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "account-secondary";
      removeButton.dataset.removeMfaFactor = factor.id;
      removeButton.setAttribute(
        "aria-label",
        `Remove ${factor.friendly_name || "authenticator app"}`
      );
      removeButton.textContent = "Remove";
      item.append(removeButton);
      accountMfaFactors.append(item);
    });
    if (accountMfaEnroll) {
      accountMfaEnroll.textContent = verifiedTotpFactors.length
        ? "Add another authenticator app"
        : "Set up authenticator app";
    }
  }

  async function loadVerifiedTotpFactors() {
    const { data, error } = await client.auth.mfa.listFactors();
    if (error) throw error;
    verifiedTotpFactors = (data?.totp || []).filter((factor) => factor.status === "verified");
    renderMfaFactors();
    setStatus(
      accountMfaStatus,
      verifiedTotpFactors.length
        ? `${verifiedTotpFactors.length} authenticator app${verifiedTotpFactors.length === 1 ? "" : "s"} enabled.`
        : "Authenticator sign-in is optional and is not enabled."
    );
    return verifiedTotpFactors;
  }

  function createMfaGateError(error) {
    const gateError = new Error(
      `Authenticator status could not be verified: ${error?.message || "Unknown error."}`
    );
    gateError.name = "HandyMfaGateError";
    return gateError;
  }

  function showMfaChallenge(factors, continuation) {
    pendingMfaContinuation = continuation;
    pendingMfaPreviousViewWasSignedIn = !accountSignedInView.hidden;
    accountMfaChallengeFactor.replaceChildren();
    factors.forEach((factor) => {
      const option = document.createElement("option");
      option.value = factor.id;
      option.textContent = factor.friendly_name || "Authenticator app";
      accountMfaChallengeFactor.append(option);
    });
    accountMfaChallengeCode.value = "";
    setStatus(accountMfaChallengeStatus, "");
    accountTitle.textContent = "Verify your authenticator";
    showAccountView("mfa-challenge");
    accountMfaChallengeCode.focus();
  }

  async function runMfaGate(continuation) {
    let factors;
    try {
      factors = await loadVerifiedTotpFactors();
    } catch (error) {
      throw createMfaGateError(error);
    }
    if (!factors.length) {
      await continuation();
      return true;
    }
    let data;
    try {
      const result = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (result.error) throw result.error;
      data = result.data;
    } catch (error) {
      throw createMfaGateError(error);
    }
    if (data?.currentLevel === "aal2") {
      await continuation();
      return true;
    }
    if (data?.nextLevel !== "aal2") {
      throw createMfaGateError(
        new Error("Supabase did not offer the required authenticator assurance level.")
      );
    }
    try {
      showMfaChallenge(factors, continuation);
    } catch (error) {
      throw createMfaGateError(error);
    }
    return false;
  }

  async function beginMfaEnrollment() {
    const { data, error } = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Handy authenticator"
    });
    if (error) throw error;
    pendingMfaEnrollmentFactorId = data?.id || null;
    const qrCode = data?.totp?.qr_code;
    const secret = data?.totp?.secret;
    if (!pendingMfaEnrollmentFactorId || typeof qrCode !== "string"
      || !qrCode.startsWith("data:image/") || typeof secret !== "string") {
      throw new Error("Supabase returned incomplete authenticator setup details.");
    }
    accountMfaQrCode.src = qrCode;
    accountMfaSecret.textContent = secret;
    accountMfaEnrollmentCode.value = "";
    accountMfaEnrollment.hidden = false;
    setStatus(accountMfaStatus, "Scan the QR code or enter the setup key, then verify a code.");
    accountMfaEnrollmentCode.focus();
  }

  async function removeMfaFactor(factorId) {
    const factor = verifiedTotpFactors.find((item) => item.id === factorId);
    if (!factor || !window.confirm(`Remove ${factor.friendly_name || "this authenticator"}?`)) return;
    setBusy(true);
    try {
      await runMfaGate(async () => {
        const { error } = await client.auth.mfa.unenroll({ factorId });
        if (error) throw error;
        await loadVerifiedTotpFactors();
        setStatus(accountMfaStatus, "Authenticator app removed.");
      });
    } catch (error) {
      console.error("Could not remove the Handy authenticator factor.", error);
      setStatus(accountMfaStatus, `Authenticator could not be removed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  function setAccountTab(tabName, focus = false) {
    let activeTab = null;
    accountTabButtons.forEach((tab) => {
      const active = tab.dataset.accountTab === tabName;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !active;
      if (active) activeTab = tab;
    });
    if (focus) activeTab?.focus();
  }

  function clearSyncConflict() {
    pendingSyncChoice = null;
    pendingTripMerge = null;
    pendingSettingsMerge = null;
    pendingConflictChoice = null;
    if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
    if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
    if (accountSyncConflictActions) accountSyncConflictActions.hidden = false;
    if (accountTripMergeReview) accountTripMergeReview.hidden = true;
    if (accountSettingsMergeReview) accountSettingsMergeReview.hidden = true;
    accountSyncConflict.hidden = true;
  }

  function lastSyncStorageKey() {
    return `handy-last-sync:${user.id}`;
  }

  function premiumVerificationStorageKey() {
    return `handy-premium-verified:${user.id}`;
  }

  function recordPremiumVerifiedAt() {
    const timestamp = new Date().toISOString();
    try {
      localStorage.setItem(premiumVerificationStorageKey(), timestamp);
    } catch (error) {
      console.error("Could not save the Premium verification time.", error);
    }
    renderPremiumVerification();
  }

  function recordPremiumVerificationFailure() {
    if (!accountProLastVerified) return;
    accountProLastVerified.textContent = `Last verification failed: ${new Date().toLocaleString()}.`;
  }

  function renderPremiumVerification() {
    if (!accountProLastVerified) return;
    if (!user) {
      accountProLastVerified.textContent = "Premium status not verified yet.";
      return;
    }
    try {
      const timestamp = localStorage.getItem(premiumVerificationStorageKey());
      const date = timestamp ? new Date(timestamp) : null;
      accountProLastVerified.textContent = date && Number.isFinite(date.getTime())
        ? `Last successfully verified: ${date.toLocaleString()}.`
        : "Premium status not verified yet.";
    } catch (error) {
      console.error("Could not read the Premium verification time.", error);
      accountProLastVerified.textContent = "Premium verification time is unavailable on this device.";
    }
  }

  function syncDeviceIdStorageKey() {
    return "handy-sync-device-id";
  }

  function getSyncDeviceId() {
    try {
      let deviceId = localStorage.getItem(syncDeviceIdStorageKey());
      if (!deviceId) {
        deviceId = typeof crypto?.randomUUID === "function"
          ? crypto.randomUUID()
          : `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(syncDeviceIdStorageKey(), deviceId);
      }
      return deviceId;
    } catch (error) {
      console.error("Could not establish the Handy device identity.", error);
      return "this-browser";
    }
  }

  function syncAuditStorageKey() {
    return `handy-sync-audit:${user?.id || "signed-out"}`;
  }

  function readSyncAudit() {
    try {
      const stored = localStorage.getItem(syncAuditStorageKey());
      if (!stored) return [];
      const entries = JSON.parse(stored);
      return Array.isArray(entries) ? entries.slice(0, 20) : [];
    } catch (error) {
      console.error("Could not read Handy sync activity.", error);
      return [];
    }
  }

  function renderSyncAudit() {
    if (!accountSyncAuditList) return;
    accountSyncAuditList.replaceChildren();
    const entries = readSyncAudit();
    if (!entries.length) {
      const item = document.createElement("li");
      item.textContent = "No sync activity recorded on this device.";
      accountSyncAuditList.append(item);
      if (accountClearSyncAudit) accountClearSyncAudit.disabled = true;
      return;
    }
    if (accountClearSyncAudit) accountClearSyncAudit.disabled = false;
    entries.forEach((entry) => {
      const item = document.createElement("li");
      const timestamp = new Date(entry.createdAt);
      const time = Number.isFinite(timestamp.getTime()) ? timestamp.toLocaleString() : "Time unavailable";
      const deviceLabel = entry.deviceId && entry.deviceId !== "this-browser"
        ? `Device ${entry.deviceId.slice(0, 8)}`
        : "This device";
      item.textContent = `${time} · ${deviceLabel} · ${entry.status}: ${entry.message}`;
      accountSyncAuditList.append(item);
    });
  }

  function recordSyncAudit(type, status, message) {
    if (!user) return;
    try {
      const entries = readSyncAudit();
      entries.unshift({
        id: typeof crypto?.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type,
        status,
        message,
        deviceId: getSyncDeviceId(),
        createdAt: new Date().toISOString()
      });
      localStorage.setItem(syncAuditStorageKey(), JSON.stringify(entries.slice(0, 20)));
      renderSyncAudit();
    } catch (error) {
      console.error("Could not record Handy sync activity.", error);
    }
  }

  function renderSyncDeviceIdentity() {
    if (!accountDeviceIdentity) return;
    if (!user) {
      accountDeviceIdentity.textContent = "Device identity: unavailable.";
      return;
    }
    const deviceId = getSyncDeviceId();
    accountDeviceIdentity.textContent = `Device identity: ${deviceId === "this-browser"
      ? "this browser"
      : `this browser · ${deviceId.slice(0, 8)}`}`;
  }

  function getDeviceLabel() {
    const ua = navigator.userAgent || "";
    if (/EdgA?\/|Edg\//i.test(ua)) return "Edge";
    if (/Chrome\/|CriOS\//i.test(ua)) return "Chrome";
    if (/Firefox\//i.test(ua)) return "Firefox";
    if (/Safari\//i.test(ua)) return "Safari";
    return "Web browser";
  }

  async function registerDeviceSession() {
    if (!user || !client) return;
    const deviceId = getSyncDeviceId();
    const now = new Date().toISOString();
    try {
      await retryCloudRequest(
        () => client
          .from("handy_device_sessions")
          .upsert({
            user_id: user.id,
            device_id: deviceId,
            label: getDeviceLabel(),
            last_seen_at: now
          }, { onConflict: "user_id,device_id" }),
        (retryNumber) => setStatus(
          accountDeviceSessionStatus,
          `Retrying device session update (${retryNumber} of 3)…`
        )
      );
    } catch (error) {
      console.error("Could not register the Handy device session.", error);
      setStatus(
        accountDeviceSessionStatus,
        "Device activity could not be updated. Syncing can continue.",
        true
      );
    }
  }

  async function loadDeviceSessions() {
    if (!user || !client) return;
    try {
      const { data, error } = await retryCloudRequest(
        () => client
          .from("handy_device_sessions")
          .select("device_id, label, last_seen_at, last_sync_at, sign_out_after")
          .eq("user_id", user.id)
          .order("last_seen_at", { ascending: false })
      );
      if (error) throw error;
      const currentId = getSyncDeviceId();
      const rows = Array.isArray(data) ? data : [];
      const currentRow = rows.find((row) => row.device_id === currentId);
      if (currentRow?.sign_out_after) {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const accessToken = sessionData.session?.access_token;
        const tokenPayload = accessToken?.split(".")[1];
        let sessionIssuedAt = null;
        if (tokenPayload) {
          try {
            const base64 = tokenPayload.replace(/-/g, "+").replace(/_/g, "/");
            const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
            const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
            const claims = JSON.parse(new TextDecoder().decode(bytes));
            if (Number.isFinite(claims.iat)) sessionIssuedAt = claims.iat * 1000;
          } catch (error) {
            console.error("Could not verify the Handy session issue time.", error);
          }
        }
        const revokedAt = Date.parse(currentRow.sign_out_after);
        if (!sessionIssuedAt || !Number.isFinite(revokedAt) || revokedAt >= sessionIssuedAt) {
          setStatus(
            accountDeviceSessionStatus,
            "This device was signed out from another browser."
          );
          void handleSignOut({ scope: "local", force: true });
          return;
        }
      }
      accountDeviceSessionList?.replaceChildren();
      if (!rows.length) {
        const item = document.createElement("li");
        item.textContent = "No other device activity recorded.";
        accountDeviceSessionList?.append(item);
      } else {
        rows.forEach((row) => {
          const item = document.createElement("li");
          const seen = row.last_seen_at ? new Date(row.last_seen_at) : null;
          const seenText = seen && Number.isFinite(seen.getTime())
            ? seen.toLocaleString()
            : "activity time unavailable";
          const synced = row.last_sync_at ? new Date(row.last_sync_at) : null;
          const syncedText = synced && Number.isFinite(synced.getTime())
            ? ` · synced ${synced.toLocaleString()}`
            : "";
          item.textContent = `${row.label || "Web browser"}${row.device_id === currentId ? " — this device" : ""} · ${seenText}${syncedText}`;
          accountDeviceSessionList?.append(item);
        });
      }
    } catch (error) {
      console.error("Could not load Handy device sessions.", error);
      setStatus(
        accountDeviceSessionStatus,
        "Signed-in devices are unavailable.",
        true
      );
    }
  }

  async function updateCurrentDeviceSyncTime() {
    if (!user || !client) return;
    try {
      await client
        .from("handy_device_sessions")
        .upsert({
          user_id: user.id,
          device_id: getSyncDeviceId(),
          label: getDeviceLabel(),
          last_seen_at: new Date().toISOString(),
          last_sync_at: new Date().toISOString()
        }, { onConflict: "user_id,device_id" });
    } catch (error) {
      console.error("Could not update Handy device sync activity.", error);
    }
  }

  function startDeviceSessionTracking() {
    if (!user || !client) return;
    void registerDeviceSession();
    void loadDeviceSessions();
    if (deviceSessionTimer) window.clearInterval(deviceSessionTimer);
    deviceSessionTimer = window.setInterval(() => {
      void registerDeviceSession();
      void loadDeviceSessions();
    }, 60000);
  }

  function stopDeviceSessionTracking() {
    if (deviceSessionTimer) {
      window.clearInterval(deviceSessionTimer);
      deviceSessionTimer = null;
    }
  }

  function renderLastSyncedAt() {
    if (!user) {
      accountLastSynced.textContent = "Last synced on this device: Not yet.";
      return;
    }
    try {
      const timestamp = localStorage.getItem(lastSyncStorageKey());
      const date = timestamp ? new Date(timestamp) : null;
      accountLastSynced.textContent = date && Number.isFinite(date.getTime())
        ? `Last synced on this device: ${date.toLocaleString()}`
        : "Last synced on this device: Not yet.";
    } catch (error) {
      console.error("Could not read the last Handy sync time.", error);
      accountLastSynced.textContent = "Last sync time is unavailable on this device.";
    }
  }

  function getLastSyncedTimestamp() {
    if (!user) return { value: null, unavailable: false };
    try {
      return { value: localStorage.getItem(lastSyncStorageKey()), unavailable: false };
    } catch (error) {
      console.error("Could not read the last Handy sync time for conflict review.", error);
      return { value: null, unavailable: true };
    }
  }

  function formatSyncTimestamp(value, fallback) {
    const date = value ? new Date(value) : null;
    return date && Number.isFinite(date.getTime()) ? date.toLocaleString() : fallback;
  }

  function getSyncCopyCounts(state) {
    const trips = state?.["handy-travel-kit"]?.trips;
    return {
      trips: Array.isArray(trips) ? trips.length : 0,
      settings: state && typeof state === "object"
        ? Object.keys(state).filter((key) => key !== "handy-travel-kit").length
        : 0
    };
  }

  function getSyncTripLabel(trip) {
    if (typeof trip === "string") return trip;
    if (!trip || typeof trip !== "object") return "Saved trip";
    const name = typeof trip.name === "string" && trip.name.trim()
      ? trip.name.trim()
      : "Unnamed trip";
    const destination = typeof trip.destination === "string"
      ? trip.destination.trim()
      : "";
    return destination && destination !== name ? `${name} — ${destination}` : name;
  }

  function getSyncSettingDifferences(localState, cloudState) {
    const local = localState && typeof localState === "object" ? localState : {};
    const cloud = cloudState && typeof cloudState === "object" ? cloudState : {};
    const localDifferences = new Set();
    const cloudDifferences = new Set();
    const keys = new Set([...Object.keys(local), ...Object.keys(cloud)]);
    keys.delete("handy-travel-kit");

    keys.forEach((key) => {
      const localHasKey = Object.prototype.hasOwnProperty.call(local, key);
      const cloudHasKey = Object.prototype.hasOwnProperty.call(cloud, key);
      if (localHasKey && cloudHasKey && settingsMatch(local[key], cloud[key])) return;

      const label = settingGroupNames[key] || "Other settings";
      if (localHasKey) {
        localDifferences.add(
          `${label} — ${cloudHasKey ? "differs from cloud" : "only on this device"}`
        );
      }
      if (cloudHasKey) {
        cloudDifferences.add(
          `${label} — ${localHasKey ? "differs from this device" : "only in cloud"}`
        );
      }
    });

    const localTravelKit = local["handy-travel-kit"];
    const cloudTravelKit = cloud["handy-travel-kit"];
    if (!settingsMatch(localTravelKit?.activeId ?? null, cloudTravelKit?.activeId ?? null)) {
      if (localTravelKit) localDifferences.add("Active trip — differs from cloud");
      if (cloudTravelKit) cloudDifferences.add("Active trip — differs from this device");
    }

    return {
      local: [...localDifferences],
      cloud: [...cloudDifferences]
    };
  }

  function getSyncSettingLabel(key) {
    if (settingGroupNames[key]) return settingGroupNames[key];
    return key.replace(/^handy-/, "")
      .split(/[-_]/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  function getSettingsMergePlan(localState, cloudState) {
    const local = localState && typeof localState === "object" ? localState : {};
    const cloud = cloudState && typeof cloudState === "object" ? cloudState : {};
    const conflicts = [];
    const autoPreserved = [];
    const keys = new Set([...Object.keys(local), ...Object.keys(cloud)]);
    keys.delete("handy-travel-kit");

    keys.forEach((key) => {
      const localHasKey = Object.prototype.hasOwnProperty.call(local, key);
      const cloudHasKey = Object.prototype.hasOwnProperty.call(cloud, key);
      if (!localHasKey || !cloudHasKey) {
        autoPreserved.push({
          key,
          label: getSyncSettingLabel(key),
          source: localHasKey ? "device" : "cloud"
        });
        return;
      }
      if (!settingsMatch(local[key], cloud[key])) {
        conflicts.push({
          key,
          label: getSyncSettingLabel(key),
          choices: ["device", "cloud"]
        });
      }
    });

    let activeTripNeedsTripMerge = false;
    const localTravelKit = local["handy-travel-kit"];
    const cloudTravelKit = cloud["handy-travel-kit"];
    const localActiveId = localTravelKit?.activeId ?? null;
    const cloudActiveId = cloudTravelKit?.activeId ?? null;
    if (!settingsMatch(localActiveId, cloudActiveId)) {
      const localTrips = Array.isArray(localTravelKit?.trips) ? localTravelKit.trips : [];
      const cloudTrips = Array.isArray(cloudTravelKit?.trips) ? cloudTravelKit.trips : [];
      const isAvailableInBoth = (id) => id === null || (
        localTrips.some((trip) => trip.id === id)
        && cloudTrips.some((trip) => trip.id === id)
      );
      const choices = ["device", "cloud"].filter((choice) =>
        isAvailableInBoth(choice === "device" ? localActiveId : cloudActiveId)
      );
      if (choices.length) {
        conflicts.push({
          key: "active-trip",
          label: "Active trip",
          choices,
          isActiveTrip: true
        });
      } else {
        activeTripNeedsTripMerge = true;
      }
    }

    return { conflicts, autoPreserved, activeTripNeedsTripMerge };
  }

  function renderSyncConflictList(selector, items, emptyMessage) {
    const list = document.querySelector(selector);
    list.replaceChildren();
    (items.length ? items : [emptyMessage]).forEach((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    });
  }

  function renderSyncConflictComparison(localState, cloudRow) {
    const localCounts = getSyncCopyCounts(localState);
    const cloudCounts = getSyncCopyCounts(cloudRow.state);
    const lastSync = getLastSyncedTimestamp();
    const settingDifferences = getSyncSettingDifferences(localState, cloudRow.state);
    const localTrips = Array.isArray(localState?.["handy-travel-kit"]?.trips)
      ? localState["handy-travel-kit"].trips.map(getSyncTripLabel)
      : [];
    const cloudTrips = Array.isArray(cloudRow.state?.["handy-travel-kit"]?.trips)
      ? cloudRow.state["handy-travel-kit"].trips.map(getSyncTripLabel)
      : [];
    if (accountMergeTripsButton) {
      const localTripData = localState?.["handy-travel-kit"]?.trips || [];
      const cloudTripData = cloudRow.state?.["handy-travel-kit"]?.trips || [];
      accountMergeTripsButton.disabled = settingsMatch(localTripData, cloudTripData);
    }
    if (accountMergeSettingsButton) {
      const mergePlan = getSettingsMergePlan(localState, cloudRow.state);
      accountMergeSettingsButton.disabled =
        !mergePlan.conflicts.length && !mergePlan.autoPreserved.length;
    }
    document.querySelector("#accountDeviceCopyCounts").textContent =
      `Trips: ${localCounts.trips} · Other settings: ${localCounts.settings}`;
    document.querySelector("#accountDeviceCopySynced").textContent =
      `Last successful sync: ${formatSyncTimestamp(
        lastSync.value,
        lastSync.unavailable ? "Time unavailable" : "Not synced yet"
      )}. This device may have newer unsynced changes.`;
    document.querySelector("#accountCloudCopyCounts").textContent =
      `Trips: ${cloudCounts.trips} · Other settings: ${cloudCounts.settings}`;
    document.querySelector("#accountCloudCopyUpdated").textContent =
      `Cloud copy updated: ${formatSyncTimestamp(cloudRow.updated_at, "Time unavailable")}.`;
    renderSyncConflictList("#accountDeviceCopyTrips", localTrips, "No saved trips on this device.");
    renderSyncConflictList("#accountCloudCopyTrips", cloudTrips, "No saved trips in the cloud copy.");
    renderSyncConflictList(
      "#accountDeviceCopySettings",
      settingDifferences.local,
      "No settings differ from the cloud copy."
    );
    renderSyncConflictList(
      "#accountCloudCopySettings",
      settingDifferences.cloud,
      "No settings differ from this device."
    );
  }

  function recordLastSyncedAt() {
    const timestamp = new Date().toISOString();
    try {
      localStorage.setItem(lastSyncStorageKey(), timestamp);
      void updateCurrentDeviceSyncTime();
      recordSyncAudit("sync", "Synced", "Saved trips and settings were synced successfully.");
      renderLastSyncedAt();
      return null;
    } catch (error) {
      console.error("Could not save the last Handy sync time.", error);
      return error;
    }
  }

  function syncUndoStorageKey() {
    return `handy-sync-undo:${user.id}`;
  }

  function summarizeSyncChanges(beforeState, afterState) {
    const changes = [];
    const settingKeys = new Set([
      ...Object.keys(beforeState),
      ...Object.keys(afterState)
    ]);
    settingKeys.delete("handy-travel-kit");
    const changedSettings = [...settingKeys]
      .filter((key) => !settingsMatch(beforeState[key], afterState[key]))
      .map((key) => settingGroupNames[key] || key);
    if (changedSettings.length) {
      changes.push(`Settings changed: ${changedSettings.join(", ")}.`);
    }

    const beforeTrips = beforeState["handy-travel-kit"]?.trips || [];
    const afterTrips = afterState["handy-travel-kit"]?.trips || [];
    const beforeById = new Map(beforeTrips.map((trip) => [trip.id, trip]));
    const afterById = new Map(afterTrips.map((trip) => [trip.id, trip]));
    const added = afterTrips
      .filter((trip) => !beforeById.has(trip.id))
      .map(getSyncTripLabel);
    const removed = beforeTrips
      .filter((trip) => !afterById.has(trip.id))
      .map(getSyncTripLabel);
    const updated = afterTrips
      .filter((trip) => beforeById.has(trip.id) && !settingsMatch(beforeById.get(trip.id), trip))
      .map(getSyncTripLabel);
    if (added.length) changes.push(`Trips added: ${added.join(", ")}.`);
    if (updated.length) changes.push(`Trips updated: ${updated.join(", ")}.`);
    if (removed.length) changes.push(`Trips removed: ${removed.join(", ")}.`);
    return changes.length ? changes : ["No saved trips or settings changed."];
  }

  function renderSyncReceipt(record, undoStatus, undoAvailable = true) {
    syncUndoAvailable = undoAvailable;
    accountSyncReceipt.hidden = false;
    setAccountTab("sync");
    accountSyncReceiptSummary.textContent =
      `${record.action} · ${new Date(record.createdAt).toLocaleString()}.`;
    const renderChanges = (list, changes) => {
      list.replaceChildren();
      changes.forEach((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        list.append(item);
      });
    };
    renderChanges(accountSyncDeviceChanges, record.deviceChanges);
    renderChanges(accountSyncCloudChanges, record.cloudChanges);
    accountSyncUndoStatus.textContent = undoStatus;
    accountUndoLastSyncButton.hidden = !undoAvailable;
    accountUndoLastSyncButton.disabled = isBusy || !undoAvailable;
  }

  function stateHasOwnKey(state, key) {
    return Object.prototype.hasOwnProperty.call(state, key);
  }

  function stateKeyMatches(left, right, key) {
    return stateHasOwnKey(left, key) === stateHasOwnKey(right, key)
      && settingsMatch(left[key], right[key]);
  }

  function restoreStateKey(target, source, key) {
    if (stateHasOwnKey(source, key)) target[key] = source[key];
    else delete target[key];
  }

  function buildPartialSyncUndoState(currentState, beforeState, afterState) {
    const candidate = JSON.parse(JSON.stringify(currentState));
    const restored = [];
    const kept = [];
    const settingKeys = new Set([
      ...Object.keys(beforeState),
      ...Object.keys(afterState)
    ]);
    settingKeys.delete("handy-travel-kit");

    settingKeys.forEach((key) => {
      if (stateKeyMatches(beforeState, afterState, key)) return;
      if (stateKeyMatches(currentState, afterState, key)) {
        restoreStateKey(candidate, beforeState, key);
        restored.push(settingGroupNames[key] || key);
      } else if (!stateKeyMatches(currentState, beforeState, key)) {
        kept.push(`${settingGroupNames[key] || key} changed after sync`);
      }
    });

    const beforeHasTravelKit = stateHasOwnKey(beforeState, "handy-travel-kit");
    const afterHasTravelKit = stateHasOwnKey(afterState, "handy-travel-kit");
    const currentHasTravelKit = stateHasOwnKey(currentState, "handy-travel-kit");
    const beforeKit = beforeState["handy-travel-kit"];
    const afterKit = afterState["handy-travel-kit"];
    const currentKit = currentState["handy-travel-kit"];

    if (!beforeHasTravelKit || !afterHasTravelKit || !currentHasTravelKit) {
      if (!stateKeyMatches(beforeState, afterState, "handy-travel-kit")) {
        if (stateKeyMatches(currentState, afterState, "handy-travel-kit")) {
          restoreStateKey(candidate, beforeState, "handy-travel-kit");
          restored.push("Saved trips and active trip");
        } else if (!stateKeyMatches(currentState, beforeState, "handy-travel-kit")) {
          kept.push("Saved trips or active trip changed after sync");
        }
      }
    } else {
      const currentTrips = currentKit.trips || [];
      const workingTrips = [...currentTrips];
      const beforeTripsById = new Map((beforeKit.trips || []).map((trip) => [trip.id, trip]));
      const afterTripsById = new Map((afterKit.trips || []).map((trip) => [trip.id, trip]));
      const currentTripsById = new Map(currentTrips.map((trip) => [trip.id, trip]));
      const tripIds = new Set([...beforeTripsById.keys(), ...afterTripsById.keys()]);

      tripIds.forEach((id) => {
        const beforeTrip = beforeTripsById.get(id);
        const afterTrip = afterTripsById.get(id);
        if (settingsMatch(beforeTrip, afterTrip)) return;
        const currentTrip = currentTripsById.get(id);
        if (settingsMatch(currentTrip, afterTrip)) {
          const currentActiveId = currentKit.activeId ?? null;
          if (
            !beforeTrip
            && currentActiveId === id
            && currentActiveId !== (afterKit.activeId ?? null)
          ) {
            kept.push(`${getSyncTripLabel(afterTrip)} is active and will be kept`);
            return;
          }
          const tripIndex = workingTrips.findIndex((trip) => trip.id === id);
          if (tripIndex >= 0) workingTrips.splice(tripIndex, 1);
          if (beforeTrip) workingTrips.push(beforeTrip);
          restored.push(
            beforeTrip
              ? `Trip restored: ${getSyncTripLabel(beforeTrip)}`
              : `Trip removed: ${getSyncTripLabel(afterTrip)}`
          );
        } else if (!settingsMatch(currentTrip, beforeTrip)) {
          kept.push(`${getSyncTripLabel(currentTrip || afterTrip)} changed after sync`);
        }
      });

      const beforeActiveId = beforeKit.activeId ?? null;
      const afterActiveId = afterKit.activeId ?? null;
      let activeId = currentKit.activeId ?? null;
      if (beforeActiveId !== afterActiveId) {
        if (activeId === afterActiveId) {
          if (beforeActiveId === null || workingTrips.some((trip) => trip.id === beforeActiveId)) {
            activeId = beforeActiveId;
            restored.push("Active trip selection");
          } else {
            kept.push("Previous active trip is unavailable");
          }
        } else if (activeId !== beforeActiveId) {
          kept.push("Active trip selection changed after sync");
        }
      }
      if (activeId !== null && !workingTrips.some((trip) => trip.id === activeId)) {
        activeId = beforeActiveId !== null
          && workingTrips.some((trip) => trip.id === beforeActiveId)
          ? beforeActiveId
          : workingTrips[0]?.id || null;
      }

      candidate["handy-travel-kit"] = {
        ...currentKit,
        activeId,
        trips: workingTrips
      };
    }

    return {
      state: window.validateSettingsBackupData(candidate),
      restored,
      kept,
      hasChanges: !settingsMatch(candidate, currentState)
    };
  }

  function renderPartialSyncUndoReview(plan) {
    const renderList = (list, title, values) => {
      list.replaceChildren();
      const entries = values.length ? values : ["None"];
      entries.forEach((value) => {
        const item = document.createElement("li");
        item.textContent = `${title}: ${value}`;
        list.append(item);
      });
    };
    renderList(accountPartialDeviceRestore, "Will restore", plan.device.restored);
    renderList(accountPartialDeviceKeep, "Will keep", plan.device.kept);
    renderList(accountPartialCloudRestore, "Will restore", plan.cloud.restored);
    renderList(accountPartialCloudKeep, "Will keep", plan.cloud.kept);
    const restoredCount = plan.device.restored.length + plan.cloud.restored.length;
    accountPartialUndoSummary.textContent = plan.hasChanges
      ? `${restoredCount} sync-related item${restoredCount === 1 ? "" : "s"} can be restored. Any newer edits listed as “Will keep” stay unchanged.`
      : "No sync-related changes can be safely restored. Newer edits are left untouched.";
    accountConfirmPartialUndoButton.disabled = isBusy || !plan.hasChanges;
    accountPartialUndoReview.hidden = false;
    accountUndoLastSyncButton.textContent = "Review safe partial undo";
  }

  function buildPartialSyncUndoPlan(record, currentLocalState, cloudRow) {
    const currentCloudState = window.validateSettingsBackupData(cloudRow.state);
    const device = buildPartialSyncUndoState(
      currentLocalState,
      record.beforeLocal,
      record.afterLocal
    );
    const cloud = buildPartialSyncUndoState(
      currentCloudState,
      record.beforeCloud,
      record.afterCloud
    );
    return {
      record,
      currentLocalState,
      currentCloudState,
      device,
      cloud,
      hasChanges: device.hasChanges || cloud.hasChanges
    };
  }

  function readSyncUndoRecord() {
    if (!user) return null;
    const stored = localStorage.getItem(syncUndoStorageKey());
    if (!stored) return null;
    try {
      const record = JSON.parse(stored);
      if (
        !record
        || typeof record !== "object"
        || record.format !== "handy-cloud-sync-undo"
        || record.version !== 1
        || record.userId !== user.id
        || typeof record.action !== "string"
        || typeof record.createdAt !== "string"
        || !Number.isFinite(Date.parse(record.createdAt))
        || typeof record.expiresAt !== "string"
        || !Number.isFinite(Date.parse(record.expiresAt))
        || !Array.isArray(record.deviceChanges)
        || !Array.isArray(record.cloudChanges)
      ) throw new Error("The saved sync receipt is invalid.");

      if (Date.parse(record.expiresAt) <= Date.now()) {
        localStorage.removeItem(syncUndoStorageKey());
        return null;
      }

      return {
        ...record,
        beforeLocal: window.validateSettingsBackupData(record.beforeLocal),
        beforeCloud: window.validateSettingsBackupData(record.beforeCloud),
        afterLocal: window.validateSettingsBackupData(record.afterLocal),
        afterCloud: window.validateSettingsBackupData(record.afterCloud)
      };
    } catch (error) {
      try {
        localStorage.removeItem(syncUndoStorageKey());
      } catch (cleanupError) {
        console.error("Could not remove the invalid Handy sync receipt.", cleanupError);
      }
      throw new Error(`The saved sync receipt could not be used: ${error.message}`);
    }
  }

  function showSavedSyncReceipt() {
    pendingPartialSyncUndo = null;
    accountPartialUndoReview.hidden = true;
    accountUndoLastSyncButton.textContent = "Undo this sync";
    try {
      const record = readSyncUndoRecord();
      if (!record) {
        accountSyncReceipt.hidden = true;
        syncUndoAvailable = false;
        return;
      }
      renderSyncReceipt(
        record,
        "Undo is available for seven days, as long as neither copy has changed since this sync."
      );
    } catch (error) {
      console.error("Could not load the Handy sync receipt.", error);
      const unavailableRecord = {
        action: "Previous sync",
        createdAt: new Date().toISOString(),
        deviceChanges: ["Saved receipt is unavailable."],
        cloudChanges: ["Saved receipt is unavailable."]
      };
      renderSyncReceipt(unavailableRecord, error.message, false);
    }
  }

  function saveSyncUndoRecord({
    action,
    beforeLocal,
    beforeCloud,
    afterLocal,
    afterCloud
  }) {
    pendingPartialSyncUndo = null;
    accountPartialUndoReview.hidden = true;
    accountUndoLastSyncButton.textContent = "Undo this sync";
    try {
      const createdAt = new Date();
      const record = {
        format: "handy-cloud-sync-undo",
        version: 1,
        userId: user.id,
        action,
        createdAt: createdAt.toISOString(),
        expiresAt: new Date(createdAt.getTime() + syncUndoRetentionMs).toISOString(),
        beforeLocal: window.validateSettingsBackupData(beforeLocal),
        beforeCloud: window.validateSettingsBackupData(beforeCloud),
        afterLocal: window.validateSettingsBackupData(afterLocal),
        afterCloud: window.validateSettingsBackupData(afterCloud),
        deviceChanges: summarizeSyncChanges(beforeLocal, afterLocal),
        cloudChanges: summarizeSyncChanges(beforeCloud, afterCloud)
      };
      localStorage.setItem(syncUndoStorageKey(), JSON.stringify(record));
      recordSyncAudit("undo", "Available", `${action} sync receipt was saved for possible undo.`);
      renderSyncReceipt(
        record,
        "Undo is available for seven days, as long as neither copy has changed since this sync."
      );
      return true;
    } catch (error) {
      console.error("Could not save the Handy sync undo point.", error);
      try {
        localStorage.removeItem(syncUndoStorageKey());
      } catch (cleanupError) {
        console.error("Could not clear the outdated Handy sync undo point.", cleanupError);
      }
      const fallbackRecord = {
        action,
        createdAt: new Date().toISOString(),
        deviceChanges: ["Sync completed; device change details could not be saved."],
        cloudChanges: ["Sync completed; cloud change details could not be saved."]
      };
      renderSyncReceipt(
        fallbackRecord,
        "Undo could not be saved on this device. The device safety backup and cloud restore history are still available.",
        false
      );
      return false;
    }
  }

  function showSignedInView() {
    showAccountView("signed-in");
    accountTitle.textContent = "Your Handy account";
    setAccountTab("overview");
    clearSyncConflict();
    void loadSyncEncryptionStatus();
    startDeviceSessionTracking();
    if (typeof client?.channel === "function") {
      void readCloudStateRow().then(({ data: cloudRow }) => {
        if (cloudRow) startRemoteCloudAlerts(cloudRow);
      }).catch((error) => {
        console.error("Could not start Handy remote-change alerts.", error);
      });
    }
    if (cloudHistoryUserId !== user?.id) {
      cloudHistorySnapshots.clear();
      accountHistoryList.replaceChildren();
      accountHistoryPreview.hidden = true;
      pendingCloudHistoryPreviewId = null;
      setStatus(accountHistoryStatus, "");
      cloudHistoryUserId = user?.id || null;
    }
    renderLastSyncedAt();
    renderSyncDeviceIdentity();
    renderSyncAudit();
    renderPremiumVerification();
    showSavedSyncReceipt();
    accountSignedInEmail.textContent = user?.email
      ? `Signed in as ${user.email}`
      : "You are signed in.";
    setStatus(accountSignedInStatus, "");
    const syncModeText = document.querySelector("#accountSyncModeText");
    if (syncModeText) {
      if (premium) {
        syncModeText.textContent = "Premium automatically backs up saved trips and supported settings when you’re signed in.";
      } else {
        syncModeText.textContent = "Your trips and settings are saved on this device. Use Sync settings & trips to back them up to your account.";
      }
    }
    void loadBillingAvailability();
  }

  function clearRecoveryUrl() {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("code");
    window.history.replaceState(window.history.state, "", url);
  }

  async function renderCloudStateHistory(rows) {
    if (typeof window.validateSettingsBackupData !== "function") {
      throw new Error("Cloud backup validation is unavailable.");
    }
    cloudHistorySnapshots.clear();
    accountHistoryList.replaceChildren();
    let lockedEncryptedSnapshots = 0;

    for (const row of rows) {
      if (
        row?.id === undefined
        || row.id === null
        || typeof row.created_at !== "string"
        || !Number.isFinite(Date.parse(row.created_at))
      ) {
        throw new Error("A cloud restore point is invalid.");
      }
      const encrypted = isEncryptedSyncEnvelope(row.state);
      const state = encrypted
        ? syncEncryptionKey
          ? await decryptSyncEnvelope(row.state)
          : null
        : window.validateSettingsBackupData(row.state);
      if (encrypted && !state) lockedEncryptedSnapshots += 1;
      const snapshotId = String(row.id);
      cloudHistorySnapshots.set(snapshotId, {
        state,
        encrypted,
        userId: user.id,
        createdAt: row.created_at
      });

      const item = document.createElement("li");
      item.className = "account-history-item";
      const savedAt = new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short"
      }).format(new Date(row.created_at));
      const label = document.createElement("span");
      if (state) {
        const tripCount = state["handy-travel-kit"]?.trips?.length || 0;
        label.textContent = `${savedAt} - ${tripCount} saved trip${tripCount === 1 ? "" : "s"}`;
      } else {
        label.textContent = `${savedAt} - Encrypted version (unlock to preview)`;
      }
      const restoreButton = document.createElement("button");
      restoreButton.className = "account-secondary";
      restoreButton.type = "button";
      restoreButton.dataset.cloudHistoryId = snapshotId;
      restoreButton.dataset.requiresUnlock = String(!state);
      restoreButton.textContent = state ? "Preview" : "Unlock to preview";
      restoreButton.disabled = isBusy || !state;
      item.append(label, restoreButton);
      accountHistoryList.append(item);
    }

    setStatus(
      accountHistoryStatus,
      rows.length
        ? `${rows.length} previous cloud version${rows.length === 1 ? "" : "s"} available.${
          lockedEncryptedSnapshots
            ? ` Unlock encrypted sync, then load history again to preview ${lockedEncryptedSnapshots} encrypted version${lockedEncryptedSnapshots === 1 ? "" : "s"}.`
            : ""
        }`
        : "No previous cloud versions yet. A version is saved when synced data changes."
    );
  }

  function previewCloudStateHistory(snapshotId) {
    const snapshot = cloudHistorySnapshots.get(snapshotId);
    if (!snapshot || snapshot.userId !== user?.id) {
      setStatus(accountHistoryStatus, "This cloud restore point is no longer available. Reload the list and try again.", true);
      return;
    }
    if (!snapshot.state) {
      setStatus(
        accountHistoryStatus,
        "Unlock encrypted sync, then load history again to preview this version.",
        true
      );
      return;
    }

    pendingCloudHistoryPreviewId = snapshotId;
    pendingRestoreConfirmed = false;
    if (accountConfirmHistoryRestore) accountConfirmHistoryRestore.textContent = "Restore this version";
    accountHistoryPreviewDate.textContent = `Saved ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(snapshot.createdAt))}.`;
    accountHistoryPreviewTrips.replaceChildren();
    const trips = snapshot.state["handy-travel-kit"]?.trips || [];
    if (trips.length) {
      trips.forEach((trip) => {
        const item = document.createElement("li");
        item.textContent = getSyncTripLabel(trip);
        accountHistoryPreviewTrips.append(item);
      });
    } else {
      const item = document.createElement("li");
      item.textContent = "No saved trips in this version.";
      accountHistoryPreviewTrips.append(item);
    }

    const includedSettings = Object.keys(snapshot.state)
      .filter((key) => key !== "handy-travel-kit")
      .map((key) => settingGroupNames[key] || "Other settings");
    accountHistoryPreviewSettings.textContent = includedSettings.length
      ? [...new Set(includedSettings)].join(", ")
      : "No other backed-up settings in this version.";
    accountHistoryPreview.hidden = false;
    accountHistoryPreviewTitle.focus();
  }

  function closeCloudStateHistoryPreview() {
    pendingCloudHistoryPreviewId = null;
    pendingRestoreConfirmed = false;
    if (accountConfirmHistoryRestore) {
      accountConfirmHistoryRestore.textContent = "Restore this version";
    }
    accountHistoryPreview.hidden = true;
  }

  async function loadCloudStateHistory() {
    if (isBusy || !client || !user) return;
    setBusy(true);
    cloudHistorySnapshots.clear();
    accountHistoryList.replaceChildren();
    closeCloudStateHistoryPreview();
    setStatus(accountHistoryStatus, "Loading previous cloud versions…");
    try {
      const { data, error } = await client
        .from("handy_user_state_history")
        .select("id, state, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(5);
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error("Cloud restore history returned an invalid response.");
      await renderCloudStateHistory(data);
    } catch (error) {
      console.error("Could not load Handy cloud restore history.", error);
      cloudHistorySnapshots.clear();
      accountHistoryList.replaceChildren();
      closeCloudStateHistoryPreview();
      setStatus(accountHistoryStatus, `Could not load cloud restore history: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function encryptLegacyCloudStateHistory() {
    if (isBusy || !client || !user) return;
    if (!syncEncryptionEnabled || !syncEncryptionKey) {
      setStatus(accountHistoryStatus, "Unlock encrypted sync before encrypting previous versions.", true);
      return;
    }
    if (typeof window.validateSettingsBackupData !== "function") {
      setStatus(accountHistoryStatus, "Cloud backup validation is unavailable.", true);
      return;
    }

    setBusy(true);
    setStatus(accountHistoryStatus, "Encrypting and verifying previous cloud versions…");
    let rows = null;
    let legacyCount = 0;
    let convertedCount = 0;
    try {
      const { data, error } = await client
        .from("handy_user_state_history")
        .select("id, state, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (error) throw error;
      if (!Array.isArray(data)) {
        throw new Error("Cloud restore history returned an invalid response.");
      }
      rows = data;
      const legacyRows = rows.filter((row) => !isEncryptedSyncEnvelope(row.state));
      legacyCount = legacyRows.length;
      if (!legacyCount) {
        await renderCloudStateHistory(rows);
        setStatus(accountHistoryStatus, "All previous cloud versions are already encrypted.");
        return;
      }

      for (const row of legacyRows) {
        const state = window.validateSettingsBackupData(row.state);
        const envelope = await encryptSyncState(state);
        const locallyVerifiedState = await decryptSyncEnvelope(envelope);
        if (!settingsMatch(state, locallyVerifiedState)) {
          throw new Error(`Could not verify encrypted restore point ${row.id} before saving it.`);
        }

        const { data: updatedRow, error: updateError } = await client
          .from("handy_user_state_history")
          .update({ state: envelope })
          .eq("user_id", user.id)
          .eq("id", row.id)
          .select("id, state")
          .maybeSingle();
        if (updateError) throw updateError;
        if (
          !updatedRow
          || String(updatedRow.id) !== String(row.id)
          || !isEncryptedSyncEnvelope(updatedRow.state)
        ) {
          throw new Error(`Cloud restore point ${row.id} was not saved as encrypted data.`);
        }
        const remotelyVerifiedState = await decryptSyncEnvelope(updatedRow.state);
        if (!settingsMatch(state, remotelyVerifiedState)) {
          throw new Error(`Could not verify encrypted restore point ${row.id} after saving it.`);
        }
        row.state = updatedRow.state;
        convertedCount += 1;
      }

      await renderCloudStateHistory(rows);
      setStatus(
        accountHistoryStatus,
        `Encrypted and verified ${convertedCount} previous cloud version${convertedCount === 1 ? "" : "s"}.`
      );
    } catch (error) {
      console.error("Could not encrypt Handy cloud restore history.", error);
      if (rows) {
        try {
          await renderCloudStateHistory(rows);
        } catch (renderError) {
          console.error("Could not refresh Handy cloud restore history after encryption.", renderError);
        }
      }
      const progress = legacyCount
        ? `Encrypted and verified ${convertedCount} of ${legacyCount} plaintext version${legacyCount === 1 ? "" : "s"}. `
        : "";
      setStatus(
        accountHistoryStatus,
        `${progress}Could not finish encrypting cloud restore history: ${error.message}`,
        true
      );
    } finally {
      setBusy(false);
    }
  }

  async function restoreCloudStateHistory(snapshotId) {
    if (isBusy) return;
    if (pendingCloudHistoryPreviewId !== snapshotId) {
      setStatus(accountHistoryStatus, "Preview a restore point before restoring it.", true);
      return;
    }
    const snapshot = cloudHistorySnapshots.get(snapshotId);
    if (!snapshot || snapshot.userId !== user?.id) {
      setStatus(accountHistoryStatus, "This cloud restore point is no longer available. Reload the list and try again.", true);
      return;
    }
    if (!snapshot.state || (snapshot.encrypted && !syncEncryptionKey)) {
      setStatus(
        accountHistoryStatus,
        "Unlock encrypted sync, then load history again before restoring this version.",
        true
      );
      return;
    }
    if (
      typeof window.readSettingsBackupData !== "function"
      || typeof window.restoreSettingsBackupData !== "function"
      || typeof window.validateSettingsBackupData !== "function"
    ) {
      setStatus(accountHistoryStatus, "Cloud restore is unavailable on this page.", true);
      return;
    }

    setBusy(true);
    let restoredLocalState = false;
    let reloadScheduled = false;
    try {
      const localState = window.readSettingsBackupData();
      const validatedState = window.validateSettingsBackupData(snapshot.state);
      const { data: cloudRow } = await readCloudStateRow();
      applySyncedLocalState(validatedState);
      restoredLocalState = true;
      try {
        await uploadCloudState(
          validatedState,
          cloudRow?.revision ?? null,
          cloudRow?.updated_at ?? null
        );
      } catch (error) {
        try {
          applySyncedLocalState(localState);
          restoredLocalState = false;
        } catch (rollbackError) {
          console.error("Could not restore local settings after a failed cloud restore.", rollbackError);
          throw new Error(
            `Cloud restore failed, and this device could not be rolled back: ${rollbackError.message}`
          );
        }
        throw error;
      }
      setStatus(accountHistoryStatus, "Cloud backup restored. Reloading…");
      closeCloudStateHistoryPreview();
      reloadScheduled = true;
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      console.error("Could not restore a Handy cloud backup.", error);
      setStatus(accountHistoryStatus, `Could not restore cloud backup: ${error.message}`, true);
      if (restoredLocalState) {
        setStatus(
          accountHistoryStatus,
          `Cloud restore failed and local settings may need a refresh: ${error.message}`,
          true
        );
      }
    } finally {
      if (!reloadScheduled) setBusy(false);
    }
  }

  function updateButton() {
    if (!button) return;
    button.textContent = user ? (premium ? "P" : "✓") : "A";
    button.setAttribute(
      "aria-label",
      user ? `Handy account signed in${user.email ? ` as ${user.email}` : ""}` : "Open Handy account"
    );
    updateProUI();
  }
  function updateProUI() {
    if (!accountProStatusText) return;
    const syncModeText = document.querySelector("#accountSyncModeText");
    if (premium) {
      const tierName = premiumTier === "lifetime"
        ? "Lifetime"
        : premiumTier === "yearly"
          ? "Yearly"
          : premiumTier === "monthly"
            ? "Monthly"
            : "Active";
      accountProStatusText.textContent = `${tierName} Premium is active on your account.`;
      if (syncModeText) {
        syncModeText.textContent = "Premium automatically backs up saved trips and supported settings when you’re signed in.";
      }
      if (accountProUpgradeSection) accountProUpgradeSection.hidden = true;
      if (accountPlanBadge) {
        accountPlanBadge.textContent = "PREMIUM";
        accountPlanBadge.dataset.plan = "pro";
      }
    } else {
      accountProStatusText.textContent = "You’re using Handy for free. No subscription is active.";
      if (syncModeText) {
        syncModeText.textContent = "Your trips and settings are saved on this device. Use Sync settings & trips to back them up to your account.";
      }
      if (accountProUpgradeSection) accountProUpgradeSection.hidden = false;
      if (accountPlanBadge) {
        accountPlanBadge.textContent = "FREE";
        delete accountPlanBadge.dataset.plan;
      }
    }
  }

  async function loadBillingAvailability() {
    if (!accountProCheckout || !user || premium) {
      billingAvailable = false;
      billingProvider = null;
      paymongoPublicKey = null;
      if (accountProCheckout) accountProCheckout.disabled = true;
      if (accountCheckoutHandoff) accountCheckoutHandoff.hidden = true;
      if (accountPaymongoDetails) accountPaymongoDetails.hidden = true;
      return;
    }

    const requestedUserId = user.id;
    accountProCheckout.disabled = true;
    accountProCheckout.textContent = "Checking checkout availability…";
    setStatus(
      accountProCheckoutStatus,
      checkoutReturnPending
        ? "Payment was submitted. Return to Handy and reopen Account to check the membership using your verified Handy email."
        : "Checking whether Premium checkout is available."
    );

    try {
      const paymongoResponse = await fetch("/api/billing/paymongo-status", {
        headers: { Accept: "application/json" }
      });
      if (!paymongoResponse.ok) {
        throw new Error(`PayMongo status returned HTTP ${paymongoResponse.status}.`);
      }
      const paymongoStatus = await paymongoResponse.json();
      if (
        typeof paymongoStatus?.available !== "boolean"
        || (paymongoStatus.available && typeof paymongoStatus.publicKey !== "string")
      ) {
        throw new Error("PayMongo status returned an invalid response.");
      }

      if (user?.id !== requestedUserId) return;
      if (paymongoStatus.available) {
        billingAvailable = true;
        billingProvider = "paymongo";
        paymongoPublicKey = paymongoStatus.publicKey;
      } else {
        const gumroadResponse = await fetch("/api/billing/gumroad-status", {
          headers: { Accept: "application/json" }
        });
        if (!gumroadResponse.ok) {
          throw new Error(`Billing status returned HTTP ${gumroadResponse.status}.`);
        }
        const gumroadStatus = await gumroadResponse.json();
        if (typeof gumroadStatus?.available !== "boolean") {
          throw new Error("Billing status returned an invalid response.");
        }
        billingAvailable = gumroadStatus.available;
        billingProvider = gumroadStatus.available ? "gumroad" : null;
        paymongoPublicKey = null;
      }

      accountProCheckout.disabled = isBusy || !billingAvailable;
      updateCheckoutHandoff();
      if (accountPaymongoDetails) {
        accountPaymongoDetails.hidden = billingProvider !== "paymongo";
        updatePaymongoPaymentFields();
      }
      accountProCheckout.textContent = billingAvailable
        ? billingProvider === "gumroad"
          ? "Continue to Gumroad"
          : "Continue to PayMongo test checkout"
        : "Checkout unavailable";
      if (!checkoutReturnPending) {
        setStatus(
          accountProCheckoutStatus,
          billingProvider === "paymongo"
            ? "PayMongo test checkout is ready. Test payments do not charge real money."
            : billingProvider === "gumroad"
              ? "You’ll continue to Gumroad. Confirm the price and payment options there before purchasing."
            : "Secure checkout is not available yet."
        );
      }
    } catch (error) {
      console.warn("Could not check Premium checkout availability.", error);
      if (user?.id !== requestedUserId) return;
      billingAvailable = false;
      billingProvider = null;
      paymongoPublicKey = null;
      if (accountCheckoutHandoff) accountCheckoutHandoff.hidden = true;
      if (accountPaymongoDetails) accountPaymongoDetails.hidden = true;
      accountProCheckout.disabled = true;
      accountProCheckout.textContent = "Checkout unavailable";
      setStatus(
        accountProCheckoutStatus,
        checkoutReturnPending
          ? "Payment was submitted. Return to Handy and reopen Account to check the membership using your verified Handy email."
          : "Secure checkout availability could not be checked. Please try again later.",
        true
      );
    }
  }

  function updateCheckoutHandoff() {
    if (!accountCheckoutHandoff || !accountCheckoutProvider || !accountCheckoutHandoffMessage) return;

    const handoff = billingProvider === "gumroad"
      ? {
        provider: "Gumroad",
        message: "Gumroad handles checkout and payment. Confirm the final price and available payment methods there. Use your verified Handy email; Handy does not collect your card details."
      }
      : billingProvider === "paymongo"
        ? {
          provider: "PayMongo test mode",
          message: "Choose a test payment method below. Test payments do not charge real money; never enter real card details."
        }
        : null;

    accountCheckoutHandoff.hidden = !billingAvailable || !handoff;
    if (!handoff) return;
    accountCheckoutProvider.textContent = handoff.provider;
    accountCheckoutHandoffMessage.textContent = handoff.message;
  }

  function updatePaymongoPaymentFields() {
    if (!accountPaymongoDetails) return;
    const showCardFields = billingProvider === "paymongo"
      && accountPremiumPaymentOption?.value === "subscription-card";
    if (accountCardDetails) accountCardDetails.hidden = !showCardFields;
    [accountCardNumber, accountCardExpiryMonth, accountCardExpiryYear, accountCardCvc]
      .forEach((input) => {
        if (input) {
          input.required = showCardFields;
          input.disabled = isBusy || billingProvider !== "paymongo";
        }
      });
    [accountPremiumPaymentOption, accountBillingFirstName, accountBillingLastName, accountBillingPhone]
      .forEach((input) => {
        if (input) input.disabled = isBusy || billingProvider !== "paymongo";
      });
  }

  async function createPaymongoPaymentMethod(paymentMethod, checkout, billingDetails) {
    const billing = {
      name: checkout.customer.name,
      email: checkout.customer.email,
      ...(checkout.customer.phone ? { phone: checkout.customer.phone } : {})
    };
    const attributes = { type: paymentMethod, billing };
    if (paymentMethod === "card") {
      attributes.details = {
        card_number: billingDetails.card.number,
        exp_month: billingDetails.card.expiryMonth,
        exp_year: billingDetails.card.expiryYear,
        cvc: billingDetails.card.cvc
      };
    }

    let response;
    try {
      response = await fetch("https://api.paymongo.com/v1/payment_methods", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${btoa(`${checkout.publicKey}:`)}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ data: { attributes } })
      });
    } catch (error) {
      console.error("Could not send payment details to PayMongo.", error);
      throw new Error("PayMongo could not receive the payment details. Please try again.");
    }

    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("PayMongo returned an invalid payment-method response.");
    }
    if (!response.ok || typeof result?.data?.id !== "string") {
      throw new Error("PayMongo could not authorize this payment method. Check the details or try another method.");
    }
    return result.data.id;
  }

  async function startPremiumCheckout() {
    if (!billingAvailable || isBusy) return;
    let selectedPayment = null;
    let billingDetails = null;
    if (billingProvider === "paymongo") {
      if (!accountPaymongoDetails || !accountPremiumPaymentOption) {
        setStatus(accountProCheckoutStatus, "Secure checkout is not available. Please try again later.", true);
        return;
      }

      selectedPayment = {
        "subscription-card": { flow: "subscription", paymentMethod: "card" },
        "subscription-maya": { flow: "subscription", paymentMethod: "paymaya" },
        "gcash-30-days": { flow: "gcash", paymentMethod: "gcash" }
      }[accountPremiumPaymentOption.value];
      if (!selectedPayment) {
        setStatus(accountProCheckoutStatus, "Select an available payment option.", true);
        return;
      }
      const requiredInputs = [
        accountBillingFirstName,
        accountBillingLastName,
        accountBillingPhone,
        ...(selectedPayment.paymentMethod === "card"
          ? [accountCardNumber, accountCardExpiryMonth, accountCardExpiryYear, accountCardCvc]
          : [])
      ].filter(Boolean);
      const invalidInput = requiredInputs.find((input) => !input.checkValidity());
      if (invalidInput) {
        invalidInput.reportValidity();
        return;
      }
      billingDetails = {
        firstName: accountBillingFirstName.value.trim(),
        lastName: accountBillingLastName.value.trim(),
        phone: accountBillingPhone.value.replace(/\s+/g, ""),
        ...(selectedPayment.paymentMethod === "card"
          ? {
            card: {
              number: accountCardNumber.value.replace(/\s+/g, ""),
              expiryMonth: Number(accountCardExpiryMonth.value),
              expiryYear: Number(accountCardExpiryYear.value),
              cvc: accountCardCvc.value
            }
          }
          : {})
      };
    }

    setBusy(true);
    setStatus(accountProCheckoutStatus, "Starting secure checkout…");
    try {
      await getCurrentUser();
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error("Your sign-in has expired. Sign in again to continue.");

      if (billingProvider === "gumroad") {
        const gumroadResponse = await fetch("/api/billing/gumroad-checkout", {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ plan: "monthly" })
        });
        const gumroadResult = await gumroadResponse.json();
        if (!gumroadResponse.ok) {
          if (gumroadResponse.status === 503) billingAvailable = false;
          throw new Error(gumroadResult?.error || "Secure checkout could not be started.");
        }
        if (typeof gumroadResult?.checkoutUrl !== "string") {
          throw new Error("Secure checkout returned an invalid destination.");
        }
        window.location.assign(gumroadResult.checkoutUrl);
        return;
      }

      if (billingProvider !== "paymongo" || !accountPaymongoDetails) {
        throw new Error("Secure checkout is not available. Please try again later.");
      }

      const response = await fetch("/api/billing/paymongo-checkout", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...selectedPayment,
          firstName: billingDetails.firstName,
          lastName: billingDetails.lastName,
          phone: billingDetails.phone
        })
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }
      if (!response.ok) {
        if (response.status === 503) billingAvailable = false;
        throw new Error(result?.error || "Secure checkout could not be started.");
      }
      if (
        typeof result?.paymentIntentId !== "string"
        || typeof result?.clientKey !== "string"
        || result?.publicKey !== paymongoPublicKey
        || result?.flow !== selectedPayment.flow
        || typeof result?.returnUrl !== "string"
        || !result?.customer
      ) {
        throw new Error("PayMongo returned invalid checkout details.");
      }

      const returnUrl = new URL(result.returnUrl);
      if (
        returnUrl.origin !== window.location.origin
        || returnUrl.pathname !== "/"
        || returnUrl.searchParams.get("billing") !== "return"
      ) {
        throw new Error("PayMongo returned an invalid return destination.");
      }

      const paymentMethodId = await createPaymongoPaymentMethod(
        selectedPayment.paymentMethod,
        result,
        billingDetails
      );
      const attachResponse = await fetch(
        `https://api.paymongo.com/v1/payment_intents/${encodeURIComponent(result.paymentIntentId)}/attach`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Basic ${btoa(`${result.publicKey}:`)}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            data: {
              attributes: {
                payment_method: paymentMethodId,
                client_key: result.clientKey,
                return_url: returnUrl.href
              }
            }
          })
        }
      );
      let attachResult;
      try {
        attachResult = await attachResponse.json();
      } catch {
        throw new Error("PayMongo returned an invalid payment response.");
      }
      if (!attachResponse.ok || typeof attachResult?.data?.attributes?.status !== "string") {
        throw new Error("PayMongo could not process this payment. Please try again.");
      }

      const intentAttributes = attachResult.data.attributes;
      if (intentAttributes.status === "awaiting_next_action") {
        const redirectUrl = intentAttributes.next_action?.redirect?.url;
        if (typeof redirectUrl !== "string" || new URL(redirectUrl).protocol !== "https:") {
          throw new Error("PayMongo returned an invalid payment redirect.");
        }
        window.location.assign(redirectUrl);
      } else if (intentAttributes.status === "succeeded" || intentAttributes.status === "processing") {
        setStatus(
          accountProCheckoutStatus,
          "Payment is processing. Handy Premium activates only after PayMongo confirms it; refresh your Premium status in a moment."
        );
      } else {
        throw new Error("Payment was not completed. Check the payment details and try again.");
      }
    } catch (error) {
      console.error("Could not start Handy Premium checkout.", error);
      setStatus(accountProCheckoutStatus, error.message || "Secure checkout could not be started.", true);
    } finally {
      if (accountCardNumber) accountCardNumber.value = "";
      if (accountCardExpiryMonth) accountCardExpiryMonth.value = "";
      if (accountCardExpiryYear) accountCardExpiryYear.value = "";
      if (accountCardCvc) accountCardCvc.value = "";
      setBusy(false);
    }
  }

  async function loadClient() {
    if (client) return;
    if (!url || !key) throw new Error("Account setup is not configured.");
    if (!window.supabase?.createClient) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "vendor/supabase.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error("Could not load Supabase."));
        document.head.append(script);
      });
    }
    if (!window.supabase?.createClient) throw new Error("Supabase is unavailable.");
    client = window.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    client.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user || null;
      window.setHandyTravelKitAccountScope?.(nextUser?.id || null);
      user = nextUser;
      if (!user) {
        pendingMfaContinuation = null;
        pendingMfaPreviousViewWasSignedIn = false;
      }
      if (typeof window.refreshHandyFeedbackAuth === "function") {
        window.refreshHandyFeedbackAuth();
      }
      if (!user) stopRemoteCloudAlerts();
      if (!user || user.id !== premiumUserId) {
        premium = false;
        premiumTier = "free";
      }
      if (cloudHistoryUserId && cloudHistoryUserId !== user?.id) {
        cloudHistorySnapshots.clear();
        accountHistoryList.replaceChildren();
        closeCloudStateHistoryPreview();
        setStatus(accountHistoryStatus, "");
        cloudHistoryUserId = null;
      }
      if (event === "PASSWORD_RECOVERY") {
        passwordRecoveryPending = true;
        if (accountModal && !accountModal.hidden) {
          showAccountView("recovery");
          setStatus(
            accountRecoveryStatus,
            user ? "" : "This reset link may be expired. Request a new password-reset link.",
            !user
          );
        }
      }
      updateButton();
    });
  }

  async function getCurrentUser() {
    await loadClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    user = data.session?.user || null;
    window.setHandyTravelKitAccountScope?.(user?.id || null);
    if (!user || user.id !== premiumUserId) {
      premium = false;
      premiumTier = "free";
    }
    updateButton();
    return user;
  }

  function requireSignedInUser() {
    if (!user) {
      throw new Error("Sign in with Account to manage a revocable trip link. Viewers do not need an account.");
    }
    return user;
  }

  window.isHandyPremium = function () {
    return Boolean(premium);
  };

  window.getHandyPackingTemplateSyncStatus = async function () {
    await loadClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const currentUser = data.session?.user || null;
    const userChanged = currentUser?.id !== user?.id;
    user = currentUser;
    if (!user || user.id !== premiumUserId) {
      premium = false;
      premiumTier = "free";
    }
    const premiumVerified = Boolean(user && premiumUserId === user.id);
    let pending = false;
    try {
      pending = user ? hasCloudSyncPending() : false;
    } catch (error) {
      console.warn("Could not read the cloud-sync pending status.", error);
      pending = true;
    }
    let lastSync = { value: null, unavailable: false };
    if (!userChanged) lastSync = getLastSyncedTimestamp();
    else if (user) {
      try {
        lastSync = {
          value: localStorage.getItem(`handy-last-sync:${user.id}`),
          unavailable: false
        };
      } catch (error) {
        lastSync = { value: null, unavailable: true };
      }
    }
    const templatesInAccountScope = Boolean(user && window.getHandyTravelKitStorageKeyForNotes?.()
      === `handy-travel-kit:account:${encodeURIComponent(user.id)}`);
    let templatesChangedAt = null;
    let templatesChangedAtUnavailable = false;
    if (templatesInAccountScope) {
      try {
        const scopeKey = window.getHandyTravelKitStorageKeyForNotes();
        templatesChangedAt = localStorage.getItem(`${scopeKey}:packing-templates-changed-at`);
        if (templatesChangedAt && !Number.isFinite(Date.parse(templatesChangedAt))) templatesChangedAt = null;
      } catch (storageError) {
        console.warn("Could not read local packing-template sync freshness.", storageError);
        templatesChangedAtUnavailable = true;
      }
    }
    const templatesChangedTime = templatesChangedAt ? Date.parse(templatesChangedAt) : null;
    const syncedTime = lastSync.value ? Date.parse(lastSync.value) : null;
    const templateChangesPending = Number.isFinite(templatesChangedTime)
      && (!Number.isFinite(syncedTime) || templatesChangedTime > syncedTime);
    return {
      signedIn: Boolean(user && client),
      accountId: user?.id || null,
      templatesInAccountScope,
      premium: Boolean(premiumVerified && premium),
      premiumVerified,
      conflict: Boolean(user && pendingSyncChoice),
      conflictUpdatedAt: pendingSyncChoice?.cloudUpdatedAt || null,
      pending: pending || templateChangesPending,
      templatesPending: templateChangesPending,
      templatesChangedAt,
      templatesChangedAtUnavailable,
      lastSyncedAt: lastSync.value,
      lastSyncUnavailable: lastSync.unavailable
    };
  };

  window.getHandyPremiumStatusForTripLimit = async function () {
    await loadClient();
    await getCurrentUser();
    if (!user) return { verified: true, isPremium: false };

    const userId = user.id;
    await loadProfile();
    const verified = premiumUserId === userId;
    return {
      verified,
      isPremium: verified && premium
    };
  };

  window.createHandySharedTripLink = async function (
    tripId,
    title,
    state,
    expirationDays
  ) {
    await getCurrentUser();
    const signedInUser = requireSignedInUser();

    const isPro = window.isHandyPremium();
    if (!isPro && expirationDays === null) {
      expirationDays = 7;
    }

    const allowedExpirations = [1, 7, 30, null];
    if (!allowedExpirations.includes(expirationDays)) {
      throw new Error("Choose a supported trip-link expiration.");
    }
    const expiresAt = expirationDays === null
      ? null
      : new Date(Date.now() + expirationDays * 86400000).toISOString();
    const shareToken = window.crypto.randomUUID().replaceAll("-", "");
    const { error } = await client.from("handy_shared_trips").upsert({
      owner_id: signedInUser.id,
      source_trip_id: tripId,
      share_token: shareToken,
      title,
      state,
      is_public: true,
      expires_at: expiresAt,
      updated_at: new Date().toISOString()
    }, { onConflict: "owner_id,source_trip_id" });
    if (error) throw error;
    const shareUrl = new URL("/", window.location.origin);
    shareUrl.searchParams.set("share", shareToken);
    return shareUrl.toString();
  };

  window.upsertHandySharedTripLink = async function (
    tripId,
    title,
    state,
    expirationDays = 7
  ) {
    await getCurrentUser();
    const signedInUser = requireSignedInUser();
    const isPro = window.isHandyPremium();
    if (!isPro && expirationDays === null) expirationDays = 7;
    if (![1, 7, 30, null].includes(expirationDays)) {
      throw new Error("Choose a supported trip-link expiration.");
    }

    const { data: existing, error: readError } = await client
      .from("handy_shared_trips")
      .select("share_token, expires_at, is_public")
      .eq("owner_id", signedInUser.id)
      .eq("source_trip_id", tripId)
      .maybeSingle();
    if (readError) throw readError;

    const now = Date.now();
    const currentExpiry = existing?.expires_at ? Date.parse(existing.expires_at) : null;
    const canUpdateExisting = Boolean(
      existing?.is_public
      && existing.share_token
      && (currentExpiry === null || (Number.isFinite(currentExpiry) && currentExpiry > now))
    );
    const shareToken = canUpdateExisting
      ? existing.share_token
      : window.crypto.randomUUID().replaceAll("-", "");
    const expiresAt = canUpdateExisting
      ? existing.expires_at
      : expirationDays === null
        ? null
        : new Date(now + expirationDays * 86400000).toISOString();
    const updatedAt = new Date().toISOString();

    if (canUpdateExisting) {
      const { data, error } = await client
        .from("handy_shared_trips")
        .update({ title, state, updated_at: updatedAt })
        .eq("owner_id", signedInUser.id)
        .eq("source_trip_id", tripId)
        .eq("share_token", shareToken)
        .eq("is_public", true)
        .select("share_token")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("The shared link changed. Try sharing the update again.");
    } else {
      const { error } = await client.from("handy_shared_trips").upsert({
        owner_id: signedInUser.id,
        source_trip_id: tripId,
        share_token: shareToken,
        title,
        state,
        is_public: true,
        expires_at: expiresAt,
        updated_at: updatedAt
      }, { onConflict: "owner_id,source_trip_id" });
      if (error) throw error;
    }

    const shareUrl = new URL("/", window.location.origin);
    shareUrl.searchParams.set("share", shareToken);
    return { url: shareUrl.toString(), updatedExisting: canUpdateExisting };
  };

  window.revokeHandySharedTripLink = async function (tripId) {
    await getCurrentUser();
    const signedInUser = requireSignedInUser();
    const { data, error } = await client
      .from("handy_shared_trips")
      .update({ is_public: false, updated_at: new Date().toISOString() })
      .eq("owner_id", signedInUser.id)
      .eq("source_trip_id", tripId)
      .eq("is_public", true)
      .select("id");
    if (error) throw error;
    return Boolean(data?.length);
  };

  window.getHandySharedTrip = async function (shareToken) {
    await loadClient();
    const { data, error } = await client.rpc(
      "get_shared_handy_trip",
      { p_share_token: shareToken }
    );
    if (error) throw error;
    return Array.isArray(data) ? data[0] || null : null;
  };

  function settingsMatch(left, right) {
    if (left === right) return true;
    if (Array.isArray(left) || Array.isArray(right)) {
      return Array.isArray(left)
        && Array.isArray(right)
        && left.length === right.length
        && left.every((value, index) => settingsMatch(value, right[index]));
    }
    if (
      !left || !right
      || typeof left !== "object"
      || typeof right !== "object"
    ) return false;
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key, index) =>
        key === rightKeys[index] && settingsMatch(left[key], right[key])
      );
  }

  function isRetryableCloudError(error) {
    const status = Number(error?.status || error?.statusCode);
    if (Number.isFinite(status) && status > 0) {
      return status === 408 || status === 429 || status >= 500;
    }
    return error instanceof TypeError
      || error?.name === "AuthRetryableFetchError"
      || /network|fetch|timeout|temporar|connection|offline/i.test(error?.message || "");
  }

  async function retryCloudRequest(operation, onRetry) {
    const retryDelays = [500, 1200];
    for (let attempt = 0; ; attempt += 1) {
      try {
        const result = await operation();
        if (result?.error) throw result.error;
        return result;
      } catch (error) {
        if (attempt >= retryDelays.length || !isRetryableCloudError(error)) throw error;
        onRetry?.(attempt + 2);
        await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
      }
    }
  }

  async function readCloudStateRow(onRetry) {
    const normalizeRead = async (readResult) => {
      if (!readResult?.data?.state || !isEncryptedSyncEnvelope(readResult.data.state)) {
        return readResult;
      }
      if (!syncEncryptionKey) {
        throw new Error("Encrypted sync is locked. Unlock with the account password or recovery phrase.");
      }
      const decryptedState = await decryptSyncEnvelope(readResult.data.state);
      return {
        ...readResult,
        data: {
          ...readResult.data,
          state: decryptedState
        }
      };
    };
    try {
      const result = await retryCloudRequest(
        () => client
          .from("handy_user_state")
          .select("state, updated_at, revision")
          .eq("user_id", user.id)
          .maybeSingle(),
        onRetry
      );
      return normalizeRead(result);
    } catch (error) {
      const missingRevisionColumn = error?.code === "42703"
        || error?.code === "PGRST204"
        || /column .*revision.*does not exist|revision.*not found/i.test(error?.message || "");
      if (!missingRevisionColumn) throw error;
      const result = await retryCloudRequest(
        () => client
          .from("handy_user_state")
          .select("state, updated_at")
          .eq("user_id", user.id)
          .maybeSingle(),
        onRetry
      );
      return normalizeRead(result);
    }
  }

  function hideRemoteChangeNotice() {
    remoteChangeNotice = null;
    if (accountRemoteChangeNotice) accountRemoteChangeNotice.hidden = true;
  }

  function showRemoteChangeNotice(cloudRow) {
    remoteChangeNotice = cloudRow;
    if (accountRemoteChangeNotice) accountRemoteChangeNotice.hidden = false;
    setAccountTab("sync");
    recordSyncAudit(
      "remote-change",
      "Alert",
      "Another device changed the cloud copy. Local data was left unchanged."
    );
    setStatus(
      accountSignedInStatus,
      "Alert — another device changed the cloud copy. Review the cloud change before syncing."
    );
  }

  async function handleRemoteCloudChange(cloudRow) {
    if (!user || !client || pendingSyncChoice) return;
    const revision = cloudRow?.revision || null;
    const updatedAt = cloudRow?.updated_at || null;
    if (
      (revision && observedCloudRevision === revision)
      || (!revision && observedCloudRevision === updatedAt)
    ) return;
    observedCloudRevision = revision || updatedAt;
    try {
      const localState = window.readSettingsBackupData?.();
      if (!localState) return;
      const { data: latestCloudRow } = await readCloudStateRow();
      if (!latestCloudRow) return;
      if (settingsMatch(latestCloudRow.state, localState)) {
        hideRemoteChangeNotice();
        return;
      }
      showRemoteChangeNotice(latestCloudRow);
    } catch (error) {
      console.error("Could not review a remote Handy cloud change.", error);
    }
  }

  function pollRemoteCloudChanges() {
    if (!user || !client) return;
    void readCloudStateRow().then(({ data: cloudRow }) => {
      if (cloudRow) void handleRemoteCloudChange(cloudRow);
    }).catch((error) => {
      console.error("Could not poll for remote Handy cloud changes.", error);
    });
  }

  function stopRemoteCloudAlerts() {
    if (cloudChangeChannel) {
      try {
        if (typeof cloudChangeChannel.unsubscribe === "function") {
          cloudChangeChannel.unsubscribe();
        } else if (typeof client?.removeChannel === "function") {
          client.removeChannel(cloudChangeChannel);
        }
      } catch (error) {
        console.error("Could not stop Handy cloud-change alerts.", error);
      }
      cloudChangeChannel = null;
    }
    if (cloudChangePollTimer) {
      window.clearInterval(cloudChangePollTimer);
      cloudChangePollTimer = null;
    }
    hideRemoteChangeNotice();
  }

  function startRemoteCloudAlerts(initialCloudRow) {
    stopRemoteCloudAlerts();
    if (!user || !client) return;
    observedCloudRevision = initialCloudRow?.revision
      || initialCloudRow?.updated_at
      || null;
    cloudChangePollTimer = window.setInterval(pollRemoteCloudChanges, 30000);
    if (typeof client.channel !== "function") return;
    try {
      const channel = client.channel(`handy-user-state:${user.id}`);
      if (typeof channel.on !== "function") return;
      channel.on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "handy_user_state",
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          void handleRemoteCloudChange(payload?.new);
        }
      );
      if (typeof channel.subscribe === "function") {
        channel.subscribe();
      }
      cloudChangeChannel = channel;
    } catch (error) {
      console.error("Could not subscribe to Handy cloud changes.", error);
    }
  }

  const syncEncryptionIterations = 210000;

  function bytesToBase64(bytes) {
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }

  function textToBytes(text) {
    return new TextEncoder().encode(text);
  }

  function bytesToText(bytes) {
    return new TextDecoder().decode(bytes);
  }

  async function deriveEncryptionKey(secret, salt) {
    if (!crypto?.subtle) throw new Error("Encrypted sync is unavailable in this browser.");
    const baseKey = await crypto.subtle.importKey(
      "raw",
      textToBytes(secret),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt,
        iterations: syncEncryptionIterations,
        hash: "SHA-256"
      },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function wrapSyncKey(rawKey, secret) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappingKey = await deriveEncryptionKey(secret, salt);
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      wrappingKey,
      rawKey
    );
    return {
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext))
    };
  }

  async function unwrapSyncKey(wrap, secret) {
    const salt = base64ToBytes(wrap.salt);
    const iv = base64ToBytes(wrap.iv);
    const wrappingKey = await deriveEncryptionKey(secret, salt);
    const rawKey = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      wrappingKey,
      base64ToBytes(wrap.ciphertext)
    );
    return crypto.subtle.importKey(
      "raw",
      rawKey,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptSyncState(state) {
    if (!syncEncryptionKey) throw new Error("Encrypted sync is locked. Unlock it first.");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = textToBytes(JSON.stringify(state));
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      syncEncryptionKey,
      plaintext
    );
    return {
      format: "handy-encrypted-state",
      version: 1,
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext))
    };
  }

  async function decryptSyncEnvelope(envelope) {
    if (!syncEncryptionKey) throw new Error("Encrypted sync is locked. Unlock it first.");
    if (
      !envelope
      || envelope.format !== "handy-encrypted-state"
      || envelope.version !== 1
      || typeof envelope.iv !== "string"
      || typeof envelope.ciphertext !== "string"
    ) throw new Error("The encrypted cloud copy is invalid.");
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(envelope.iv) },
      syncEncryptionKey,
      base64ToBytes(envelope.ciphertext)
    );
    return window.validateSettingsBackupData(JSON.parse(bytesToText(new Uint8Array(plaintext))));
  }

  function isEncryptedSyncEnvelope(value) {
    return value?.format === "handy-encrypted-state";
  }

  function generateRecoveryPhrase() {
    const words = [
      "amber","anchor","apple","arrow","bamboo","beacon","birch","breeze","canyon","cedar","cobalt","coral",
      "dawn","delta","ember","falcon","forest","garden","harbor","honey","indigo","island","juniper","lantern",
      "maple","meadow","mint","moon","north","ocean","olive","orbit","pearl","pine","pixel","plume","prairie",
      "quartz","river","sage","solar","stone","summit","tiger","trail","velvet","violet","willow","winter"
    ];
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), (value) =>
      words[value % words.length]
    ).join(" ");
  }

  function syncUnlockLockStorageKey(method) {
    return `handy-sync-unlock-lock:${user?.id || "signed-out"}:${method}`;
  }

  function getSyncUnlockLock(method) {
    try {
      const stored = JSON.parse(localStorage.getItem(syncUnlockLockStorageKey(method)) || "null");
      if (!stored || !Number.isFinite(stored.failures) || !Number.isFinite(stored.lockedUntil)) {
        return { failures: 0, lockedUntil: 0 };
      }
      if (stored.lockedUntil <= Date.now()) {
        localStorage.removeItem(syncUnlockLockStorageKey(method));
        return { failures: 0, lockedUntil: 0 };
      }
      return stored;
    } catch {
      return { failures: 0, lockedUntil: 0 };
    }
  }

  function clearSyncUnlockLock(method) {
    try {
      localStorage.removeItem(syncUnlockLockStorageKey(method));
    } catch (error) {
      console.error("Could not clear the Handy sync unlock lockout.", error);
    }
  }

  function recordSyncUnlockFailure(method) {
    const previous = getSyncUnlockLock(method);
    const failures = previous.failures + 1;
    const lockForMs = failures >= 5 ? 15 * 60 * 1000 : 0;
    const lock = {
      failures,
      lockedUntil: lockForMs ? Date.now() + lockForMs : 0
    };
    try {
      localStorage.setItem(syncUnlockLockStorageKey(method), JSON.stringify(lock));
    } catch (error) {
      console.error("Could not save the Handy sync unlock lockout.", error);
    }
    recordSyncAudit("encryption", "Unlock failed", `${method} unlock attempt failed.`);
    return lock;
  }

  function requireSyncUnlockAvailable(method) {
    const lock = getSyncUnlockLock(method);
    if (lock.lockedUntil > Date.now()) {
      const minutes = Math.max(1, Math.ceil((lock.lockedUntil - Date.now()) / 60000));
      setStatus(
        accountSyncEncryptionStatus,
        `Too many failed ${method} unlock attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        true
      );
      return false;
    }
    return true;
  }

  async function loadSyncEncryptionStatus() {
    if (!user || !client) return;
    try {
      const { data, error } = await retryCloudRequest(
        () => client
          .from("handy_sync_encryption_keys")
          .select("password_wrap, recovery_wrap, key_version, created_at")
          .eq("user_id", user.id)
          .maybeSingle()
      );
      if (error) throw error;
      syncEncryptionStatusRow = data?.password_wrap || data?.recovery_wrap ? data : null;
      syncEncryptionEnabled = Boolean(syncEncryptionStatusRow);
      if (accountSyncEncryptionStatus) {
        accountSyncEncryptionStatus.textContent = syncEncryptionEnabled
          ? syncEncryptionKey
            ? "Encrypted sync is active and unlocked."
            : "Encrypted sync is enabled. Unlock with your account password or recovery phrase."
          : "Encrypted sync is not enabled.";
      }
      if (accountEnableEncryption) {
        accountEnableEncryption.disabled = syncEncryptionEnabled;
        accountEnableEncryption.textContent = syncEncryptionEnabled
          ? "Encryption already enabled"
          : "Enable encryption";
      }
    } catch (error) {
      const missingTable = error?.code === "PGRST205"
        || /handy_sync_encryption_keys|could not find the table/i.test(error?.message || "");
      if (!missingTable) console.error("Could not load encryption status.", error);
      syncEncryptionStatusRow = null;
      syncEncryptionEnabled = false;
      if (accountSyncEncryptionStatus) {
        accountSyncEncryptionStatus.textContent = missingTable
          ? "Encrypted sync migration not installed yet."
          : "Encryption status is unavailable.";
      }
    }
  }

  async function enableSyncEncryption() {
    if (!user || !client) return;
    const password = accountEncryptionPassword?.value || "";
    if (password.length < 8) {
      setStatus(accountSyncEncryptionStatus, "Enter your account password (at least 8 characters).", true);
      return;
    }
    if (!pendingSyncRecoveryPhrase) {
      const rawKey = crypto.getRandomValues(new Uint8Array(32));
      const recoveryPhrase = generateRecoveryPhrase();
      pendingSyncRecoveryPhrase = {
        rawKey,
        recoveryPhrase,
        password
      };
      if (accountEncryptionRecoveryOutput) {
        accountEncryptionRecoveryOutput.textContent =
          `Save this recovery phrase securely: ${recoveryPhrase}`;
        accountEncryptionRecoveryOutput.hidden = false;
      }
      if (accountEncryptionRecoveryConfirmField) {
        accountEncryptionRecoveryConfirmField.hidden = false;
      }
      if (accountEnableEncryption) accountEnableEncryption.textContent = "Confirm setup";
      setStatus(
        accountSyncEncryptionStatus,
        "Copy the recovery phrase, then confirm it below to enable encryption."
      );
      return;
    }
    if (
      accountEncryptionRecoveryConfirm?.value.trim()
      !== pendingSyncRecoveryPhrase.recoveryPhrase
    ) {
      setStatus(
        accountSyncEncryptionStatus,
        "The confirmation phrase does not match. Copy the exact generated phrase.",
        true
      );
      return;
    }
    setBusy(true);
    try {
      const rawKey = pendingSyncRecoveryPhrase.rawKey;
      const recoveryPhrase = pendingSyncRecoveryPhrase.recoveryPhrase;
      const password = pendingSyncRecoveryPhrase.password;
      syncEncryptionKey = await crypto.subtle.importKey(
        "raw",
        rawKey,
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
      );
      const passwordWrap = await wrapSyncKey(rawKey, password);
      const recoveryWrap = await wrapSyncKey(rawKey, recoveryPhrase);
      const { error } = await client
        .from("handy_sync_encryption_keys")
        .upsert({
          user_id: user.id,
          password_wrap: passwordWrap,
          recovery_wrap: recoveryWrap,
          key_version: 1
        }, { onConflict: "user_id" });
      if (error) throw error;

      syncEncryptionEnabled = true;
      syncEncryptionStatusRow = {
        password_wrap: passwordWrap,
        recovery_wrap: recoveryWrap,
        key_version: 1
      };
      if (accountEnableEncryption) {
        accountEnableEncryption.disabled = true;
        accountEnableEncryption.textContent = "Encryption already enabled";
      }
      if (accountEncryptionRecoveryOutput) {
        accountEncryptionRecoveryOutput.textContent =
          `Save this recovery phrase securely: ${recoveryPhrase}`;
        accountEncryptionRecoveryOutput.hidden = false;
      }
      if (accountEncryptionRecovery) accountEncryptionRecovery.value = recoveryPhrase;
      pendingSyncRecoveryPhrase = null;
      syncEncryptionRecoveryConfirmed = true;
      if (accountEncryptionRecoveryConfirmField) {
        accountEncryptionRecoveryConfirmField.hidden = true;
      }
      if (accountEncryptionRecoveryConfirm) accountEncryptionRecoveryConfirm.value = "";
      recordSyncAudit("encryption", "Enabled", "Encrypted cloud sync was enabled and recovery was confirmed.");
      setStatus(
        accountSyncEncryptionStatus,
        "Encrypted sync is active. Save the recovery phrase shown below."
      );
      await syncState();
    } catch (error) {
      console.error("Could not enable Handy encrypted sync.", error);
      syncEncryptionKey = null;
      setStatus(accountSyncEncryptionStatus, `Encryption setup failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function unlockSyncEncryptionWithPassword() {
    if (!syncEncryptionStatusRow) await loadSyncEncryptionStatus();
    if (!requireSyncUnlockAvailable("password")) return;
    const password = accountEncryptionPassword?.value || "";
    if (!password) {
      setStatus(accountSyncEncryptionStatus, "Enter the account password used for encrypted sync.", true);
      return;
    }
    setBusy(true);
    try {
      syncEncryptionKey = await unwrapSyncKey(syncEncryptionStatusRow.password_wrap, password);
      clearSyncUnlockLock("password");
      recordSyncAudit("encryption", "Unlocked", "Encrypted sync was unlocked with the account password.");
      setStatus(accountSyncEncryptionStatus, "Encrypted sync is active and unlocked.");
      await syncState();
    } catch (error) {
      syncEncryptionKey = null;
      const lock = recordSyncUnlockFailure("password");
      console.error("Could not unlock Handy encrypted sync.", error);
      setStatus(
        accountSyncEncryptionStatus,
        lock.lockedUntil > Date.now()
          ? "Too many failed password unlock attempts. Try again in 15 minutes."
          : "The password could not unlock encrypted sync. Try the recovery phrase.",
        true
      );
    } finally {
      setBusy(false);
    }
  }

  async function unlockSyncEncryptionWithRecovery() {
    if (!syncEncryptionStatusRow) await loadSyncEncryptionStatus();
    if (!requireSyncUnlockAvailable("recovery")) return;
    const recoveryPhrase = accountEncryptionRecovery?.value.trim() || "";
    if (!recoveryPhrase) {
      setStatus(accountSyncEncryptionStatus, "Enter the saved recovery phrase.", true);
      return;
    }
    setBusy(true);
    try {
      syncEncryptionKey = await unwrapSyncKey(syncEncryptionStatusRow.recovery_wrap, recoveryPhrase);
      clearSyncUnlockLock("recovery");
      recordSyncAudit("encryption", "Recovered", "Encrypted sync was unlocked with a recovery phrase.");
      setStatus(accountSyncEncryptionStatus, "Encrypted sync is active and unlocked.");
      await syncState();
    } catch (error) {
      syncEncryptionKey = null;
      const lock = recordSyncUnlockFailure("recovery");
      console.error("Could not unlock Handy encrypted sync with a recovery phrase.", error);
      setStatus(
        accountSyncEncryptionStatus,
        lock.lockedUntil > Date.now()
          ? "Too many failed recovery unlock attempts. Try again in 15 minutes."
          : "The recovery phrase could not unlock encrypted sync.",
        true
      );
    } finally {
      setBusy(false);
    }
  }

  function createCloudVersionConflictError() {
    const error = new Error(
      "The cloud copy changed while you were reviewing it. Nothing was overwritten; review the refreshed copies and try again."
    );
    error.code = "HANDY_CLOUD_VERSION_CONFLICT";
    return error;
  }

  function isCloudVersionConflict(error) {
    return error?.code === "HANDY_CLOUD_VERSION_CONFLICT";
  }

  async function uploadCloudState(state, expectedRevision, expectedUpdatedAt) {
    const stateToWrite = syncEncryptionEnabled
      ? await encryptSyncState(state)
      : state;
    const onRetry = (retryNumber) => {
      setStatus(
        accountSignedInStatus,
        `Connection interrupted. Retrying cloud backup (${retryNumber} of 3)…`
      );
      if (manualSyncInProgress && accountSyncButton) {
        accountSyncButton.textContent = `Retrying cloud backup (${retryNumber} of 3)…`;
      }
      if (pendingTravelKitAutoSync) {
        setTravelKitCloudStatus(
          `Trip is saved on this device. Retrying cloud backup (${retryNumber} of 3)…`
        );
      }
    };

    let writeResult;
    if (expectedRevision === null && expectedUpdatedAt === null) {
      try {
        writeResult = await retryCloudRequest(
          () => client
            .from("handy_user_state")
            .insert({ user_id: user.id, state: stateToWrite })
            .select("user_id")
            .maybeSingle(),
          onRetry
        );
      } catch (error) {
        if (error?.code === "23505" || Number(error?.status) === 409) {
          throw createCloudVersionConflictError();
        }
        throw error;
      }
    } else if (typeof expectedRevision === "string" && expectedRevision) {
      try {
        writeResult = await retryCloudRequest(
          () => client
            .from("handy_user_state")
            .update({
              state: stateToWrite,
              expected_revision: expectedRevision
            })
            .eq("user_id", user.id)
            .eq("revision", expectedRevision)
            .select("user_id, revision, updated_at")
            .maybeSingle(),
          onRetry
        );
      } catch (error) {
        if (error?.code === "40001" || Number(error?.status) === 409) {
          throw createCloudVersionConflictError();
        }
        throw error;
      }
    } else if (
      expectedRevision === null
      && typeof expectedUpdatedAt === "string"
      && Number.isFinite(Date.parse(expectedUpdatedAt))
    ) {
      try {
        writeResult = await retryCloudRequest(
          () => client
            .from("handy_user_state")
            .update({
              user_id: user.id,
              state: stateToWrite,
              updated_at: new Date().toISOString()
            })
            .eq("user_id", user.id)
            .eq("updated_at", expectedUpdatedAt)
            .select("user_id")
            .maybeSingle(),
          onRetry
        );
      } catch (error) {
        if (error?.code === "40001" || Number(error?.status) === 409) {
          throw createCloudVersionConflictError();
        }
        throw error;
      }
    } else {
      throw new Error("The cloud version could not be verified. Check the latest copy before syncing.");
    }
    if (!writeResult?.data) throw createCloudVersionConflictError();

    clearSyncConflict();
    hideRemoteChangeNotice();
    const writtenRevision = writeResult?.data?.revision;
    if (typeof writtenRevision === "string") observedCloudRevision = writtenRevision;
    const hadPendingTravelKitChanges = pendingTravelKitAutoSync;
    pendingTravelKitAutoSync = false;
    clearCloudSyncPending();
    const timestampError = recordLastSyncedAt();
    setTravelKitCloudStatus(
      hadPendingTravelKitChanges
        ? "Synced — trip changes are backed up to your Handy account."
        : "Synced — saved trips and settings are up to date."
    );
    setStatus(
      accountSignedInStatus,
      timestampError
        ? `Synced — trips and settings are backed up, but the last-sync time could not be saved: ${timestampError.message}`
        : "Synced — saved trips and settings are up to date."
    );
    return timestampError;
  }

  async function syncState({ automatic = false } = {}) {
    if (!client || !user) return;
    const state = window.readSettingsBackupData?.();
    if (!state) {
      throw new Error("Local settings could not be read.");
    }
    let cloudState;
    try {
      ({ data: cloudState } = await readCloudStateRow(
        (retryNumber) => {
          setStatus(
            accountSignedInStatus,
            `Connection interrupted. Retrying cloud check (${retryNumber} of 3)…`
          );
          if (manualSyncInProgress && accountSyncButton) {
            accountSyncButton.textContent = `Retrying cloud check (${retryNumber} of 3)…`;
          }
          if (automatic || pendingTravelKitAutoSync) {
            setTravelKitCloudStatus(
              `Trip is saved on this device. Retrying cloud check (${retryNumber} of 3)…`
            );
          }
        }
      ));
    } catch (readError) {
      console.error("Could not read Handy cloud settings.", readError);
      throw readError;
    }
    if (cloudState && !settingsMatch(cloudState.state, state)) {
      markCloudSyncPending(
        "Sync conflict: local changes are waiting while you choose which copy to keep."
      );
      recordSyncAudit(
        "sync",
        "Conflict",
        "The device copy and cloud copy differed and require a review."
      );
      pendingSyncChoice = {
        local: state,
        cloud: cloudState.state,
        cloudRevision: cloudState.revision ?? null,
        cloudUpdatedAt: cloudState.updated_at
      };
      renderSyncConflictComparison(state, cloudState);
      accountSyncConflict.hidden = false;
      setAccountTab("sync");
      setStatus(
        accountSignedInStatus,
          "Conflict — your cloud copy and this device differ. Choose which copy to keep; neither has changed yet."
      );
      if (automatic || pendingTravelKitAutoSync) {
        setTravelKitCloudStatus(
          "Trip changes are saved on this device. The cloud copy changed elsewhere; open Account to choose which copy to keep."
        );
      }
      return;
    }
    try {
      await uploadCloudState(
        state,
        cloudState?.revision ?? null,
        cloudState?.updated_at ?? null
      );
    } catch (error) {
      if (!isCloudVersionConflict(error)) throw error;
      const { data: latestCloudState } = await readCloudStateRow();
      if (!latestCloudState || settingsMatch(latestCloudState.state, state)) throw error;
      markCloudSyncPending(
        "Sync conflict: a newer cloud copy appeared while saving. Open Account to review it."
      );
      pendingSyncChoice = {
        local: state,
        cloud: latestCloudState.state,
        cloudRevision: latestCloudState.revision ?? null,
        cloudUpdatedAt: latestCloudState.updated_at
      };
      renderSyncConflictComparison(state, latestCloudState);
      accountSyncConflict.hidden = false;
      setAccountTab("sync");
      setStatus(
        accountSignedInStatus,
        "Conflict — the cloud copy changed during sync. Review the refreshed copies before choosing which one to keep."
      );
      if (automatic || pendingTravelKitAutoSync) {
        setTravelKitCloudStatus(
          "Trip changes are saved on this device. The cloud copy changed elsewhere; open Account to review the copies."
        );
      }
    }
  }

  function scheduleTravelKitCloudBackup(delay = 600) {
    if (travelKitSyncTimer) window.clearTimeout(travelKitSyncTimer);
    travelKitSyncTimer = window.setTimeout(() => {
      travelKitSyncTimer = null;
      void backupSavedTravelKitChanges();
    }, delay);
  }

  function downloadSyncConflictBackup(state, copyName) {
    if (
      typeof Blob !== "function"
      || typeof URL?.createObjectURL !== "function"
      || typeof document?.createElement !== "function"
    ) {
      recordSyncAudit(
        "backup",
        "Blocked",
        "Safety backup could not start because browser download support is unavailable."
      );
      throw new Error("Safety backup downloads are unavailable in this browser.");
    }
    if (typeof window.validateSettingsBackupData !== "function") {
      throw new Error("Conflict backup is unavailable.");
    }
    const exportedAt = new Date().toISOString();
    const backup = {
      format: "handy-settings-backup",
      version: 1,
      exportedAt,
      data: window.validateSettingsBackupData(state)
    };
    const fileName = `handy-${copyName}-copy-before-sync-${exportedAt.slice(0, 10)}.json`;
    const objectUrl = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" })
    );
    const download = document.createElement("a");
    download.href = objectUrl;
    download.download = fileName;
    document.body.append(download);
    try {
      download.click();
      recordSyncAudit(
        "backup",
        "Downloaded",
        `${copyName} safety backup download was requested.`
      );
    } finally {
      download.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }
    return fileName;
  }

  function renderTripMergeReview() {
    accountTripMergeConflicts.replaceChildren();
    pendingTripMerge.conflicts.forEach((conflict, index) => {
      const fieldset = document.createElement("fieldset");
      fieldset.className = "account-trip-merge-conflict";
      const legend = document.createElement("legend");
      legend.textContent = `Choose a version of ${getSyncTripLabel(conflict.local)}`;
      fieldset.append(legend);

      [
        ["device", "This device", conflict.local],
        ["cloud", "Cloud copy", conflict.cloud]
      ].forEach(([choice, labelText, trip]) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = `account-trip-merge-${index}`;
        input.value = choice;
        input.addEventListener("change", () => {
          pendingTripMerge.choices.set(conflict.id, choice);
          pendingTripMerge.canConfirm = pendingTripMerge.conflicts.every((item) =>
            pendingTripMerge.choices.has(item.id)
          );
          accountConfirmTripMergeButton.disabled = isBusy || !pendingTripMerge.canConfirm;
        });
        label.append(input, document.createTextNode(`${labelText}: ${getSyncTripLabel(trip)}`));
        fieldset.append(label);
      });

      accountTripMergeConflicts.append(fieldset);
    });
    accountTripMergeSummary.textContent = pendingTripMerge.conflicts.length
      ? `${pendingTripMerge.entries.length} trips will be retained. Choose a version for each of the ${pendingTripMerge.conflicts.length} trip${pendingTripMerge.conflicts.length === 1 ? "" : "s"} changed on both copies. Settings remain as they are on each copy.`
      : `${pendingTripMerge.entries.length} trips can be merged without a duplicate-trip conflict. Settings remain as they are on each copy.`;
    pendingTripMerge.canConfirm = pendingTripMerge.conflicts.length === 0;
    accountConfirmTripMergeButton.disabled = isBusy || !pendingTripMerge.canConfirm;
    accountTripMergeReview.hidden = false;
    accountSyncConflictActions.hidden = true;
  }

  function beginTripMergeReview() {
    if (isBusy || !pendingSyncChoice) return;
    try {
      if (typeof window.validateSettingsBackupData !== "function") {
        throw new Error("Trip merging is unavailable.");
      }
      const localState = window.validateSettingsBackupData(pendingSyncChoice.local);
      const cloudState = window.validateSettingsBackupData(pendingSyncChoice.cloud);
      const localTravelKit = localState["handy-travel-kit"] || { activeId: null, trips: [] };
      const cloudTravelKit = cloudState["handy-travel-kit"] || { activeId: null, trips: [] };
      const localTrips = localTravelKit.trips;
      const cloudTrips = cloudTravelKit.trips;
      const cloudById = new Map(cloudTrips.map((trip) => [trip.id, trip]));
      const localIds = new Set();
      const entries = localTrips.map((deviceTrip) => {
        localIds.add(deviceTrip.id);
        const cloudTrip = cloudById.get(deviceTrip.id);
        if (!cloudTrip || settingsMatch(deviceTrip, cloudTrip)) {
          return { id: deviceTrip.id, trip: deviceTrip };
        }
        return {
          id: deviceTrip.id,
          conflict: true,
          local: deviceTrip,
          cloud: cloudTrip
        };
      });
      cloudTrips.forEach((cloudTrip) => {
        if (!localIds.has(cloudTrip.id)) {
          entries.push({ id: cloudTrip.id, trip: cloudTrip });
        }
      });

      pendingTripMerge = {
        localState,
        cloudState,
        localTravelKit,
        cloudTravelKit,
        entries,
        conflicts: entries.filter((entry) => entry.conflict),
        choices: new Map(),
        canConfirm: false
      };
      pendingConflictChoice = null;
      if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
      if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
      renderTripMergeReview();
      setStatus(
        accountSignedInStatus,
        "Review duplicate trips, then confirm the merge. Settings will remain separate."
      );
    } catch (error) {
      console.error("Could not prepare a Handy trip merge.", error);
      setStatus(accountSignedInStatus, `Could not prepare trip merge: ${error.message}`, true);
    }
  }

  function cancelTripMergeReview() {
    pendingTripMerge = null;
    accountTripMergeConflicts.replaceChildren();
    accountTripMergeReview.hidden = true;
    accountSyncConflictActions.hidden = false;
    setStatus(accountSignedInStatus, "Trip merge cancelled. Neither copy was changed.");
  }

  function getSettingValuePreview(value) {
    const shorten = (text) => text.length > 72 ? `${text.slice(0, 69)}...` : text;
    if (value === null || value === undefined) return "Not set";
    if (typeof value === "string") return value.trim() ? shorten(value.trim()) : "Empty";
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    if (Array.isArray(value)) {
      if (!value.length) return "None";
      const labels = value.slice(0, 3).map((item) => {
        if (typeof item === "string" || typeof item === "number") return shorten(String(item));
        if (!item || typeof item !== "object") return "";
        const labelKey = ["name", "label", "title", "city", "code", "id"]
          .find((key) => typeof item[key] === "string" || typeof item[key] === "number");
        return labelKey ? shorten(String(item[labelKey])) : "";
      }).filter(Boolean);
      if (!labels.length) return `${value.length} saved item${value.length === 1 ? "" : "s"}`;
      const more = value.length > 3 ? `, +${value.length - 3} more` : "";
      return `${labels.join(", ")}${more}`;
    }
    if (typeof value === "object") {
      if (typeof value.from === "string" && typeof value.to === "string") {
        return `${value.from} to ${value.to}`;
      }
      const fields = Object.entries(value)
        .filter(([, fieldValue]) =>
          typeof fieldValue === "string"
          || typeof fieldValue === "number"
          || typeof fieldValue === "boolean"
        )
        .slice(0, 3)
        .map(([key, fieldValue]) => `${key}: ${shorten(String(fieldValue))}`);
      if (fields.length) return fields.join(", ");
      const fieldCount = Object.keys(value).length;
      return fieldCount ? `${fieldCount} saved field${fieldCount === 1 ? "" : "s"}` : "Empty";
    }
    return "Not set";
  }

  function renderSettingsMergeReview() {
    accountSettingsMergeGroups.replaceChildren();
    pendingSettingsMerge.plan.conflicts.forEach((conflict, index) => {
      const fieldset = document.createElement("fieldset");
      fieldset.className = "account-setting-merge-conflict";
      const legend = document.createElement("legend");
      legend.textContent = `Choose a copy for ${conflict.label}`;
      fieldset.append(legend);

      conflict.choices.forEach((choice) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "radio";
        input.name = `account-settings-merge-${index}`;
        input.value = choice;
        input.addEventListener("change", () => {
          pendingSettingsMerge.choices.set(conflict.key, choice);
          pendingSettingsMerge.canConfirm = pendingSettingsMerge.plan.conflicts.every((item) =>
            pendingSettingsMerge.choices.has(item.key)
          );
          accountConfirmSettingsMergeButton.disabled =
            isBusy || !pendingSettingsMerge.canConfirm;
        });

        const state = choice === "device"
          ? pendingSettingsMerge.localState
          : pendingSettingsMerge.cloudState;
        const copyLabel = choice === "device" ? "This device" : "Cloud copy";
        const choiceContent = document.createElement("span");
        choiceContent.className = "account-setting-choice-content";
        const choiceTitle = document.createElement("strong");
        choiceTitle.textContent = copyLabel;
        const valuePreview = document.createElement("span");
        valuePreview.className = "account-setting-value-preview";
        if (conflict.isActiveTrip) {
          const activeId = state["handy-travel-kit"]?.activeId ?? null;
          const trip = state["handy-travel-kit"]?.trips?.find((item) => item.id === activeId);
          valuePreview.textContent = activeId === null
            ? "no active trip"
            : trip ? getSyncTripLabel(trip) : "active trip unavailable";
          valuePreview.textContent = `Active trip: ${valuePreview.textContent}`;
        } else {
          valuePreview.textContent = `Current value: ${getSettingValuePreview(state[conflict.key])}`;
        }
        choiceContent.append(choiceTitle, valuePreview);
        label.append(input, choiceContent);
        fieldset.append(label);
      });

      accountSettingsMergeGroups.append(fieldset);
    });

    const summary = [];
    if (pendingSettingsMerge.plan.conflicts.length) {
      summary.push(
        `Choose a version for each of the ${pendingSettingsMerge.plan.conflicts.length} setting group${pendingSettingsMerge.plan.conflicts.length === 1 ? "" : "s"} that differ on both copies.`
      );
    } else {
      summary.push("No setting groups differ on both copies.");
    }
    if (pendingSettingsMerge.plan.autoPreserved.length) {
      summary.push(
        `Settings present on only one copy will be kept automatically: ${pendingSettingsMerge.plan.autoPreserved
          .map(({ label, source }) => `${label} (${source === "device" ? "this device" : "cloud"})`)
          .join(", ")}.`
      );
    }
    if (pendingSettingsMerge.plan.activeTripNeedsTripMerge) {
      summary.push("The active trip choice can be resolved after the trip lists are merged.");
    }
    summary.push("Trips are not changed by this action.");
    accountSettingsMergeSummary.textContent = summary.join(" ");
    pendingSettingsMerge.canConfirm = pendingSettingsMerge.plan.conflicts.length === 0;
    accountConfirmSettingsMergeButton.disabled = isBusy || !pendingSettingsMerge.canConfirm;
    accountSettingsMergeReview.hidden = false;
    accountSyncConflictActions.hidden = true;
  }

  function beginSettingsMergeReview() {
    if (isBusy || !pendingSyncChoice) return;
    try {
      if (typeof window.validateSettingsBackupData !== "function") {
        throw new Error("Settings merging is unavailable.");
      }
      const localState = window.validateSettingsBackupData(pendingSyncChoice.local);
      const cloudState = window.validateSettingsBackupData(pendingSyncChoice.cloud);
      pendingSettingsMerge = {
        localState,
        cloudState,
        plan: getSettingsMergePlan(localState, cloudState),
        choices: new Map(),
        canConfirm: false
      };
      pendingConflictChoice = null;
      if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
      if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
      renderSettingsMergeReview();
      setStatus(
        accountSignedInStatus,
        "Review the differing setting groups, then confirm. One-sided settings will be kept automatically."
      );
    } catch (error) {
      console.error("Could not prepare a Handy settings merge.", error);
      setStatus(accountSignedInStatus, `Could not prepare settings merge: ${error.message}`, true);
    }
  }

  function cancelSettingsMergeReview() {
    pendingSettingsMerge = null;
    accountSettingsMergeGroups.replaceChildren();
    accountSettingsMergeReview.hidden = true;
    accountSyncConflictActions.hidden = false;
    setStatus(accountSignedInStatus, "Settings merge cancelled. Neither copy was changed.");
  }

  async function commitConflictMerge({
    originalLocalState,
    originalCloudState,
    cloudRevision,
    cloudUpdatedAt,
    localMergedState,
    cloudMergedState,
    successMessage,
    successDetails,
    failureMessage,
    logMessage
  }) {
    setBusy(true);
    let safetyBackupFileName = "";
    let localStateApplied = false;
    try {
      safetyBackupFileName = downloadSyncConflictBackup(originalLocalState, "device");
      applySyncedLocalState(localMergedState);
      localStateApplied = true;
      const timestampError = await uploadCloudState(
        cloudMergedState,
        cloudRevision,
        cloudUpdatedAt
      );
      saveSyncUndoRecord({
        action: successMessage,
        beforeLocal: originalLocalState,
        beforeCloud: originalCloudState,
        afterLocal: localMergedState,
        afterCloud: cloudMergedState
      });
      const timestampNotice = timestampError
        ? ` Last-sync time could not be saved: ${timestampError.message}.`
        : "";
      setStatus(
        accountSignedInStatus,
        `${successMessage} Device backup downloaded: ${safetyBackupFileName}. ${successDetails}${timestampNotice} Sync receipt is below. Reloading…`
      );
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      let errorMessage = error.message;
      if (localStateApplied) {
        try {
          applySyncedLocalState(originalLocalState);
        } catch (rollbackError) {
          console.error("Could not roll back device settings after a failed conflict merge.", rollbackError);
          errorMessage += ` Device rollback also failed: ${rollbackError.message}. Restore the downloaded device backup.`;
        }
      }
      console.error(logMessage, error);
      if (isCloudVersionConflict(error)) {
        pendingConflictChoice = null;
        pendingTripMerge = null;
        pendingSettingsMerge = null;
        accountTripMergeReview.hidden = true;
        accountSettingsMergeReview.hidden = true;
        accountTripMergeConflicts.replaceChildren();
        accountSettingsMergeGroups.replaceChildren();
        accountSyncConflictActions.hidden = false;
        try {
          await syncState();
          setStatus(
            accountSignedInStatus,
            "The cloud copy changed during the merge. Review the refreshed copies before trying again."
          );
        } catch (refreshError) {
          console.error("Could not refresh the Handy sync conflict after a concurrent cloud change.", refreshError);
          errorMessage += ` The latest cloud copy could not be loaded: ${refreshError.message}`;
        }
      }
      setStatus(
        accountSignedInStatus,
        `${safetyBackupFileName ? `Device backup downloaded: ${safetyBackupFileName}. ` : ""}${failureMessage}: ${errorMessage}${isCloudVersionConflict(error) ? " Review the refreshed copies before trying again." : ""}`,
        true
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmTripMerge() {
    if (isBusy || !pendingTripMerge?.canConfirm || !pendingSyncChoice) return;
    try {
      const trips = pendingTripMerge.entries.map((entry) => {
        if (!entry.conflict) return entry.trip;
        return pendingTripMerge.choices.get(entry.id) === "device"
          ? entry.local
          : entry.cloud;
      });
      const mergeTravelKit = (travelKit) => {
        const activeId = travelKit.activeId === null
          || trips.some((trip) => trip.id === travelKit.activeId)
          ? travelKit.activeId
          : trips[0]?.id || null;
        return { ...travelKit, activeId, trips };
      };
      const localMergedState = window.validateSettingsBackupData({
        ...pendingTripMerge.localState,
        "handy-travel-kit": mergeTravelKit(pendingTripMerge.localTravelKit)
      });
      const cloudMergedState = window.validateSettingsBackupData({
        ...pendingTripMerge.cloudState,
        "handy-travel-kit": mergeTravelKit(pendingTripMerge.cloudTravelKit)
      });
      await commitConflictMerge({
        originalLocalState: pendingTripMerge.localState,
        originalCloudState: pendingTripMerge.cloudState,
        cloudRevision: pendingSyncChoice.cloudRevision,
        cloudUpdatedAt: pendingSyncChoice.cloudUpdatedAt,
        localMergedState,
        cloudMergedState,
        successMessage: "Trips merged.",
        successDetails: "Settings remain as they were on each copy.",
        failureMessage: "Trip merge failed",
        logMessage: "Could not merge Handy trips."
      });
    } catch (error) {
      console.error("Could not prepare Handy trip merge results.", error);
      setStatus(accountSignedInStatus, `Trip merge failed: ${error.message}`, true);
    }
  }

  async function confirmSettingsMerge() {
    if (isBusy || !pendingSettingsMerge?.canConfirm || !pendingSyncChoice) return;
    try {
      const { localState, cloudState, plan, choices } = pendingSettingsMerge;
      const localMerged = { ...localState };
      const cloudMerged = { ...cloudState };

      plan.autoPreserved.forEach(({ key, source }) => {
        if (source === "cloud") localMerged[key] = cloudState[key];
        else cloudMerged[key] = localState[key];
      });
      plan.conflicts.forEach((conflict) => {
        if (conflict.isActiveTrip) return;
        const source = choices.get(conflict.key);
        const value = source === "cloud" ? cloudState[conflict.key] : localState[conflict.key];
        localMerged[conflict.key] = value;
        cloudMerged[conflict.key] = value;
      });

      const activeTripConflict = plan.conflicts.find((conflict) => conflict.isActiveTrip);
      if (activeTripConflict) {
        const source = choices.get(activeTripConflict.key);
        const selectedState = source === "cloud" ? cloudState : localState;
        const activeId = selectedState["handy-travel-kit"]?.activeId ?? null;
        [localMerged, cloudMerged].forEach((state) => {
          const travelKit = state["handy-travel-kit"];
          if (!travelKit && activeId === null) return;
          state["handy-travel-kit"] = {
            ...(travelKit || { trips: [] }),
            activeId
          };
        });
      }

      const validatedLocalState = window.validateSettingsBackupData(localMerged);
      const validatedCloudState = window.validateSettingsBackupData(cloudMerged);
      const tripsRemainDifferent = !settingsMatch(
        validatedLocalState["handy-travel-kit"]?.trips || [],
        validatedCloudState["handy-travel-kit"]?.trips || []
      );
      const successDetails = tripsRemainDifferent || plan.activeTripNeedsTripMerge
        ? "One-sided settings were kept automatically. Trip lists and any unavailable active-trip choices remain unchanged."
        : "One-sided settings were kept automatically. Trips were not changed.";
      await commitConflictMerge({
        originalLocalState: localState,
        originalCloudState: cloudState,
        cloudRevision: pendingSyncChoice.cloudRevision,
        cloudUpdatedAt: pendingSyncChoice.cloudUpdatedAt,
        localMergedState: validatedLocalState,
        cloudMergedState: validatedCloudState,
        successMessage: "Settings merged.",
        successDetails,
        failureMessage: "Settings merge failed",
        logMessage: "Could not merge Handy settings."
      });
    } catch (error) {
      console.error("Could not prepare Handy settings merge results.", error);
      setStatus(accountSignedInStatus, `Settings merge failed: ${error.message}`, true);
    }
  }

  async function undoLastSync() {
    if (isBusy || !user || !client) return;
    let record;
    try {
      record = readSyncUndoRecord();
      if (!record) {
        accountSyncReceipt.hidden = true;
        syncUndoAvailable = false;
        setStatus(accountSignedInStatus, "There is no recent sync resolution to undo.");
        return;
      }
    } catch (error) {
      console.error("Could not read the Handy sync undo point.", error);
      accountSyncUndoStatus.textContent = error.message;
      return;
    }

    setBusy(true);
    let safetyBackupFileName = "";
    let localStateApplied = false;
    try {
      const currentLocalState = window.validateSettingsBackupData(
        window.readSettingsBackupData()
      );
      const requestedUserId = user.id;
      const { data: cloudRow } = await retryCloudRequest(
        () => client
          .from("handy_user_state")
          .select("state, updated_at, revision")
          .eq("user_id", requestedUserId)
          .maybeSingle()
      );
      if (user?.id !== requestedUserId) {
        throw new Error("The signed-in account changed. Sign in again before undoing this sync.");
      }
      if (
        !cloudRow
      ) {
        throw new Error("The cloud copy is unavailable. Neither copy was changed.");
      }
      if (
        !settingsMatch(currentLocalState, record.afterLocal)
        || !settingsMatch(cloudRow.state, record.afterCloud)
      ) {
        pendingPartialSyncUndo = buildPartialSyncUndoPlan(record, currentLocalState, cloudRow);
        renderPartialSyncUndoReview(pendingPartialSyncUndo);
        accountSyncUndoStatus.textContent =
          "Newer changes were detected. Review the safe parts that can be restored.";
        return;
      }

      safetyBackupFileName = downloadSyncConflictBackup(
        currentLocalState,
        "device-before-undo"
      );
      applySyncedLocalState(record.beforeLocal);
      localStateApplied = true;
      try {
        if (!settingsMatch(record.beforeCloud, cloudRow.state)) {
          await uploadCloudState(
            record.beforeCloud,
            cloudRow.revision ?? null,
            cloudRow.updated_at ?? null
          );
        } else {
          recordLastSyncedAt();
        }
      } catch (error) {
        try {
          applySyncedLocalState(currentLocalState);
          localStateApplied = false;
        } catch (rollbackError) {
          console.error("Could not restore device settings after a failed sync undo.", rollbackError);
          throw new Error(
            `Cloud rollback failed, and this device could not be rolled back: ${rollbackError.message}`
          );
        }
        throw error;
      }

      let cleanupNotice = "";
      try {
        localStorage.removeItem(syncUndoStorageKey());
      } catch (error) {
        console.error("Could not clear the used Handy sync undo point.", error);
        cleanupNotice = " The undo point could not be cleared from this device.";
      }
      if (cleanupNotice) {
        renderSyncReceipt(
          record,
          "Undo has already been applied. No further undo is available.",
          false
        );
      } else {
        accountSyncReceipt.hidden = true;
        syncUndoAvailable = false;
      }
      setStatus(
        accountSignedInStatus,
        `Sync undone. Your device safety backup was downloaded as ${safetyBackupFileName}.${cleanupNotice} Reloading to apply the restored data…`
      );
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      console.error("Could not undo the Handy sync.", error);
      const message = safetyBackupFileName
        ? `Undo failed. Device safety backup downloaded as ${safetyBackupFileName}. ${error.message}`
        : `Undo stopped before changing data: ${error.message}`;
      if (localStateApplied) {
        accountSyncUndoStatus.textContent =
          `${message} If the cloud copy changed, review Cloud restore history.`;
      } else {
        accountSyncUndoStatus.textContent = message;
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmPartialSyncUndo() {
    if (isBusy || !pendingPartialSyncUndo || !user || !client) return;
    const preview = pendingPartialSyncUndo;
    const requestedUserId = user.id;
    setBusy(true);
    let deviceBackupFileName = "";
    let cloudBackupFileName = "";
    let localStateApplied = false;
    try {
      const currentLocalState = window.validateSettingsBackupData(
        window.readSettingsBackupData()
      );
      const { data: cloudRow } = await retryCloudRequest(
        () => client
          .from("handy_user_state")
          .select("state, updated_at, revision")
          .eq("user_id", requestedUserId)
          .maybeSingle()
      );
      if (user?.id !== requestedUserId) {
        throw new Error("The signed-in account changed. Sign in again before applying this undo.");
      }
      if (!cloudRow) throw new Error("The cloud copy is unavailable. Neither copy was changed.");

      const currentCloudState = window.validateSettingsBackupData(cloudRow.state);
      if (
        !settingsMatch(currentLocalState, preview.currentLocalState)
        || !settingsMatch(currentCloudState, preview.currentCloudState)
      ) {
        pendingPartialSyncUndo = buildPartialSyncUndoPlan(
          preview.record,
          currentLocalState,
          cloudRow
        );
        renderPartialSyncUndoReview(pendingPartialSyncUndo);
        accountSyncUndoStatus.textContent =
          "A copy changed after this preview. Review the updated safe changes before applying.";
        return;
      }

      const freshPlan = buildPartialSyncUndoPlan(
        preview.record,
        currentLocalState,
        cloudRow
      );
      if (!freshPlan.hasChanges) {
        pendingPartialSyncUndo = freshPlan;
        renderPartialSyncUndoReview(freshPlan);
        accountSyncUndoStatus.textContent =
          "There are no sync-related changes left that can be safely restored.";
        return;
      }

      deviceBackupFileName = downloadSyncConflictBackup(
        currentLocalState,
        "device-before-partial-undo"
      );
      cloudBackupFileName = downloadSyncConflictBackup(
        currentCloudState,
        "cloud-before-partial-undo"
      );

      if (!settingsMatch(freshPlan.device.state, currentLocalState)) {
        applySyncedLocalState(freshPlan.device.state);
        localStateApplied = true;
      }
      let timestampError = null;
      try {
        if (!settingsMatch(freshPlan.cloud.state, currentCloudState)) {
          timestampError = await uploadCloudState(
            freshPlan.cloud.state,
            cloudRow.revision ?? null,
            cloudRow.updated_at ?? null
          );
        }
      } catch (error) {
        if (localStateApplied) {
          try {
            applySyncedLocalState(currentLocalState);
            localStateApplied = false;
          } catch (rollbackError) {
            console.error("Could not restore device settings after a failed partial sync undo.", rollbackError);
            throw new Error(
              `Cloud update failed, and this device could not be rolled back: ${rollbackError.message}`
            );
          }
        }
        throw error;
      }

      let cleanupNotice = "";
      try {
        localStorage.removeItem(syncUndoStorageKey());
      } catch (error) {
        console.error("Could not clear the used partial sync undo point.", error);
        cleanupNotice = " The undo point could not be cleared from this device.";
      }
      pendingPartialSyncUndo = null;
      accountPartialUndoReview.hidden = true;
      syncUndoAvailable = false;
      accountUndoLastSyncButton.hidden = true;
      accountUndoLastSyncButton.textContent = "Undo this sync";
      const keptChanges = [
        ...freshPlan.device.kept.map((change) => `device: ${change}`),
        ...freshPlan.cloud.kept.map((change) => `cloud: ${change}`)
      ];
      const keptNotice = keptChanges.length
        ? ` Newer changes kept: ${keptChanges.join("; ")}.`
        : " Newer changes were left untouched.";
      const timestampNotice = timestampError
        ? ` Last-sync time could not be saved: ${timestampError.message}.`
        : "";
      const completionMessage =
        `Safe parts of the sync were undone. Device backup: ${deviceBackupFileName}. Cloud backup: ${cloudBackupFileName}.${keptNotice}${timestampNotice}${cleanupNotice} Reloading…`;
      accountSyncUndoStatus.textContent =
        `Partial undo applied.${keptNotice}${timestampNotice}${cleanupNotice}`;
      setStatus(accountSignedInStatus, completionMessage);
      window.setTimeout(() => window.location.reload(), 500);
    } catch (error) {
      console.error("Could not apply a partial Handy sync undo.", error);
      const backups = [
        deviceBackupFileName && `Device backup: ${deviceBackupFileName}.`,
        cloudBackupFileName && `Cloud backup: ${cloudBackupFileName}.`
      ].filter(Boolean).join(" ");
      const message = `${backups ? `${backups} ` : ""}Partial undo failed: ${error.message}`;
      accountSyncUndoStatus.textContent = localStateApplied
        ? `${message} The device state was rolled back where possible.`
        : message;
    } finally {
      setBusy(false);
    }
  }

  function cancelPartialSyncUndo() {
    pendingPartialSyncUndo = null;
    accountPartialUndoReview.hidden = true;
    accountUndoLastSyncButton.textContent = "Undo this sync";
    setStatus(accountSignedInStatus, "Partial undo canceled. Neither copy was changed.");
  }

  async function backupSavedTravelKitChanges() {
    if (!pendingTravelKitAutoSync || !user || !client) return;
    if (isBusy || travelKitSyncInProgress) {
      scheduleTravelKitCloudBackup();
      return;
    }
    if (pendingSyncChoice) {
      setTravelKitCloudStatus(
        "Trip changes are saved on this device. Open Account to choose which copy to keep."
      );
      return;
    }

    travelKitSyncInProgress = true;
    setTravelKitCloudStatus("Trip saved on this device. Backing up to your Handy account…");
    try {
      await syncState({ automatic: true });
    } catch (error) {
      console.error("Automatic Handy trip backup failed.", error);
      setTravelKitCloudStatus(
        "Trip is safe on this device, but cloud backup could not finish after retries. Use Sync settings & trips to try again.",
        true
      );
    } finally {
      travelKitSyncInProgress = false;
    }
  }

  async function backupPendingSettingsChanges() {
    if (!hasCloudSyncPending() || !premium || !user || !client) return;
    if (isBusy || travelKitSyncInProgress) {
      scheduleSettingsCloudBackup();
      return;
    }
    if (pendingSyncChoice) {
      setTravelKitCloudStatus(
        "Sync conflict: open Account to choose which copy to keep."
      );
      setStatus(
        accountSignedInStatus,
        "Pending — a cloud conflict is waiting for your choice."
      );
      return;
    }
    setTravelKitCloudStatus("Pending — syncing local changes to your Handy account…");
    setStatus(accountSignedInStatus, "Pending — syncing saved trips and settings…");
    try {
      await syncState({ automatic: true });
      if (!pendingSyncChoice) {
        setStatus(accountSignedInStatus, "Synced — saved trips and settings are up to date.");
      }
    } catch (error) {
      console.error("Automatic Handy settings backup failed.", error);
      markCloudSyncPending(
        "Pending — changes are safe on this device, but cloud backup could not finish."
      );
      setStatus(
        accountSignedInStatus,
        "Pending — cloud backup could not finish. Use Sync settings & trips to try again.",
        true
      );
    }
  }

  window.addEventListener("handy:travel-kit-changed", () => {
    if (!premium) return;
    pendingTravelKitAutoSync = true;
    if (!user || !client) {
      setTravelKitCloudStatus(
        "Trip saved on this device. Open Account and sign in to enable automatic cloud backup."
      );
      return;
    }
    setTravelKitCloudStatus("Trip saved on this device. Backing up to your Handy account…");
    scheduleTravelKitCloudBackup();
  });

  window.addEventListener("online", () => {
    if (pendingTravelKitAutoSync && user && client) scheduleTravelKitCloudBackup(0);
    if (hasCloudSyncPending() && user && client) scheduleSettingsCloudBackup(0);
  });

  window.addEventListener("handy:settings-changed", () => {
    if (!user || !client) return;
    markCloudSyncPending("Pending — local changes are waiting for cloud sync.");
    setStatus(accountSignedInStatus, "Pending — local changes are waiting for cloud sync.");
    if (premium) scheduleSettingsCloudBackup();
  });

  async function resolveSyncConflict(choice) {
    if (isBusy || !pendingSyncChoice) return;
    if (choice !== "cancel" && pendingConflictChoice !== choice) {
      pendingConflictChoice = choice;
      const confirmedButton = choice === "restore-cloud"
        ? accountRestoreCloudButton
        : accountUploadLocalButton;
      if (confirmedButton) confirmedButton.textContent = "Confirm replacement";
      setStatus(
        accountSignedInStatus,
        choice === "restore-cloud"
          ? "Confirm: use the cloud copy and replace this device."
          : "Confirm: use this device and replace the cloud copy."
      );
      return;
    }
    const beforeLocalState = pendingSyncChoice.local;
    const beforeCloudState = pendingSyncChoice.cloud;
    setBusy(true);
    let safetyBackupFileName = "";
    try {
      if (choice === "restore-cloud") {
        const { data: latestCloudRow } = await readCloudStateRow();
        const cloudVersionMatches = typeof pendingSyncChoice.cloudRevision === "string"
          && pendingSyncChoice.cloudRevision
          ? latestCloudRow?.revision === pendingSyncChoice.cloudRevision
          : typeof pendingSyncChoice.cloudUpdatedAt === "string"
            && Number.isFinite(Date.parse(pendingSyncChoice.cloudUpdatedAt))
            && latestCloudRow?.updated_at === pendingSyncChoice.cloudUpdatedAt;
        if (
          !latestCloudRow
          || !cloudVersionMatches
          || !settingsMatch(latestCloudRow.state, beforeCloudState)
        ) {
          pendingConflictChoice = null;
          if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
          if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
          await syncState();
          setStatus(
            accountSignedInStatus,
            "The cloud copy changed while you were reviewing it. The comparison has been refreshed; review it before choosing again."
          );
          return;
        }
        if (typeof window.restoreSettingsBackupData !== "function") {
          throw new Error("Cloud restore is unavailable.");
        }
        safetyBackupFileName = downloadSyncConflictBackup(pendingSyncChoice.local, "device");
        applySyncedLocalState(pendingSyncChoice.cloud);
        clearSyncConflict();
        saveSyncUndoRecord({
          action: "Use cloud copy",
          beforeLocal: beforeLocalState,
          beforeCloud: beforeCloudState,
          afterLocal: beforeCloudState,
          afterCloud: beforeCloudState
        });
        const timestampError = recordLastSyncedAt();
        setStatus(
          accountSignedInStatus,
          `Cloud copy restored. Device backup downloaded: ${safetyBackupFileName}. Sync receipt is below. Reloading…`
        );
        if (timestampError) {
          setStatus(
            accountSignedInStatus,
            `Cloud copy restored and device backup downloaded: ${safetyBackupFileName}, but the last-sync time could not be saved: ${timestampError.message}`
          );
        }
        window.setTimeout(() => window.location.reload(), 500);
      } else if (choice === "upload-local") {
        safetyBackupFileName = downloadSyncConflictBackup(pendingSyncChoice.cloud, "cloud");
        const timestampError = await uploadCloudState(
          pendingSyncChoice.local,
          pendingSyncChoice.cloudRevision,
          pendingSyncChoice.cloudUpdatedAt
        );
        saveSyncUndoRecord({
          action: "Use this device",
          beforeLocal: beforeLocalState,
          beforeCloud: beforeCloudState,
          afterLocal: beforeLocalState,
          afterCloud: beforeLocalState
        });
        setStatus(
          accountSignedInStatus,
          `Device copy synced. Cloud backup downloaded: ${safetyBackupFileName}.${timestampError ? ` Last-sync time could not be saved: ${timestampError.message}` : ""} Sync receipt is below.`
        );
      } else {
        clearSyncConflict();
        if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
        if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
        setStatus(accountSignedInStatus, "Sync cancelled. Neither copy was changed.");
      }
    } catch (error) {
      if (!isCloudVersionConflict(error)) {
        console.error("Could not resolve the Handy sync conflict.", error);
      }
      if (isCloudVersionConflict(error)) {
        pendingConflictChoice = null;
        if (accountRestoreCloudButton) accountRestoreCloudButton.textContent = "Use cloud copy";
        if (accountUploadLocalButton) accountUploadLocalButton.textContent = "Use this device";
        try {
          await syncState();
          setStatus(
            accountSignedInStatus,
            "The cloud copy changed while you were reviewing it. The comparison has been refreshed; review it before choosing again."
          );
          return;
        } catch (refreshError) {
          console.error("Could not refresh the Handy sync conflict after a concurrent cloud change.", refreshError);
          setStatus(
            accountSignedInStatus,
            `Sync failed: ${error.message} The latest cloud copy could not be loaded: ${refreshError.message}`,
            true
          );
          return;
        }
      }
      setStatus(
        accountSignedInStatus,
        `${safetyBackupFileName ? `Backup downloaded: ${safetyBackupFileName}. ` : ""}Sync failed: ${error.message}`,
        true
      );
    } finally {
      setBusy(false);
    }
  }

  async function syncAfterSignIn() {
    if (!user) return;
    if (premium) {
      autoSyncUserId = user.id;
      pendingTravelKitAutoSync = true;
    }
    setStatus(
      accountSignedInStatus,
      hasCloudSyncPending()
        ? "Pending — restoring and syncing saved trips and settings…"
        : "Syncing saved trips and settings…"
    );
    try {
      if (typeof window.prepareHandyTravelKitAccountScope === "function") {
        await window.prepareHandyTravelKitAccountScope(user.id);
      }
      await syncState({ automatic: pendingTravelKitAutoSync });
    } catch (error) {
      console.error("Automatic Handy sync after sign-in failed.", error);
      setStatus(
        accountSignedInStatus,
        `You are signed in, but automatic sync failed: ${error.message}`,
        true
      );
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    if (isBusy || !accountAuthForm.reportValidity()) return;

    const email = accountEmail.value.trim();
    const password = accountPassword.value;
    if (accountMode === "sign-up" && password !== accountConfirmPassword.value) {
      setStatus(accountAuthStatus, "The passwords do not match.", true);
      accountConfirmPassword.focus();
      return;
    }

    const captchaOptions = getAuthCaptchaOptions();
    if (!captchaOptions) return;
    setBusy(true);
    setStatus(accountAuthStatus, "");
    try {
      await loadClient();
      if (accountMode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
          ...captchaOptions
        });
        if (error) throw error;
        setStatus(
          accountAuthStatus,
          "If an account exists for that address, a password-reset link will be sent."
        );
        return;
      }

      if (accountMode === "sign-up") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, ...captchaOptions }
        });
        if (error) throw error;
        if (data.session?.user) {
          user = data.session.user;
          updateButton();
          showSignedInView();
          await syncAfterSignIn();
        } else {
          setStatus(
            accountAuthStatus,
            "Account request received. Check your email for a confirmation link if confirmation is enabled."
          );
        }
        return;
      }

      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
        options: captchaOptions
      });
      if (error) {
        const message = /invalid login credentials/i.test(error.message)
          ? "Email or password is incorrect. If you previously used an email link, choose Forgot password to set a password first."
          : error.message;
        throw new Error(message);
      }
      user = data.session?.user || data.user || null;
      if (!user) throw new Error("Sign-in completed without an account session.");
      updateButton();
      await runMfaGate(async () => {
        showSignedInView();
        await syncAfterSignIn();
      });
    } catch (error) {
      console.error(`Handy account ${accountMode} failed.`, error);
      const message = accountMode === "sign-in"
        ? error.message
        : getEmailDeliveryErrorMessage(error);
      setStatus(accountAuthStatus, message || "Account request failed.", true);
    } finally {
      resetTurnstile();
      setBusy(false);
    }
  }

  async function sendMagicLink() {
    if (isBusy || !accountEmail.reportValidity()) return;
    const captchaOptions = getAuthCaptchaOptions();
    if (!captchaOptions) return;
    setBusy(true);
    setStatus(accountAuthStatus, "");
    try {
      await loadClient();
      const { error } = await client.auth.signInWithOtp({
        email: accountEmail.value.trim(),
        options: { emailRedirectTo: window.location.origin, ...captchaOptions }
      });
      if (error) throw error;
      setStatus(accountAuthStatus, "Sign-in link sent. Check your inbox and spam folder.");
    } catch (error) {
      console.error("Could not send Handy sign-in link.", error);
      setStatus(accountAuthStatus, getEmailDeliveryErrorMessage(error), true);
    } finally {
      resetTurnstile();
      setBusy(false);
    }
  }

  async function handlePasswordRecovery(event) {
    event.preventDefault();
    if (isBusy || !accountRecoveryForm.reportValidity()) return;
    if (accountRecoveryPassword.value.length < minimumPasswordLength) {
      setStatus(
        accountRecoveryStatus,
        `Use a password with at least ${minimumPasswordLength} characters.`,
        true
      );
      accountRecoveryPassword.focus();
      return;
    }
    if (accountRecoveryPassword.value !== accountRecoveryPasswordConfirm.value) {
      setStatus(accountRecoveryStatus, "The passwords do not match.", true);
      accountRecoveryPasswordConfirm.focus();
      return;
    }
    setBusy(true);
    setStatus(accountRecoveryStatus, "");
    try {
      await loadClient();
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        throw new Error("This reset link has expired. Request a new password-reset link.");
      }
      const { data, error } = await client.auth.updateUser({
        password: accountRecoveryPassword.value
      });
      if (error) throw error;
      user = data.user || currentUser;
      if (syncEncryptionKey && syncEncryptionStatusRow) {
        try {
          const rawKey = await crypto.subtle.exportKey("raw", syncEncryptionKey);
          const passwordWrap = await wrapSyncKey(
            new Uint8Array(rawKey),
            accountRecoveryPassword.value
          );
          await client
            .from("handy_sync_encryption_keys")
            .update({
              password_wrap: passwordWrap,
              updated_at: new Date().toISOString()
            })
            .eq("user_id", user.id);
          syncEncryptionStatusRow.password_wrap = passwordWrap;
          recordSyncAudit(
            "encryption",
            "Password wrap rotated",
            "Account password recovery rotated the encrypted sync password wrap."
          );
        } catch (rotationError) {
          console.error("Could not rotate the encrypted sync password wrap.", rotationError);
        }
      }
      passwordRecoveryPending = false;
      clearRecoveryUrl();
      updateButton();
      showSignedInView();
      setStatus(accountSignedInStatus, "Password updated.");
      accountRecoveryForm.reset();
    } catch (error) {
      console.error("Could not update the Handy account password.", error);
      setStatus(accountRecoveryStatus, error.message || "Password could not be updated.", true);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut({ scope = "global", force = false } = {}) {
    if (isBusy && !force) return;
    setBusy(true);
    setStatus(accountSignedInStatus, "");
    try {
      await loadClient();
      const { error } = await client.auth.signOut({ scope });
      if (error) throw error;
      user = null;
      window.setHandyTravelKitAccountScope?.(null);
      pendingMfaContinuation = null;
      pendingMfaPreviousViewWasSignedIn = false;
      pendingMfaEnrollmentFactorId = null;
      if (accountMfaEnrollment) accountMfaEnrollment.hidden = true;
      accountMfaQrCode?.removeAttribute("src");
      if (accountMfaSecret) accountMfaSecret.textContent = "";
      if (typeof window.refreshHandyFeedbackAuth === "function") {
        window.refreshHandyFeedbackAuth();
      }
      stopDeviceSessionTracking();
      stopRemoteCloudAlerts();
      autoSyncUserId = null;
      pendingTravelKitAutoSync = false;
      premium = false;
      premiumTier = "free";
      premiumUserId = null;
      syncEncryptionKey = null;
      pendingSyncRecoveryPhrase = null;
      pendingSyncRecoveryRotation = null;
      cloudHistorySnapshots.clear();
      accountHistoryList.replaceChildren();
      closeCloudStateHistoryPreview();
      cloudHistoryUserId = null;
      setStatus(accountHistoryStatus, "");
      updateButton();
      showAccountView("auth");
      setAccountMode("sign-in");
      setStatus(accountAuthStatus, "Signed out.");
    } catch (error) {
      console.error("Could not sign out of Handy.", error);
      setStatus(accountSignedInStatus, `Could not sign out: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function refreshPremiumStatus() {
    if (isBusy || !user) return;
    setBusy(true);
    setStatus(accountProStatusText, "Refreshing Premium status…");
    try {
      await loadProfile();
      if (premium) {
        updateProUI();
      } else if (!accountProStatusText?.dataset.state) {
        setStatus(
          accountProStatusText,
          "No active Premium subscription or 30-day pass was found for this account.",
          true
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadProfile() {
    if (!user) return;
    try {
      const billingStatusResponse = await fetch("/api/billing/gumroad-status", {
        headers: { Accept: "application/json" }
      });
      if (!billingStatusResponse.ok) {
        throw new Error(`Billing status returned HTTP ${billingStatusResponse.status}.`);
      }
      const billingStatus = await billingStatusResponse.json();
      if (typeof billingStatus?.available !== "boolean") {
        throw new Error("Billing status returned an invalid response.");
      }

      let entitlement = null;
      if (billingStatus.available) {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          throw new Error("Your sign-in has expired. Sign in again to verify Premium status.");
        }

        const entitlementResponse = await fetch("/api/billing/gumroad-entitlement", {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`
          }
        });
        if (!entitlementResponse.ok) {
          throw new Error(`Premium status could not be verified (HTTP ${entitlementResponse.status}).`);
        }

        const gumroadEntitlement = await entitlementResponse.json();
        if (typeof gumroadEntitlement?.available !== "boolean" || !gumroadEntitlement.available) {
          throw new Error("Premium status returned an invalid response.");
        }
        if (
          typeof gumroadEntitlement.isPremium !== "boolean"
          || typeof gumroadEntitlement.premiumTier !== "string"
        ) {
          throw new Error("Premium status returned an invalid response.");
        }
        entitlement = {
          isPremium: gumroadEntitlement.isPremium,
          premiumTier: gumroadEntitlement.premiumTier
        };
      }

      const paymongoStatusResponse = await fetch("/api/billing/paymongo-status", {
        headers: { Accept: "application/json" }
      });
      if (!paymongoStatusResponse.ok) {
        throw new Error(`PayMongo status returned HTTP ${paymongoStatusResponse.status}.`);
      }
      const paymongoStatus = await paymongoStatusResponse.json();
      if (typeof paymongoStatus?.available !== "boolean") {
        throw new Error("PayMongo status returned an invalid response.");
      }

      if (paymongoStatus.available) {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) {
          throw new Error("Your sign-in has expired. Sign in again to verify Premium status.");
        }

        const paymongoEntitlementResponse = await fetch("/api/billing/paymongo-entitlement", {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`
          }
        });
        if (!paymongoEntitlementResponse.ok) {
          throw new Error(`Premium status could not be verified (HTTP ${paymongoEntitlementResponse.status}).`);
        }
        const paymongoEntitlement = await paymongoEntitlementResponse.json();
        if (
          typeof paymongoEntitlement?.isPremium !== "boolean"
          || typeof paymongoEntitlement?.premiumTier !== "string"
        ) {
          throw new Error("Premium status returned an invalid response.");
        }
        entitlement = paymongoEntitlement;
      }

      if (entitlement) {
        premium = entitlement.isPremium;
        premiumTier = premium ? entitlement.premiumTier : "free";
        premiumUserId = user.id;
        recordPremiumVerifiedAt();
        autoSyncUserId = premium ? user.id : null;
        pendingTravelKitAutoSync = premium;
        updateButton();
        return;
      }
    } catch (error) {
      console.error("Could not verify the Handy Premium membership.", error);
      recordPremiumVerificationFailure();
      premium = false;
      premiumTier = "free";
      premiumUserId = null;
      autoSyncUserId = null;
      pendingTravelKitAutoSync = false;
      updateButton();
      accountProStatusText.textContent = "Plan status could not be verified. Premium features remain locked.";
      return;
    }

    const { data, error } = await client
      .from("handy_profiles")
      .select("is_premium, premium_tier")
      .eq("id", user.id)
      .maybeSingle();
    if (error) {
      console.error("Could not read Handy account profile.", error);
      recordPremiumVerificationFailure();
      premium = false;
      premiumTier = "free";
      premiumUserId = null;
      autoSyncUserId = null;
      pendingTravelKitAutoSync = false;
      updateButton();
      accountProStatusText.textContent = "Plan status could not be verified. Premium features remain locked.";
      return;
    }
    premium = data?.is_premium === true;
    premiumTier = premium ? data?.premium_tier || "active" : "free";
    premiumUserId = user.id;
    recordPremiumVerifiedAt();
    autoSyncUserId = premium ? user.id : null;
    pendingTravelKitAutoSync = premium;
    updateButton();
  }

  function closeAccountModal() {
    accountModal.hidden = true;
  }

  document.querySelectorAll("[data-close-account]").forEach((control) => {
    control.addEventListener("click", closeAccountModal);
  });
  accountAuthForm.addEventListener("submit", handleAuthSubmit);
  accountMfaChallengeForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isBusy || !accountMfaChallengeForm.reportValidity()) return;
    const continuation = pendingMfaContinuation;
    if (!continuation) {
      setStatus(accountMfaChallengeStatus, "This verification has expired. Sign in again.", true);
      return;
    }
    setBusy(true);
    setStatus(accountMfaChallengeStatus, "");
    try {
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: accountMfaChallengeFactor.value,
        code: accountMfaChallengeCode.value
      });
      if (error) throw error;
      const { data, error: assuranceError } =
        await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (data?.currentLevel !== "aal2") {
        throw new Error("Authenticator verification did not establish the required session level.");
      }
      pendingMfaContinuation = null;
      if (pendingMfaPreviousViewWasSignedIn) {
        showAccountView("signed-in");
        pendingMfaPreviousViewWasSignedIn = false;
      }
      await continuation();
    } catch (error) {
      setStatus(accountMfaChallengeStatus, `Verification failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountMfaCancelChallenge?.addEventListener("click", async () => {
    pendingMfaContinuation = null;
    pendingMfaPreviousViewWasSignedIn = false;
    await handleSignOut({ scope: "local", force: true });
  });
  accountMfaEnroll?.addEventListener("click", async () => {
    if (isBusy || !user) return;
    setBusy(true);
    try {
      await runMfaGate(async () => {
        try {
          await beginMfaEnrollment();
        } catch (error) {
          setStatus(accountMfaStatus, `Authenticator setup failed: ${error.message}`, true);
          throw error;
        }
      });
    } catch (error) {
      console.error("Could not start Handy authenticator enrollment.", error);
      setStatus(accountMfaStatus, `Authenticator setup failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountMfaEnrollmentForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isBusy || !accountMfaEnrollmentForm.reportValidity()
      || !pendingMfaEnrollmentFactorId) return;
    setBusy(true);
    try {
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: pendingMfaEnrollmentFactorId,
        code: accountMfaEnrollmentCode.value
      });
      if (error) throw error;
      pendingMfaEnrollmentFactorId = null;
      accountMfaEnrollment.hidden = true;
      accountMfaQrCode.removeAttribute("src");
      accountMfaSecret.textContent = "";
      await loadVerifiedTotpFactors();
      setStatus(accountMfaStatus, "Authenticator verified and enabled.");
    } catch (error) {
      console.error("Could not verify Handy authenticator enrollment.", error);
      setStatus(accountMfaStatus, `Authenticator setup failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountMfaCancelEnrollment?.addEventListener("click", async () => {
    if (isBusy) return;
    if (!pendingMfaEnrollmentFactorId) {
      accountMfaEnrollment.hidden = true;
      return;
    }
    setBusy(true);
    try {
      const { error } = await client.auth.mfa.unenroll({
        factorId: pendingMfaEnrollmentFactorId
      });
      if (error) throw error;
      pendingMfaEnrollmentFactorId = null;
      accountMfaEnrollment.hidden = true;
      accountMfaQrCode.removeAttribute("src");
      accountMfaSecret.textContent = "";
      await loadVerifiedTotpFactors();
    } catch (error) {
      console.error("Could not cancel Handy authenticator enrollment.", error);
      setStatus(accountMfaStatus, `Authenticator setup could not be canceled: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountMfaFactors?.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button[data-remove-mfa-factor]");
    if (button && accountMfaFactors.contains(button)) {
      void removeMfaFactor(button.dataset.removeMfaFactor);
    }
  });
  accountRecoveryForm.addEventListener("submit", handlePasswordRecovery);
  accountModeSwitch.addEventListener("click", () => {
    setAccountMode(accountMode === "sign-up" ? "sign-in" : "sign-up");
    accountEmail.focus();
  });
  accountForgotPassword.addEventListener("click", () => {
    setAccountMode("reset");
    accountEmail.focus();
  });
  accountBackToSignIn.addEventListener("click", () => {
    setAccountMode("sign-in");
    accountEmail.focus();
  });
  accountMagicLink.addEventListener("click", sendMagicLink);
  accountTabList?.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const tab = event.target.closest(".account-tab[data-account-tab]");
    if (tab && accountTabList.contains(tab)) setAccountTab(tab.dataset.accountTab);
  });
  accountTabList?.addEventListener("keydown", (event) => {
    const currentIndex = accountTabButtons.indexOf(event.target);
    if (currentIndex < 0) return;
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % accountTabButtons.length;
    else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + accountTabButtons.length) % accountTabButtons.length;
    } else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = accountTabButtons.length - 1;
    else return;
    event.preventDefault();
    setAccountTab(accountTabButtons[nextIndex].dataset.accountTab, true);
  });
  accountHistoryLoadButton.addEventListener("click", loadCloudStateHistory);
  accountEncryptHistoryButton?.addEventListener("click", encryptLegacyCloudStateHistory);
  accountProCheckout?.addEventListener("click", startPremiumCheckout);
  accountPremiumPaymentOption?.addEventListener("change", updatePaymongoPaymentFields);
  accountRefreshSubscription?.addEventListener("click", refreshPremiumStatus);
  accountClearSyncAudit?.addEventListener("click", () => {
    try {
      localStorage.removeItem(syncAuditStorageKey());
      renderSyncAudit();
    } catch (error) {
      console.error("Could not clear Handy sync activity.", error);
      setStatus(accountSignedInStatus, "Sync activity could not be cleared.", true);
    }
  });
  accountEnableEncryption?.addEventListener("click", enableSyncEncryption);
  accountUnlockEncryption?.addEventListener("click", unlockSyncEncryptionWithPassword);
  accountUnlockRecovery?.addEventListener("click", unlockSyncEncryptionWithRecovery);
  accountShowRecovery?.addEventListener("click", async () => {
    if (!syncEncryptionEnabled) {
      setStatus(accountSyncEncryptionStatus, "Enable encrypted sync first.", true);
      return;
    }
    if (!syncEncryptionKey) {
      setStatus(accountSyncEncryptionStatus, "Unlock encrypted sync before generating a new recovery phrase.", true);
      return;
    }
    if (!pendingSyncRecoveryRotation) {
      const recoveryPhrase = generateRecoveryPhrase();
      pendingSyncRecoveryRotation = { recoveryPhrase };
      if (accountEncryptionRecoveryOutput) {
        accountEncryptionRecoveryOutput.textContent =
          `New recovery phrase to confirm: ${recoveryPhrase}`;
        accountEncryptionRecoveryOutput.hidden = false;
      }
      if (accountEncryptionRecoveryConfirmField) {
        accountEncryptionRecoveryConfirmField.hidden = false;
      }
      if (accountShowRecovery) accountShowRecovery.textContent = "Confirm new recovery phrase";
      setStatus(accountSyncEncryptionStatus, "Confirm the exact new recovery phrase before rotating.");
      return;
    }
    if (
      accountEncryptionRecoveryConfirm?.value.trim()
      !== pendingSyncRecoveryRotation.recoveryPhrase
    ) {
      setStatus(accountSyncEncryptionStatus, "The confirmation phrase does not match.", true);
      return;
    }
    setBusy(true);
    try {
      const rawKey = await crypto.subtle.exportKey("raw", syncEncryptionKey);
      const recoveryPhrase = pendingSyncRecoveryRotation.recoveryPhrase;
      const recoveryWrap = await wrapSyncKey(new Uint8Array(rawKey), recoveryPhrase);
      const { error } = await client
        .from("handy_sync_encryption_keys")
        .update({
          recovery_wrap: recoveryWrap,
          updated_at: new Date().toISOString()
        })
        .eq("user_id", user.id);
      if (error) throw error;
      syncEncryptionStatusRow = {
        ...(syncEncryptionStatusRow || {}),
        recovery_wrap: recoveryWrap
      };
      if (accountEncryptionRecovery) accountEncryptionRecovery.value = recoveryPhrase;
      if (accountEncryptionRecoveryOutput) {
        accountEncryptionRecoveryOutput.textContent =
          `New recovery phrase: ${recoveryPhrase}`;
        accountEncryptionRecoveryOutput.hidden = false;
      }
      pendingSyncRecoveryRotation = null;
      if (accountEncryptionRecoveryConfirmField) accountEncryptionRecoveryConfirmField.hidden = true;
      if (accountEncryptionRecoveryConfirm) accountEncryptionRecoveryConfirm.value = "";
      if (accountShowRecovery) accountShowRecovery.textContent = "Generate recovery phrase";
      recordSyncAudit("encryption", "Recovery rotated", "A new recovery phrase was confirmed and the previous phrase was replaced.");
      setStatus(
        accountSyncEncryptionStatus,
        "A new recovery phrase was created. Save it securely; the previous phrase is now invalid."
      );
    } catch (error) {
      console.error("Could not rotate the Handy recovery phrase.", error);
      setStatus(accountSyncEncryptionStatus, `Recovery phrase setup failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountSignOutAllButton?.addEventListener("click", async () => {
    if (isBusy || !user || !client) return;
    if (!signOutAllConfirmed) {
      signOutAllConfirmed = true;
      accountSignOutAllButton.textContent = "Confirm sign out all devices";
      setStatus(
        accountDeviceSessionStatus,
        "Confirm: this will sign out Handy on every other signed-in browser."
      );
      return;
    }
    signOutAllConfirmed = false;
    accountSignOutAllButton.textContent = "Sign out all other devices";
    setBusy(true);
    try {
      const { error: revokeError } = await client.auth.signOut({ scope: "others" });
      if (revokeError) throw revokeError;
      const revokedAt = new Date().toISOString();
      const { error } = await client
        .from("handy_device_sessions")
        .update({ sign_out_after: revokedAt })
        .eq("user_id", user.id)
        .neq("device_id", getSyncDeviceId());
      if (error) throw error;
      setStatus(
        accountDeviceSessionStatus,
        "Other devices were marked for sign-out."
      );
    } catch (error) {
      console.error("Could not sign out other Handy devices.", error);
      setStatus(
        accountDeviceSessionStatus,
        `Could not mark other devices: ${error.message}`,
        true
      );
    } finally {
      setBusy(false);
    }
  });
  accountReviewRemoteChange?.addEventListener("click", async () => {
    if (isBusy || !user || !client) return;
    setBusy(true);
    try {
      await syncState();
    } catch (error) {
      console.error("Could not review the remote Handy cloud change.", error);
      setStatus(accountSignedInStatus, `Cloud review failed: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });
  accountHistoryList.addEventListener("click", async (event) => {
    if (!(event.target instanceof Element)) return;
    const previewButton = event.target.closest("button[data-cloud-history-id]");
    if (!previewButton) return;
    previewCloudStateHistory(previewButton.dataset.cloudHistoryId);
  });
  accountConfirmHistoryRestore.addEventListener("click", async () => {
    if (!pendingCloudHistoryPreviewId) return;
    if (!pendingRestoreConfirmed) {
      pendingRestoreConfirmed = true;
      accountConfirmHistoryRestore.textContent = "Confirm restore";
      setStatus(
        accountHistoryStatus,
        "Confirm restore: this version will replace this device and the cloud copy."
      );
      return;
    }
    await restoreCloudStateHistory(pendingCloudHistoryPreviewId);
  });
  accountCancelHistoryRestore.addEventListener("click", closeCloudStateHistoryPreview);
  accountSyncButton.addEventListener("click", async () => {
    manualSyncInProgress = true;
    setBusy(true);
    accountSyncButton.textContent = "Checking cloud…";
    setStatus(accountSignedInStatus, "Checking saved trips and settings…");
    try {
      await syncState();
    } catch (error) {
      console.error("Could not sync Handy settings.", error);
      setStatus(
        accountSignedInStatus,
        `Cloud sync could not finish after retries. You are still signed in and local data remains safe. Try Sync settings & trips again. ${error.message}`,
        true
      );
    } finally {
      manualSyncInProgress = false;
      accountSyncButton.textContent = "Sync settings & trips";
      setBusy(false);
    }
  });
  accountUndoLastSyncButton.addEventListener("click", undoLastSync);
  accountConfirmPartialUndoButton.addEventListener("click", confirmPartialSyncUndo);
  accountCancelPartialUndoButton.addEventListener("click", cancelPartialSyncUndo);
  accountMergeTripsButton.addEventListener("click", beginTripMergeReview);
  accountConfirmTripMergeButton.addEventListener("click", confirmTripMerge);
  accountCancelTripMergeButton.addEventListener("click", cancelTripMergeReview);
  accountMergeSettingsButton.addEventListener("click", beginSettingsMergeReview);
  accountConfirmSettingsMergeButton.addEventListener("click", confirmSettingsMerge);
  accountCancelSettingsMergeButton.addEventListener("click", cancelSettingsMergeReview);
  accountRestoreCloudButton.addEventListener("click", () => resolveSyncConflict("restore-cloud"));
  accountUploadLocalButton.addEventListener("click", () => resolveSyncConflict("upload-local"));
  accountCancelSyncButton.addEventListener("click", () => resolveSyncConflict("cancel"));
  accountSignOutButton.addEventListener("click", handleSignOut);
  window.openHandyAccount = async function () {
    accountModal.hidden = false;
    showAccountView("loading");
    setBusy(true);
    try {
      await loadClient();
      await getCurrentUser();
      if (passwordRecoveryPending) {
        showAccountView("recovery");
        setStatus(
          accountRecoveryStatus,
          user ? "" : "This reset link may be expired. Request a new password-reset link.",
          !user
        );
        if (user) clearRecoveryUrl();
        return;
      }
      if (user) {
        await runMfaGate(async () => {
          showSignedInView();
          await loadProfile();
          await syncAfterSignIn();
        });
      } else {
        showAccountView("auth");
        setAccountMode(accountMode === "reset" ? "sign-in" : accountMode);
      }
    } catch (error) {
      console.error("Could not open Handy account.", error);
      if (error?.name === "HandyMfaGateError") {
        showAccountView("loading");
        setStatus(accountLoadingView, `${error.message} Close the account and try again.`, true);
        return;
      }
      if (user) {
        showSignedInView();
        setStatus(
          accountSignedInStatus,
          `Your account is signed in, but account details could not load: ${error.message || "Please try again."}`,
          true
        );
      } else {
        showAccountView("auth");
        setStatus(accountAuthStatus, error.message || "Account is unavailable.", true);
      }
    } finally {
      setBusy(false);
    }
  };
  window.handyGetFeedbackSession = async function () {
    await loadClient();
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    user = data?.session?.user || null;
    return {
      user,
      insertFeedback: async (feedback) => {
        if (!user) throw new Error("Sign in to send feedback.");
        return client
          .from("handy_feedback")
          .insert({
            user_id: user.id,
            rating: feedback.rating,
            category: feedback.category,
            details: feedback.details,
            page: feedback.page,
            app_version: feedback.appVersion,
            build_id: feedback.buildId
          });
      }
    };
  };

  updateButton();
})();
