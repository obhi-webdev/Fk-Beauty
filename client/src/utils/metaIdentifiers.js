function readCookie(name) {
  try {
    const prefix = `${name}=`;

    const cookie = document.cookie
      .split(";")
      .map(value => value.trim())
      .find(value => value.startsWith(prefix));

    return cookie
      ? decodeURIComponent(
          cookie.slice(prefix.length)
        )
      : "";

  } catch {
    return "";
  }
}

function validIdentifier(value) {
  return (
    typeof value === "string" &&
    value.length <= 500 &&
    /^fb\.\d+\.\d{10,13}\.[a-zA-Z0-9_-]+$/.test(value)
  );
}

export function getMetaIdentifiers({
  consent = false,
} = {}) {
  if (consent !== true) {
    return {};
  }

  const result = {};

  const fbp = readCookie("_fbp");
  const fbc = readCookie("_fbc");

  if (validIdentifier(fbp)) {
    result.fbp = fbp;
  }

  if (validIdentifier(fbc)) {
    result.fbc = fbc;
  }

  return result;
}
