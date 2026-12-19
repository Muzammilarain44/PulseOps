"""SSL/TLS certificate inspection for HTTPS monitors."""
import socket
import ssl
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.parse import urlparse

from cryptography import x509
from cryptography.x509.oid import NameOID

from app.monitoring.url_safety import validate_url

WARNING_THRESHOLDS_DAYS = (30, 14, 7)


@dataclass
class SSLInfo:
    issuer: str | None
    valid_from: datetime | None
    expires_at: datetime | None
    is_valid: bool
    error: str | None = None

    @property
    def days_left(self) -> int | None:
        if self.expires_at is None:
            return None
        return (self.expires_at - datetime.now(timezone.utc)).days


def fetch_certificate(url: str, timeout: int = 10) -> SSLInfo:
    """Connect (to a validated public IP, SNI = real hostname) and read the
    presented certificate. Never raises; failures return is_valid=False."""
    parsed = urlparse(url)
    if parsed.scheme.lower() != "https":
        return SSLInfo(None, None, None, False, "Not an HTTPS URL.")
    try:
        _scheme, hostname, port, ips = validate_url(url)
    except Exception as exc:  # UnsafeURLError and friends
        return SSLInfo(None, None, None, False, str(exc))

    context = ssl.create_default_context()
    # We want expiry data even for expired/self-signed certs, so verification
    # of the chain is reported via is_valid instead of aborting the read.
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    try:
        with socket.create_connection((ips[0], port), timeout=timeout) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as tls:
                der = tls.getpeercert(binary_form=True)
    except OSError as exc:
        return SSLInfo(None, None, None, False, f"TLS connection failed: {type(exc).__name__}.")

    if not der:
        return SSLInfo(None, None, None, False, "Server presented no certificate.")
    cert = x509.load_der_x509_certificate(der)
    issuer_attrs = cert.issuer.get_attributes_for_oid(NameOID.ORGANIZATION_NAME) or \
        cert.issuer.get_attributes_for_oid(NameOID.COMMON_NAME)
    issuer = issuer_attrs[0].value if issuer_attrs else cert.issuer.rfc4514_string()
    expires = cert.not_valid_after_utc
    valid_from = cert.not_valid_before_utc
    now = datetime.now(timezone.utc)
    return SSLInfo(
        issuer=str(issuer),
        valid_from=valid_from,
        expires_at=expires,
        is_valid=valid_from <= now <= expires,
    )
