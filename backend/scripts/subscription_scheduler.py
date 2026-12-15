
import logging
import time

from app.db.session import SessionLocal
from app.services.subscriptions.lifecycle import expire_trial_subscriptions

logger = logging.getLogger(__name__)

CHECK_INTERVAL_SECONDS = 60 * 60
RETRY_INTERVAL_SECONDS = 60


def run_subscription_scheduler() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    logger.info("Subscription scheduler started.")

    # Give the API container time to finish startup and migrations.
    time.sleep(60)

    while True:
        db = SessionLocal()
        wait_seconds = CHECK_INTERVAL_SECONDS

        try:
            expired_count = expire_trial_subscriptions(db)

            logger.info(
                "Trial expiration check completed. Downgraded: %s",
                expired_count,
            )

        except Exception:
            logger.exception("Trial expiration check failed.")
            db.rollback()
            wait_seconds = RETRY_INTERVAL_SECONDS

        finally:
            db.close()

        time.sleep(wait_seconds)


if __name__ == "__main__":
    run_subscription_scheduler()
