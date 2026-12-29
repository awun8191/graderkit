from sqlalchemy import func, select
from sqlalchemy.orm import Session

from graderkit.errors import Conflict, NotFound
from graderkit.models import Dataset, Project, TestCase
from graderkit.services.case_service import ensure_dataset_deletable


def _require_project(session: Session, project_id: int) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise NotFound("The project does not exist.")
    return project


def _require_dataset(session: Session, dataset_id: int) -> Dataset:
    dataset = session.get(Dataset, dataset_id)
    if dataset is None:
        raise NotFound("The dataset does not exist.")
    return dataset


def _case_count(session: Session, dataset_id: int) -> int:
    return (
        session.scalar(
            select(func.count()).select_from(TestCase).where(TestCase.dataset_id == dataset_id)
        )
        or 0
    )


def list_datasets(session: Session, project_id: int) -> list[tuple[Dataset, int]]:
    _require_project(session, project_id)
    case_count = (
        select(func.count(TestCase.id)).where(TestCase.dataset_id == Dataset.id).scalar_subquery()
    )
    rows = session.execute(
        select(Dataset, case_count).where(Dataset.project_id == project_id).order_by(Dataset.id)
    ).all()
    return [(dataset, count) for dataset, count in rows]


def create_dataset(session: Session, project_id: int, *, name: str) -> tuple[Dataset, int]:
    _require_project(session, project_id)
    duplicate = session.scalar(
        select(Dataset.id).where(Dataset.project_id == project_id, Dataset.name == name).limit(1)
    )
    if duplicate is not None:
        raise Conflict("A dataset with this name already exists.")
    row = Dataset(project_id=project_id, name=name)
    session.add(row)
    session.commit()
    session.refresh(row)
    return row, 0


def get_dataset(session: Session, dataset_id: int) -> tuple[Dataset, int]:
    row = _require_dataset(session, dataset_id)
    return row, _case_count(session, dataset_id)


def delete_dataset(session: Session, dataset_id: int) -> None:
    row = _require_dataset(session, dataset_id)
    ensure_dataset_deletable(session, dataset_id)
    session.delete(row)
    session.commit()
