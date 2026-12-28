const configuredApiUrl = (process.env.REACT_APP_API_URL || '')
  .trim()
  .replace(/\/+$/, '');
export const API_BASE_URL =
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    ? 'http://localhost:5000'
    : configuredApiUrl && configuredApiUrl !== 'https://vercel.app'
      ? configuredApiUrl
      : 'https://water-witch-back-tau.vercel.app';
