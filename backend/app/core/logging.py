import logging
import re


SECRET_PATTERNS = [
    re.compile(r"gsk_[A-Za-z0-9_\-]+"),
    re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE),
]


class SecretRedactingFilter(logging.Filter):
    """Redacts API keys and bearer tokens from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        msg = str(record.getMessage())
        for pattern in SECRET_PATTERNS:
            if "Bearer" in pattern.pattern:
                msg = pattern.sub(r"\1[REDACTED]", msg)
            else:
                msg = pattern.sub("[REDACTED_KEY]", msg)
        record.msg = msg
        record.args = ()
        return True


def setup_logging() -> logging.Logger:
    logger = logging.getLogger("voxpath")
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
        )
        handler.setFormatter(formatter)
        handler.addFilter(SecretRedactingFilter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    return logger


logger = setup_logging()
