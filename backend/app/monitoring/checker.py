"""The monitoring engine: performs one real check of one monitor.

HTTP(S) checks are pinned to a DNS-validated public IP (anti-rebinding),
redirects are followed manually with re-validation of every hop, response
bodies are size-capped, and every outcome is returned as a CheckOutcome for
the service layer to persist.
"""
import socket
import time
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse

import httpx

from app.core.config import settings
from app.monitoring.url_safety import UnsafeURLError, validate_url

MAX_REDIRECTS = 5
USER_AGENT = "PulseOps-Monitor/1.0 (+https://pulseops.io)"


@dataclass
class CheckOutcome:
    status: str  # up | down | degraded
    response_time_ms: float | None
    status_code: int | None
    error_message: str | None


def _pinned_url(url: str, ip: str) -> str:
    parsed = urlparse(url)
    host = f"[{ip}]" if ":" in ip else ip
    netloc = host
    if parsed.port:
        netloc = f"{host}:{parsed.port}"
    return parsed._replace(netloc=netloc).geturl()


def _http_check(url: str, *, timeout: int, expected_status: int, keyword: str | None,
                transport: httpx.BaseTransport | None = None) -> CheckOutcome:
    current = url
    started = time.perf_counter()
    try:
        with httpx.Client(
            timeout=httpx.Timeout(timeout, connect=min(timeout, 5)),
            follow_redirects=False,
            # Never route monitor checks through environment proxies: that
            # would bypass the validated-IP pinning (SSRF) and can crash on
            # malformed NO_PROXY values.
            trust_env=False,
            transport=transport,
            headers={"User-Agent": USER_AGENT, "Accept": "*/*"},
        ) as client:
            for _ in range(MAX_REDIRECTS + 1):
                scheme, hostname, _port, ips = validate_url(current)
                # Pin the connection to the first validated public IP. The
                # Host header and TLS SNI still use the real hostname, so
                # virtual hosting and certificate verification work normally.
                request = client.build_request(
                    "GET",
                    _pinned_url(current, ips[0]),
                    headers={"Host": urlparse(current).netloc},
                    extensions={"sni_hostname": hostname} if scheme == "https" else {},
                )
                response = client.send(request, stream=True)
                try:
                    if response.status_code in (301, 302, 303, 307, 308):
                        location = response.headers.get("location")
                        if not location:
                            break
                        current = urljoin(current, location)
                        continue  # redirect target is re-validated at loop top

                    body = b""
                    if keyword:
                        for chunk in response.iter_bytes():
                            body += chunk
                            if len(body) > settings.max_response_bytes:
                                break
                    elapsed = (time.perf_counter() - started) * 1000
                    code = response.status_code

                    if code != expected_status:
                        return CheckOutcome("down", round(elapsed, 1), code,
                                            f"Expected HTTP {expected_status}, got HTTP {code}.")
                    if keyword and keyword.lower() not in body.decode("utf-8", "ignore").lower():
                        return CheckOutcome("down", round(elapsed, 1), code,
                                            "Keyword not found in response body.")
                    status = "degraded" if elapsed > settings.slow_response_ms else "up"
                    return CheckOutcome(status, round(elapsed, 1), code, None)
                finally:
                    response.close()
            return CheckOutcome("down", round((time.perf_counter() - started) * 1000, 1), None,
                                "Too many redirects.")
    except UnsafeURLError as exc:
        return CheckOutcome("down", None, None, str(exc))
    except httpx.TimeoutException:
        return CheckOutcome("down", None, None, f"Request timed out after {timeout} seconds.")
    except httpx.HTTPError as exc:
        return CheckOutcome("down", None, None, f"Connection failed: {type(exc).__name__}.")


def _port_check(url: str, *, timeout: int) -> CheckOutcome:
    started = time.perf_counter()
    try:
        _scheme, _hostname, port, ips = validate_url(url, allow_port_type=True)
    except UnsafeURLError as exc:
        return CheckOutcome("down", None, None, str(exc))
    try:
        with socket.create_connection((ips[0], port), timeout=timeout):
            elapsed = (time.perf_counter() - started) * 1000
        status = "degraded" if elapsed > settings.slow_response_ms else "up"
        return CheckOutcome(status, round(elapsed, 1), None, None)
    except OSError:
        return CheckOutcome("down", None, None, f"TCP connection to port {port} failed.")


def run_check(monitor, transport: httpx.BaseTransport | None = None) -> CheckOutcome:
    """Run one check for a Monitor model instance (or any object with
    url/monitor_type/timeout/expected_status_code/keyword attributes)."""
    if monitor.monitor_type == "port":
        return _port_check(monitor.url, timeout=monitor.timeout)
    return _http_check(
        monitor.url,
        timeout=monitor.timeout,
        expected_status=monitor.expected_status_code,
        keyword=monitor.keyword if monitor.monitor_type == "keyword" else None,
        transport=transport,
    )
