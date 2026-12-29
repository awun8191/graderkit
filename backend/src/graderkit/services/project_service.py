from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from graderkit.errors import NotFound, ValidationFailed
from graderkit.models import ApiKey, Dataset, Evaluator, Project, TestCase


@dataclass(frozen=True, slots=True)
class ProjectSummaryRow:
    id: int
    name: str
    description: str | None
    system_prompt: str | None
    judge_key_id: int | None
    judge_model: str | None
    default_evaluator_id: int | None
    created_at: datetime
    updated_at: datetime
    dataset_count: int
    case_count: int
    run_count: int = 0
    last_run_at: datetime | None = None


def list_projects(session: Session) -> list[ProjectSummaryRow]:
    dataset_count = (
        select(func.count(Dataset.id)).where(Dataset.project_id == Project.id).scalar_subquery()
    )
    case_count = (
        select(func.count(TestCase.id))
        .join(Dataset, TestCase.dataset_id == Dataset.id)
        .where(Dataset.project_id == Project.id)
        .scalar_subquery()
    )
    rows = session.execute(select(Project, dataset_count, case_count).order_by(Project.id)).all()
    return [
        ProjectSummaryRow(
            id=project.id,
            name=project.name,
            description=project.description,
            system_prompt=project.system_prompt,
            judge_key_id=project.judge_key_id,
            judge_model=project.judge_model,
            default_evaluator_id=project.default_evaluator_id,
            created_at=project.created_at,
            updated_at=project.updated_at,
            dataset_count=datasets,
            case_count=cases,
        )
        for project, datasets, cases in rows
    ]


def create_project(session: Session, *, name: str, description: str | None) -> Project:
    row = Project(name=name, description=description)
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def get_project(session: Session, project_id: int) -> Project:
    row = session.get(Project, project_id)
    if row is None:
        raise NotFound("The project does not exist.")
    return row


def update_project(session: Session, project_id: int, changes: dict[str, Any]) -> Project:
    project = get_project(session, project_id)
    errors: list[dict[str, str]] = []
    if (
        changes.get("judge_key_id") is not None
        and session.get(ApiKey, changes["judge_key_id"]) is None
    ):
        errors.append({"field": "judge_key_id", "message": "Choose a stored key."})
    if changes.get("default_evaluator_id") is not None:
        evaluator = session.get(Evaluator, changes["default_evaluator_id"])
        if evaluator is None or evaluator.project_id != project.id:
            errors.append(
                {
                    "field": "default_evaluator_id",
                    "message": "Choose an evaluator from this project.",
                }
            )
    if errors:
        raise ValidationFailed("The request has an invalid field.", errors)

    for field, value in changes.items():
        setattr(project, field, value)
    project.updated_at = datetime.now(UTC)
    session.commit()
    session.refresh(project)
    return project


def delete_project(session: Session, project_id: int) -> None:
    project = get_project(session, project_id)
    #: Clear the circular reference so the evaluator cascade can run.
    if project.default_evaluator_id is not None:
        project.default_evaluator_id = None
        session.flush()
    # shortcut: active run stop arrives with judge_run in milestone 6.
    session.delete(project)
    session.commit()
