// Free / personal mailbox providers. Sign-up requires a company email, so these are refused.
const FREE_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "icloud.com", "me.com", "mac.com", "aol.com", "msn.com",
  "proton.me", "protonmail.com", "pm.me", "gmx.com", "gmx.net", "gmx.de", "mail.com", "zoho.com",
  "yandex.com", "yandex.ru", "qq.com", "163.com", "126.com", "139.com", "sina.com", "sohu.com",
  "foxmail.com", "naver.com", "daum.net", "hanmail.net", "rediffmail.com", "web.de", "t-online.de",
  "orange.fr", "free.fr", "laposte.net", "btinternet.com", "sky.com", "tutanota.com", "tuta.io",
  "fastmail.com", "hey.com", "duck.com", "mailinator.com", "guerrillamail.com", "10minutemail.com",
  "tempmail.com", "yopmail.com",
])

// Providers that run many regional domains (yahoo.co.uk, hotmail.com.hk, outlook.sg, live.com.au ...)
const FREE_PREFIXES = ["yahoo.", "hotmail.", "outlook.", "live.", "ymail.", "rocketmail."]

export function isFreeEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] || ""
  if (!domain) return false
  return FREE_DOMAINS.has(domain) || FREE_PREFIXES.some(p => domain.startsWith(p))
}
