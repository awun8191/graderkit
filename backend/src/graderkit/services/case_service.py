from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from graderkit.errors import NotFound, ValidationFailed
from graderkit.models import Dataset, Project, TestCase

SORT_FIELDS = {
    "row_index": TestCase.row_index,
    "question": TestCase.question,
    "created_at": TestCase.created_at,
    "updated_at": TestCase.updated_at,
}


@dataclass(frozen=True, slots=True)
class CasePageResult:
    items: list[TestCase]
    total: int
    page: int
    limit: int
    pages: int


def ensure_dataset_deletable(session: Session, dataset_id: int) -> None:
    # shortcut: judgment arrives in milestone 6; raise Conflict here when used.
    return


def ensure_case_deletable(session: Session, case_id: int) -> None:
    # shortcut: judgment arrives in milestone 6; raise Conflict here when used.
    return


def list_cases(
    session: Session,
    project_id: int,
    *,
    dataset_id: int | None,
    q: str | None,
    page: int,
    limit: int,
    sort: str,
    order: str,
) -> CasePageResult:
    if session.get(Project, project_id) is None:
        raise NotFound("The project does not exist.")
    if sort not in SORT_FIELDS:
        raise ValidationFailed(
            "The request has an invalid field.",
            [{"field": "sort", "message": "Choose a valid sort field."}],
        )
    if order not in ("asc", "desc"):
        raise ValidationFailed(
            "The request has an invalid field.",
            [{"field": "order", "message": "Choose asc or desc."}],
        )

    conditions = [Dataset.project_id == project_id]
    if dataset_id is not None:
        conditions.append(TestCase.dataset_id == dataset_id)
    if q:
        conditions.append(
            or_(
                TestCase.question.icontains(q, autoescape=True),
                TestCase.ai_response.icontains(q, autoescape=True),
            )
        )

    total = (
        session.scalar(
            select(func.count())
            .select_from(TestCase)
            .join(Dataset, TestCase.dataset_id == Dataset.id)
            .where(*conditions)
        )
        or 0
    )
    column = SORT_FIELDS[sort]
    ordering = column.desc() if order == "desc" else column.asc()
    rows = session.scalars(
        select(TestCase)
        .join(Dataset, TestCase.dataset_id == Dataset.id)
        .where(*conditions)
        .order_by(ordering, TestCase.id.asc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    pages = (total + limit - 1) // limit if total else 0
    return CasePageResult(
        items=list(rows),
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


def get_case(session: Session, case_id: int) -> TestCase:
    row = session.get(TestCase, case_id)
    if row is None:
        raise NotFound("The case does not exist.")
    return row


def update_case(session: Session, case_id: int, changes: dict[str, Any]) -> TestCase:
    row = get_case(session, case_id)
    for field, value in changes.items():
        if field == "metadata":
            row.metadata_ = value
        else:
            setattr(row, field, value)
    row.updated_at = datetime.now(UTC)
    session.commit()
    session.refresh(row)
    return row


def delete_case(session: Session, case_id: int) -> None:
    row = get_case(session, case_id)
    ensure_case_deletable(session, case_id)
    session.delete(row)
    session.commit()
