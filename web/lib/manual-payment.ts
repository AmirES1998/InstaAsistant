export function manualPaymentConfig() {
  if (process.env.PAYMENT_DRIVER !== "manual") return null;
  const cardNumber = (process.env.PAYMENT_CARD_NUMBER ?? "").replace(/[ -]/g, "");
  const cardHolder = (process.env.PAYMENT_CARD_HOLDER ?? "").trim();
  const contacts = [
    { label: "تلگرام", host: "https://t.me/", value: process.env.PAYMENT_TELEGRAM_ID },
    { label: "ایتا", host: "https://eitaa.com/", value: process.env.PAYMENT_EITAA_ID },
  ].flatMap(({label, host, value}) => {
    const id = (value ?? "").trim().replace(/^@/, "");
    return /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(id) ? [{label, id, url: host + id}] : [];
  });
  if (!/^\d{16}$/.test(cardNumber) || !cardHolder || !contacts.length) return null;
  return {cardNumber, cardHolder, contacts};
}
