import dns from "node:dns/promises";
import net from "node:net";

/**
 * SSRF protection for the health-check / uptime probe.
 *
 * Users supply the URLs we fetch server-side (project frontend/backend URLs,
 * service health URLs). Without guarding, a user could point a URL at
 * `http://169.254.169.254/…` (cloud metadata), `http://localhost`, or any
 * private host and use our server as a proxy into the internal network.
 *
 * `assertPublicUrl` enforces http/https and resolves the hostname, rejecting the
 * request if ANY resolved address is loopback, link-local, private, or reserved.
 * The probe also follows redirects manually and re-checks every hop, so a public
 * URL can't 302 into the internal network.
 */

export class SsrfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfError";
  }
}

function ipv4ToLong(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    n = n * 256 + octet;
  }
  return n >>> 0;
}

function inRange(ipLong: number, base: string, bits: number): boolean {
  const baseLong = ipv4ToLong(base);
  if (baseLong === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipLong & mask) === (baseLong & mask);
}

function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToLong(ip);
  if (n === null) return true; // unparseable → treat as unsafe
  return (
    inRange(n, "0.0.0.0", 8) || // "this" network
    inRange(n, "10.0.0.0", 8) || // private
    inRange(n, "100.64.0.0", 10) || // carrier-grade NAT
    inRange(n, "127.0.0.0", 8) || // loopback
    inRange(n, "169.254.0.0", 16) || // link-local (incl. cloud metadata 169.254.169.254)
    inRange(n, "172.16.0.0", 12) || // private
    inRange(n, "192.0.0.0", 24) || // IETF protocol assignments
    inRange(n, "192.168.0.0", 16) || // private
    inRange(n, "198.18.0.0", 15) || // benchmarking
    inRange(n, "224.0.0.0", 4) || // multicast
    inRange(n, "240.0.0.0", 4) // reserved
  );
}

function isBlockedIpv6(ip: string): boolean {
  const addr = ip.toLowerCase().split("%")[0]; // strip zone id
  if (addr === "::1" || addr === "::") return true; // loopback / unspecified
  const mapped = addr.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (mapped) return isBlockedIpv4(mapped[1]); // IPv4-mapped
  if (/^fe[89ab]/.test(addr)) return true; // link-local fe80::/10
  if (/^f[cd]/.test(addr)) return true; // unique local fc00::/7
  return false;
}

function isBlockedAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isBlockedIpv4(ip);
  if (kind === 6) return isBlockedIpv6(ip);
  return true; // not a valid IP literal → block
}

/** Throws SsrfError unless `raw` is an http(s) URL that resolves to a public IP. */
export async function assertPublicUrl(raw: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SsrfError("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SsrfError("Only http and https URLs are allowed");
  }

  const host = url.hostname.replace(/^\[|\]$/g, ""); // unwrap IPv6 brackets

  let addresses: string[];
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    try {
      const resolved = await dns.lookup(host, { all: true });
      addresses = resolved.map((r) => r.address);
    } catch {
      throw new SsrfError("DNS resolution failed");
    }
  }

  if (addresses.length === 0) throw new SsrfError("DNS resolution failed");
  for (const address of addresses) {
    if (isBlockedAddress(address)) {
      throw new SsrfError("URL resolves to a private or reserved address");
    }
  }
}
