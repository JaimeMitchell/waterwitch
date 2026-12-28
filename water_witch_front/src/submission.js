const cooldownKey = 'waterwitch.nextSubmission';

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => resolve({ latitude, longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });
}

// Cover a contributor who travels beyond the server's one-mile radius.
// Only the expiry time is kept in the browser.
export function isCoolingDown() {
  try {
    return Number(localStorage.getItem(cooldownKey)) > Date.now();
  } catch {
    return false;
  }
}

export function startCooldown() {
  try {
    localStorage.setItem(cooldownKey, String(Date.now() + 10 * 60 * 1000));
  } catch {
    // The server still enforces the radius when browser storage is disabled.
  }
}
