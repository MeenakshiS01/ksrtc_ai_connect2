export function formatIST(date = new Date()) {
  return new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

export function formatTimeIST(date = new Date()) {
  return new Date(date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
}

export default { formatIST, formatTimeIST };
