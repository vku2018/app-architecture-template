"""Prefect workflow definitions for batch processing (ADR-03).

Integrates IdempotentBatchTask with Prefect for:
- Scheduled batch execution
- Failure recovery and retries
- Progress monitoring
- Alerting on failures

Setup:
    1. Install Prefect: pip install prefect
    2. Start Prefect server: prefect server start
    3. Deploy flow: prefect deployment build order_workflow.py:order_processing_flow
    4. Schedule: prefect deployment apply order_processing_flow-deployment.yaml
"""
from __future__ import annotations

import logging
from datetime import timedelta
from typing import Dict

from prefect import flow, task
from prefect.tasks import task_input_hash

from infrastructure.batch.order_batch_task import OrderBatchTask

logger = logging.getLogger(__name__)


@task(
    name="execute-order-batch",
    retries=3,
    retry_delay_seconds=60,
    cache_key_fn=task_input_hash,
    cache_expiration=timedelta(hours=1),
)
async def execute_batch_task(batch_run_id: int, session_factory) -> Dict[str, int]:
    """Execute the order batch task.
    
    Args:
        batch_run_id: Unique identifier for this batch run
        session_factory: SQLAlchemy async session factory
        
    Returns:
        Dict with processed, failed, skipped counts
    """
    task_instance = OrderBatchTask(session_factory)
    return await task_instance.run(batch_run_id=batch_run_id)


@flow(
    name="order-processing-flow",
    description="Process all unprocessed orders with idempotent batch task (ADR-03)",
    timeout_seconds=3600,  # 1 hour timeout
)
async def order_processing_flow(batch_run_id: int) -> Dict[str, int]:
    """Main Prefect flow for order batch processing.
    
    Features:
    - Idempotent processing (skips already-processed orders)
    - Automatic retry on failure
    - Progress tracking via last_batch_run_id
    - Restart from last checkpoint
    
    Args:
        batch_run_id: Unique identifier for this batch run
                     (typically from workflow_executions table)
    
    Returns:
        Batch execution statistics
        
    Usage:
        # Manual execution
        from prefect import deploy
        
        await order_processing_flow(123)
        
        # Scheduled execution (cron: daily at 2 AM)
        prefect deployment build order_workflow.py:order_processing_flow
        prefect deployment apply order_processing_flow-deployment.yaml
    """
    logger.info("Starting order processing flow (batch_run_id=%d)", batch_run_id)
    
    # Import session factory from your app
    # In production, inject this via dependency injection
    from infrastructure.api.factory import create_app
    from infrastructure.persistence.database import get_async_session
    
    app = create_app()
    session_factory = get_async_session
    
    try:
        result = await execute_batch_task(batch_run_id, session_factory)
        
        logger.info(
            "Order processing complete: processed=%d, failed=%d, skipped=%d",
            result["processed"],
            result["failed"],
            result["skipped"],
        )
        
        return result
        
    except Exception as e:
        logger.error("Order processing flow failed: %s", e)
        raise


@flow(name="order-cleanup-flow", description="Clean up old batch processing data")
async def order_cleanup_flow(days_to_keep: int = 30) -> int:
    """Clean up old batch processing metadata.
    
    Args:
        days_to_keep: Number of days to retain batch data
        
    Returns:
        Number of records cleaned up
    """
    logger.info("Cleaning up batch data older than %d days", days_to_keep)
    
    # TODO: Implement cleanup logic
    # - Archive old workflow_executions
    # - Clear last_batch_run_id for very old records
    # - Remove temporary files
    
    return 0


if __name__ == "__main__":
    # Run locally for testing
    import asyncio
    
    # Example: Run with batch_run_id=1
    # asyncio.run(order_processing_flow(1))
    pass
