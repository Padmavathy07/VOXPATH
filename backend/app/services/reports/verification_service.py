from typing import Optional
from sqlalchemy.orm import Session

from app.models.report import AccessibilityReport, VerificationRecord
from app.models.system import AdminActivityLog, Notification


def transition_report_status(
    db: Session,
    report: AccessibilityReport,
    new_status: str,
    actor_id: Optional[str],
    action_name: str,
    notes: Optional[str] = None,
    duplicate_of_id: Optional[str] = None,
    is_admin_action: bool = False,
) -> AccessibilityReport:
    prev_status = report.status
    report.status = new_status
    if duplicate_of_id:
        report.duplicate_of_id = duplicate_of_id

    db.add(
        VerificationRecord(
            report_id=report.id,
            verifier_id=actor_id,
            action=action_name,
            previous_status=prev_status,
            new_status=new_status,
            notes=notes,
        )
    )

    if is_admin_action and actor_id:
        db.add(
            AdminActivityLog(
                admin_id=actor_id,
                action=f"report_{action_name}",
                target_type="accessibility_report",
                target_id=report.id,
                details_json={
                    "previous_status": prev_status,
                    "new_status": new_status,
                    "notes": notes,
                },
            )
        )

    if report.reporter_id and new_status in {"verified", "resolved", "rejected"}:
        db.add(
            Notification(
                user_id=report.reporter_id,
                title=f"Report {new_status.replace('_', ' ').title()}",
                message=f"Your report '{report.title}' status changed from {prev_status} to {new_status}.",
                spoken_message=f"Update on your VOXPATH report {report.title}. Status is now {new_status}.",
                severity="info" if new_status != "rejected" else "warning",
                category=report.category,
                report_id=report.id,
            )
        )

    db.commit()
    db.refresh(report)
    return report


def flag_report(
    db: Session,
    report: AccessibilityReport,
    actor_id: Optional[str],
    notes: Optional[str],
) -> AccessibilityReport:
    report.flag_count += 1
    db.add(
        VerificationRecord(
            report_id=report.id,
            verifier_id=actor_id,
            action="flagged",
            previous_status=report.status,
            new_status=report.status,
            notes=notes or "Flagged by community member for review.",
        )
    )
    db.commit()
    db.refresh(report)
    return report
