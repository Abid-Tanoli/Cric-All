/** A reset link's token is a key to the account, so logs get the address without it. */
export const redactUrl = (url) =>
  typeof url === "string" ? url.replace(/(\/reset-password\/)[^/?#]+/g, "$1[redacted]") : url;
