export function personalizeFollowUp(template: string, name?: string | null) {
  const first = name?.trim().split(/\s+/)[0] || "there";
  return template.replaceAll("{name}", () => first);
}

export function whatsappDigits(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (/^0\d{10}$/.test(digits)) return "234" + digits.slice(1);
  if (/^[789]\d{9}$/.test(digits)) return "234" + digits;
  return digits;
}
