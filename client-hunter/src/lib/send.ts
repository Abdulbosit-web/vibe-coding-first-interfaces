/** Ссылки «отправить одним нажатием»: открывают приложение с готовым текстом, отправляет человек. */
export function whatsappLink(phone: string, text: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function telegramLink(username: string): string | null {
  const u = username.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//i, "");
  if (!/^[A-Za-z0-9_]{4,32}$/.test(u)) return null;
  return `https://t.me/${u}`;
}

export function emailLink(email: string, subject: string, text: string): string | null {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return null;
  return `mailto:${email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

export function instagramLink(handle: string): string | null {
  const h = handle.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "");
  return /^[A-Za-z0-9_.]{1,30}$/.test(h) ? `https://instagram.com/${h}` : null;
}
