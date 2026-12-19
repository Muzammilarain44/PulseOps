"""SSRF protection for the monitoring engine.

Every URL (and every redirect target) is validated before any request:
- only http/https schemes
- hostnames are resolved via DNS and EVERY resolved address must be a
  public IP (no loopback, private, link-local, multicast, reserved, or
  cloud-metadata addresses)
- the HTTP request is then pinned to a validated IP address, so a DNS
  answer cannot change between validation and connection (rebinding).
"""
import ipaddress
import socket
from urllib.parse import urlparse


class UnsafeURLError(ValueError):
    """Raised when a URL must not be requested."""


BLOCKED_HOSTNAMES = {
    "localhost",
    "metadata.google.internal",
    "metadata",
    "instance-data",
}

# Explicitly blocked networks (defence in depth on top of ipaddress flags).
BLOCKED_NETWORKS = [
    ipaddress.ip_network(cidr)
    for cidr in (
        "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
        "169.254.0.0/16",  # link-local incl. cloud metadata 169.254.169.254
        "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24",
        "192.168.0.0/16", "198.51.100.0/24", "198.18.0.0/15",
        "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4", "255.255.255.255/32",
        "::1/128", "64:ff9b::/96", "100::/64", "2001:db8::/32",
        "fc00::/7", "fe80::/10", "ff00::/8",
    )
]


def is_public_ip(ip_text: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_text)
    except ValueError:
        return False
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if (
        ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast
        or ip.is_reserved or ip.is_unspecified or getattr(ip, "is_site_local", False)
    ):
        return False
    return not any(ip in net for net in BLOCKED_NETWORKS if ip.version == net.version)


def resolve_host(hostname: str) -> list[str]:
    """Resolve a hostname to IP addresses (patchable in tests)."""
    infos = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
    ips: list[str] = []
    for info in infos:
        ip = info[4][0]
        if ip not in ips:
            ips.append(ip)
    return ips


def validate_url(url: str, *, allow_port_type: bool = False) -> tuple[str, str, int, list[str]]:
    """Validate a monitor URL.

    Returns (scheme, hostname, port, validated_public_ips).
    Raises UnsafeURLError for anything that must not be requested.
    """
    raw = (url or "").strip()
    if not raw:
        raise UnsafeURLError("URL is required.")

    if allow_port_type and "://" not in raw:
        raw = f"tcp://{raw}"

    parsed = urlparse(raw)
    scheme = parsed.scheme.lower()
    allowed = ("http", "https", "tcp") if allow_port_type else ("http", "https")
    if scheme not in allowed:
        raise UnsafeURLError("Only http:// and https:// URLs can be monitored.")
    if parsed.username or parsed.password:
        raise UnsafeURLError("URLs with embedded credentials are not allowed.")

    hostname = (parsed.hostname or "").lower().rstrip(".")
    if not hostname:
        raise UnsafeURLError("URL must contain a valid hostname.")
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise UnsafeURLError("That hostname is not allowed.")

    try:
        port = parsed.port or (443 if scheme == "https" else 80)
    except ValueError:
        raise UnsafeURLError("URL contains an invalid port.") from None
    if not (1 <= port <= 65535):
        raise UnsafeURLError("URL contains an invalid port.")

    # Literal IP in the URL?
    try:
        ipaddress.ip_address(hostname)
        ips = [hostname]
    except ValueError:
        try:
            ips = resolve_host(hostname)
        except (socket.gaierror, UnicodeError):
            raise UnsafeURLError(f"Could not resolve hostname: {hostname}") from None

    if not ips:
        raise UnsafeURLError(f"Could not resolve hostname: {hostname}")
    for ip in ips:
        if not is_public_ip(ip):
            raise UnsafeURLError(
                "That address resolves to a private or restricted network and cannot be monitored."
            )
    return scheme, hostname, port, ips
